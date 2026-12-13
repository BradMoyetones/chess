// Las insignias de fin de partida sobre los reyes, como chess.com: el ganador en verde con corona y el que pierde en rojo
// con el motivo (mate, abandono, tiempo); en tablas, los dos en gris. El tablero las anima (@chess-fw/board, badges).
import type { Badge } from "@chess-fw/board";
import type { Color, Ended, Piece, Square } from "@chess-fw/core";

const GREEN = "rgb(131 184 79)";
const RED = "rgb(224 40 40)";
const GRAY = "rgb(85 83 81)";

// Iconos propios en blanco (la corona y la bandera, de lucide, ISC)
const svg = (body: string) => `<svg viewBox="0 0 24 24" width="100%" height="100%" fill="#fff" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const glyph = (text: string) => svg(`<text x="12" y="18" font-size="18" font-weight="900" text-anchor="middle" font-family="system-ui, sans-serif">${text}</text>`);
const ICONS = {
  crown: svg('<path d="M11.56 3.27a.5.5 0 0 1 .88 0l2.95 5.6a1 1 0 0 0 1.52.3l4.27-3.67a.5.5 0 0 1 .8.52l-2.83 10.25a1 1 0 0 1-.96.73H5.81a1 1 0 0 1-.96-.73L2.02 6.02a.5.5 0 0 1 .8-.52l4.27 3.67a1 1 0 0 0 1.52-.3z"/><rect x="5" y="19" width="14" height="2" rx="1"/>'),
  mate: glyph("#"),
  draw: glyph("½"),
  flag: svg('<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.33 2q2 0 3.67-.8a1 1 0 0 1 1.4.9v9.8a1 1 0 0 1-.4.8 6 6 0 0 1-4 1.3c-2.33 0-4.33-2-7.33-2a6 6 0 0 0-3 .8V22z"/>'),
  clock: svg('<circle cx="12" cy="12" r="9" fill="none" stroke="#fff" stroke-width="2.5"/><path d="M12 7v5l3 2" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>'),
};

const kingOf = (pieces: ReadonlyMap<Square, Piece>, color: Color) => [...pieces].find(([, p]) => p.role === "k" && p.color === color)?.[0];

export function endBadges(end: Ended | null | undefined, pieces: ReadonlyMap<Square, Piece>): Badge[] {
  if (!end || end.termination === "abort") return [];
  const white = kingOf(pieces, "white"), black = kingOf(pieces, "black");
  if (!end.winner) {
    const label = end.termination === "stalemate" ? "Ahogado" : "Tablas";
    return [white, black].flatMap((square) => (square ? [{ square, color: GRAY, label, icon: ICONS.draw }] : []));
  }
  const winner = end.winner === "white" ? white : black;
  const loser = end.winner === "white" ? black : white;
  const [label, icon] =
    end.termination === "checkmate" ? ["Jaque mate", ICONS.mate]
    : end.termination === "timeout" ? ["Tiempo", ICONS.clock]
    : ["Abandono", ICONS.flag];
  return [...(winner ? [{ square: winner, color: GREEN, label: "Ganador", icon: ICONS.crown }] : []), ...(loser ? [{ square: loser, color: RED, label, icon }] : [])];
}
