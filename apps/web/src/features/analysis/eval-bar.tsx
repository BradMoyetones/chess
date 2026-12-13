import type { Evaluation } from "@chess-fw/core";
import { evalText, whiteWinPercent } from "./eval";

/** Barra vertical junto al tablero: la parte blanca es la probabilidad de ganar de blancas. `flipped`: negras abajo. */
export function EvalBar({ value, flipped }: { value: Evaluation | null; flipped: boolean }) {
  const white = value ? whiteWinPercent(value) : 50;
  return (
    <div role="meter" aria-label="Evaluación" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(white)} aria-valuetext={value ? evalText(value) : "Sin evaluación"}
      className={`relative w-4 shrink-0 overflow-hidden rounded-md bg-neutral-800 ring-1 ring-(--border) sm:w-5 ${flipped ? "rotate-180" : ""}`}>
      <div className="absolute inset-x-0 bottom-0 bg-neutral-100 transition-[height] duration-500" style={{ height: `${white}%` }} />
    </div>
  );
}
