import type { Evaluation } from "@chess-fw/core";

/** Probabilidad de ganar de blancas (0–100) según la fórmula pública de Lichess para centipeones; el mate es 0 o 100. */
export function whiteWinPercent(e: Evaluation): number {
  if ("mate" in e) return e.mate > 0 ? 100 : e.mate < 0 ? 0 : 50;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * e.cp)) - 1);
}

/** +0,4 · -1,2 · #3 · -#2 */
export function evalText(e: Evaluation): string {
  if ("mate" in e) return `${e.mate < 0 ? "-" : ""}#${Math.abs(e.mate)}`;
  const pawns = e.cp / 100;
  return `${pawns > 0 ? "+" : ""}${pawns.toLocaleString("es", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
}
