import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Palette as PaletteIcon } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { PALETTE_ORDER, PALETTES, type PaletteName } from "@/lib/palette";
import type { Theme } from "@/lib/theme";

interface PaletteSelectorProps {
  value: PaletteName;
  onChange: (p: PaletteName) => void;
  T: Theme;
}

export function PaletteSelector({ value, onChange, T }: PaletteSelectorProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const active = PALETTES[value];

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handler(e: MouseEvent) {
      if (btnRef.current && btnRef.current.contains(e.target as Node)) return;
      setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  // Close on scroll / resize
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("resize", close, { passive: true });
    return () => {
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  function handleToggle() {
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      setPos({
        top: r.bottom + 8,
        right: window.innerWidth - r.right,
      });
    }
    setOpen((v) => !v);
  }

  return (
    <>
      <button
        ref={btnRef}
        onClick={handleToggle}
        className="w-8 h-8 rounded-full flex items-center justify-center transition-transform hover:scale-110 active:scale-95 border border-white/20 shrink-0"
        style={{
          background: `linear-gradient(135deg, ${active.dots[0]}, ${active.dots[1]})`,
          boxShadow: `0 2px 8px ${active.dots[0]}55`,
        }}
        aria-label="Choisir un thème de couleur"
        aria-expanded={open}
      >
        <PaletteIcon size={14} className="text-white/90" />
      </button>

      {createPortal(
        <AnimatePresence>
          {open && pos && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.34, 1.56, 0.64, 1] }}
              style={{ position: "fixed", top: pos.top, right: pos.right, zIndex: 9999, background: "rgba(12,15,28,0.92)", border: "1px solid rgba(255,255,255,0.14)", backdropFilter: "blur(20px)" }}
              className="w-52 rounded-2xl p-1.5 shadow-2xl"
            >
              <div className="px-2 py-1.5 text-[11px] font-medium text-neutral-400">
                Thème de couleur
              </div>
              {PALETTE_ORDER.map((name) => {
                const p = PALETTES[name];
                const selected = name === value;
                return (
                  <button
                    key={name}
                    onClick={() => { onChange(name); setOpen(false); }}
                    className={`flex items-center gap-2.5 w-full rounded-xl px-2 py-1.5 text-sm transition-colors ${
                      selected
                        ? "bg-white/10 text-white"
                        : "text-neutral-300 hover:text-white hover:bg-white/[0.06]"
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full shrink-0 border border-white/30"
                      style={{ background: `linear-gradient(135deg, ${p.dots[0]}, ${p.dots[1]})` }}
                    />
                    <span className="flex-1 text-left">{p.label}</span>
                    {selected && <Check size={14} className="text-white/70" />}
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}
