import type { Color, Status, Termination } from "@chess-fw/core";

/** El porqué de un final («por jaque mate»…), vacío si no hay */
export const WHY: Record<Termination, string> = {
  checkmate: "por jaque mate",
  stalemate: "por ahogado",
  insufficient: "por material insuficiente",
  threefold: "por triple repetición",
  "fifty-moves": "por la regla de 50 jugadas",
  resign: "por abandono",
  timeout: "por tiempo",
  agreement: "de común acuerdo",
  abort: "",
  abandon: "por abandono",
  other: "",
};

/** «Ganaste por jaque mate», «Tablas por ahogado»… desde el lado de `me`; null si la partida sigue */
export function endText(status: Status, me: Color): string | null {
  if (status.kind !== "ended") return null;
  if (status.termination === "abort") return "Partida anulada";
  const head = status.winner === null ? "Tablas" : status.winner === me ? "Ganaste" : "Perdiste";
  return [head, WHY[status.termination]].filter(Boolean).join(" ");
}
