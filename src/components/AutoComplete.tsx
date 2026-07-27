import { useState } from "react";
import { Search } from "lucide-react";
import type { Suggestion } from "@/types";

interface AutoCompleteProps {
  value: string;
  onChange: (v: string) => void;
  suggestions: Suggestion[];
  placeholder: string;
  className: string;
}

export function AutoComplete({ value, onChange, suggestions, placeholder, className }: AutoCompleteProps) {
  const [open, setOpen] = useState(false);

  const q = value.trim().toLowerCase();

  const filtered = q.length >= 1
    ? suggestions
        .filter((s) => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q))
        .slice(0, 8)
    : [];

  // Show "use as custom ticker" option when user typed something not in the list
  const exactMatch = filtered.some(
    (s) => s.symbol.toLowerCase() === q || s.name.toLowerCase() === q,
  );
  const showCustom = q.length >= 1 && !exactMatch;

  const hasDropdown = open && (filtered.length > 0 || showCustom);

  return (
    <div className="relative">
      <input
        className={className}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        autoComplete="off"
        spellCheck={false}
      />
      {hasDropdown && (
        <div
          className="glossy-glass absolute z-30 mt-1 w-64 rounded-2xl border border-white/10 bg-[#12172A]/95 backdrop-blur-2xl shadow-xl overflow-hidden"
          style={{ animation: "glossyPop 0.2s cubic-bezier(0.34,1.56,0.64,1) both" }}
        >
          {filtered.map((s) => (
            <button
              key={s.symbol}
              onMouseDown={() => {
                onChange(s.symbol);
                setOpen(false);
              }}
              className="glossy-row w-full text-left px-3 py-2 text-sm hover:bg-white/10 flex justify-between items-center text-neutral-100 transition-colors"
            >
              <span className="font-medium shrink-0">{s.symbol}</span>
              <span className="text-neutral-400 truncate ml-2 text-xs">{s.name}</span>
            </button>
          ))}
          {showCustom && (
            <button
              onMouseDown={() => {
                onChange(value.trim().toUpperCase());
                setOpen(false);
              }}
              className="glossy-row w-full text-left px-3 py-2 text-sm hover:bg-white/10 flex items-center gap-2 text-emerald-400 transition-colors border-t border-white/5"
            >
              <Search size={12} className="shrink-0" />
              <span>
                Utiliser &ldquo;<span className="font-semibold">{value.trim().toUpperCase()}</span>&rdquo; comme ticker
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
