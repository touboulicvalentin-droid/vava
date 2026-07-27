export type PaletteName = "ocean" | "emerald" | "cyberpunk" | "gold" | "mono";

export interface Palette {
  name: PaletteName;
  label: string;
  /** Two swatch colors shown in the selector pastille. */
  dots: [string, string];
  /** Main accent (hex) used for button glows / gradients. */
  accent: string;
  /** RGB triplet for the accent, used in rgba(var(--accent-rgb)) css vars. */
  accentRgb: string;
  /** Orb colors (rgb triplets) painted on the animated fluid background. */
  orbs: [number, number, number][];
}

export const PALETTES: Record<PaletteName, Palette> = {
  ocean: {
    name: "ocean",
    label: "Ocean Dark",
    dots: ["#6366f1", "#3b82f6"],
    accent: "#6366f1",
    accentRgb: "99,102,241",
    orbs: [
      [99, 102, 241], // indigo
      [59, 130, 246], // blue
      [16, 185, 129], // emerald
      [56, 189, 248], // sky
    ],
  },
  emerald: {
    name: "emerald",
    label: "Emerald Wealth",
    dots: ["#10b981", "#34d399"],
    accent: "#10b981",
    accentRgb: "16,185,129",
    orbs: [
      [16, 185, 129], // emerald
      [52, 211, 153], // mint
      [5, 150, 105], // deep green
      [45, 212, 191], // teal
    ],
  },
  cyberpunk: {
    name: "cyberpunk",
    label: "Cyberpunk",
    dots: ["#ec4899", "#06b6d4"],
    accent: "#ec4899",
    accentRgb: "236,72,153",
    orbs: [
      [236, 72, 153], // pink
      [139, 92, 246], // violet
      [6, 182, 212], // cyan
      [217, 70, 239], // fuchsia
    ],
  },
  gold: {
    name: "gold",
    label: "Gold & Luxury",
    dots: ["#f59e0b", "#b45309"],
    accent: "#f59e0b",
    accentRgb: "245,158,11",
    orbs: [
      [245, 158, 11], // amber
      [217, 119, 6], // gold
      [180, 83, 9], // copper
      [251, 191, 36], // light gold
    ],
  },
  mono: {
    name: "mono",
    label: "Monochrome",
    dots: ["#cbd5e1", "#64748b"],
    accent: "#94a3b8",
    accentRgb: "148,163,184",
    orbs: [
      [148, 163, 184], // slate
      [100, 116, 139], // gray
      [203, 213, 225], // silver
      [71, 85, 105], // anthracite
    ],
  },
};

export const PALETTE_ORDER: PaletteName[] = [
  "ocean",
  "emerald",
  "cyberpunk",
  "gold",
  "mono",
];

export function getPalette(name: PaletteName): Palette {
  return PALETTES[name] ?? PALETTES.ocean;
}
