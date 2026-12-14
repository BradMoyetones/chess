"use client";
// La rejilla de ritmos (los de TIME_CONTROLS, como chess.com): la usan el panel de Jugar y el diálogo de Retar.
import { categoryOf, TIME_CONTROLS } from "@chess/contracts";

export const CATEGORY = { bullet: "Bala", blitz: "Blitz", rapid: "Rápida", classical: "Clásica" } as const;
export const tcLabel = ({ base, increment }: { base: number; increment: number }) => (increment ? `${base / 60} | ${increment}` : `${base / 60} min`);

/** `value`: índice en TIME_CONTROLS */
export function TimeControlPicker({ value, onChange }: { value: number; onChange: (i: number) => void }) {
  return (
    <div role="radiogroup" aria-label="Ritmo" className="grid grid-cols-3 gap-2">
      {TIME_CONTROLS.map((t, i) => (
        <button key={i} type="button" role="radio" aria-checked={i === value} onClick={() => onChange(i)}
          className="flex flex-col items-center rounded-xl p-2.5 ring-1 ring-(--border) transition hover:bg-foreground/5 aria-checked:bg-foreground/[0.06] aria-checked:ring-2 aria-checked:ring-primary">
          <span className="text-sm font-semibold">{tcLabel(t)}</span>
          <span className="text-xs text-muted-foreground">{CATEGORY[categoryOf(t)]}</span>
        </button>
      ))}
    </div>
  );
}
