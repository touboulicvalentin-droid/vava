import { useEffect, useRef } from "react";
import type { Palette } from "@/lib/palette";
import type { ThemeName } from "@/lib/theme";

interface FluidBackgroundProps {
  palette: Palette;
  themeName: ThemeName;
}

type RGB = [number, number, number];

interface Blob {
  baseX: number;
  baseY: number;
  radius: number;
  speed: number;
  phase: number;
  ampX: number;
  ampY: number;
  colorIndex: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Fixed, full-viewport animated background. Slow-moving colored orbs are
 * painted with additive blending to create a fluid, glowing aurora effect.
 * When the palette changes, orb colors smoothly interpolate to the new hues.
 */
export function FluidBackground({ palette, themeName }: FluidBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // Refs so the animation loop reads the latest values without restarting.
  const targetColors = useRef<RGB[]>(palette.orbs);
  const currentColors = useRef<RGB[]>(palette.orbs.map((c) => [...c] as RGB));
  const isDark = useRef(themeName === "dark");

  useEffect(() => {
    targetColors.current = palette.orbs;
  }, [palette]);

  useEffect(() => {
    isDark.current = themeName === "dark";
  }, [themeName]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const context = el.getContext("2d");
    if (!context) return;
    const canvas: HTMLCanvasElement = el;
    const ctx: CanvasRenderingContext2D = context;

    const reduce = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    }
    resize();
    window.addEventListener("resize", resize);

    const blobs: Blob[] = [
      { baseX: 0.2, baseY: 0.18, radius: 0.55, speed: 0.00013, phase: 0, ampX: 0.08, ampY: 0.06, colorIndex: 0 },
      { baseX: 0.82, baseY: 0.12, radius: 0.5, speed: 0.00017, phase: 1.6, ampX: 0.07, ampY: 0.08, colorIndex: 1 },
      { baseX: 0.7, baseY: 0.85, radius: 0.6, speed: 0.00011, phase: 3.1, ampX: 0.1, ampY: 0.05, colorIndex: 2 },
      { baseX: 0.25, baseY: 0.9, radius: 0.5, speed: 0.00015, phase: 4.4, ampX: 0.06, ampY: 0.07, colorIndex: 3 },
    ];

    let raf = 0;
    let last = performance.now();

    function frame(now: number) {
      const dt = now - last;
      last = now;

      // Smoothly interpolate current colors toward the target palette.
      const t = Math.min(1, dt * 0.003);
      for (let i = 0; i < currentColors.current.length; i++) {
        const cur = currentColors.current[i];
        const tgt = targetColors.current[i] ?? cur;
        cur[0] = lerp(cur[0], tgt[0], t);
        cur[1] = lerp(cur[1], tgt[1], t);
        cur[2] = lerp(cur[2], tgt[2], t);
      }

      const dark = isDark.current;
      // Base fill.
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = dark ? "#05070e" : "#eef1f6";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.globalCompositeOperation = dark ? "lighter" : "multiply";
      const alpha = dark ? 0.5 : 0.32;

      for (const b of blobs) {
        const x =
          (b.baseX + Math.sin(now * b.speed + b.phase) * b.ampX) *
          canvas.width;
        const y =
          (b.baseY + Math.cos(now * b.speed * 1.3 + b.phase) * b.ampY) *
          canvas.height;
        const r = b.radius * Math.min(canvas.width, canvas.height);
        const [cr, cg, cb] = currentColors.current[b.colorIndex];
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(${cr | 0},${cg | 0},${cb | 0},${alpha})`);
        grad.addColorStop(1, `rgba(${cr | 0},${cg | 0},${cb | 0},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reduce) raf = requestAnimationFrame(frame);
    }

    raf = requestAnimationFrame(frame);
    // Render at least one static frame if motion is reduced.
    if (reduce) {
      cancelAnimationFrame(raf);
      frame(performance.now());
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        zIndex: -1,
        pointerEvents: "none",
      }}
    />
  );
}
