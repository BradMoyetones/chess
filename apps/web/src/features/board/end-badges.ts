// Las insignias de fin de partida sobre los reyes, como chess.com: el ganador en verde con corona y el que pierde en rojo
// con el motivo (rey derribado en el mate, bandera, reloj); en tablas, los dos en gris. El tablero las anima (@chess-fw/board, badges).
import type { Badge } from "@chess-fw/board";
import type { Color, Ended, Piece, Square } from "@chess-fw/core";

const GREEN = "rgb(131 184 79)";
const RED = "rgb(224 40 40)";
const GRAY = "rgb(85 83 81)";

// Iconos propios en blanco, en un lienzo de 18×19 con el dibujo en la caja que usa chess.com (12 de ancho, centrado):
// así el tamaño en la casilla y en la insignia final coincide. La corona, la bandera y el reloj vienen de lucide (ISC).
const svg = (body: string) => `<svg viewBox="0 0 18 19" width="100%" height="100%" fill="#fff" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const fit24 = (body: string) => svg(`<g transform="translate(3 3) scale(0.5)">${body}</g>`); // lucide 24×24 → 12×12 en (3, 3)
// El rey derribado: un rey de pie en 24×24 (base, cuerpo, collar, corona de dos lóbulos y cruz) tumbado con la cruz a
// la izquierda, como el de chess.com; 12 de largo y centrado
const KING =
  '<rect x="4" y="19.5" width="16" height="2.5" rx="1.2"/><path d="M6.5 19.5 9 15h6l2.5 4.5z"/><rect x="7.5" y="13.4" width="9" height="1.9" rx=".9"/>' +
  '<path d="M7.2 13.1C5.8 10.3 7.6 7.7 10.2 8.5L12 9.5l1.8-1C16.4 7.7 18.2 10.3 16.8 13.1z"/><rect x="11.1" y="2" width="1.8" height="6" rx=".5"/><rect x="9.2" y="3.9" width="5.6" height="1.8" rx=".5"/>';
const ICONS = {
  crown: svg('<g transform="translate(1.8 1.04) scale(0.6)"><path d="M11.56 3.27a.5.5 0 0 1 .88 0l2.95 5.6a1 1 0 0 0 1.52.3l4.27-3.67a.5.5 0 0 1 .8.52l-2.83 10.25a1 1 0 0 1-.96.73H5.81a1 1 0 0 1-.96-.73L2.02 6.02a.5.5 0 0 1 .8-.52l4.27 3.67a1 1 0 0 0 1.52-.3z"/></g>'),
  mate: svg(`<g transform="translate(9 9) scale(0.6) rotate(-90) translate(-12 -12)">${KING}</g>`),
  draw: svg('<text x="9" y="13.2" font-size="11" font-weight="800" text-anchor="middle" font-family="system-ui, sans-serif">½</text>'),
  flag: fit24('<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.33 2q2 0 3.67-.8a1 1 0 0 1 1.4.9v9.8a1 1 0 0 1-.4.8 6 6 0 0 1-4 1.3c-2.33 0-4.33-2-7.33-2a6 6 0 0 0-3 .8V22z"/>'),
  miss: fit24('<path d="M7 7l10 10M17 7 7 17" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>'),
  clock: fit24('<circle cx="12" cy="12" r="9" fill="none" stroke="#fff" stroke-width="2.5"/><path d="M12 7v5l3 2" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>'),
};

/** La ✗ roja de una jugada equivocada en un puzzle, en la casilla a la que fue */
export const missBadge = (square: Square): Badge => ({ square, color: RED, icon: ICONS.miss });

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
