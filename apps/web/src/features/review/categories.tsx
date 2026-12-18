// Cómo se ve cada categoría de la revisión: nombre, color e icono blanco (el de la maqueta aprobada). El mismo SVG va en la
// insignia del tablero (@chess-fw/board, badges) y en la lista de jugadas.
import type { Badge } from "@chess-fw/board";
import type { Square } from "@chess-fw/core";
import type { Category } from "./classify";

// Lienzo de 18×19 como las insignias de fin de partida (end-badges.ts): el dibujo en una caja de 12 centrada
const svg = (body: string) => `<svg viewBox="0 0 18 19" width="100%" height="100%" fill="#fff" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const text = (t: string, size = 11) => svg(`<text x="9" y="${9.5 + size * 0.36}" font-size="${size}" font-weight="800" text-anchor="middle" font-family="system-ui, sans-serif">${t}</text>`);
const line24 = (body: string) => svg(`<g transform="translate(3 3.5) scale(0.5)" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${body}</g>`);
const CHECK = line24('<path d="M5 12.5l4.5 4.5L19 7.5"/>');

export const CATEGORY: Record<Category, { readonly label: string; readonly color: string; readonly icon: string }> = {
  brilliant: { label: "Brillante", color: "#1f9e94", icon: text("!!", 10) },
  great: { label: "Genial", color: "#4a7bd0", icon: text("!") },
  best: { label: "Mejor", color: "#5d9948", icon: svg('<path d="M9 3.3l1.76 3.57 3.94.57-2.85 2.78.67 3.92L9 12.29l-3.52 1.85.67-3.92L3.3 7.44l3.94-.57z"/>') },
  excellent: { label: "Excelente", color: "#7aa35a", icon: CHECK },
  good: { label: "Buena", color: "#93a383", icon: CHECK },
  book: { label: "Teoría", color: "#a3845c", icon: line24('<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/>').replace('stroke-width="3.4"', 'stroke-width="2.6"') },
  forced: { label: "Forzada", color: "#8a8a8a", icon: line24('<path d="M4 12h15M13 6l6 6-6 6"/>') },
  inaccuracy: { label: "Imprecisión", color: "#e2b23a", icon: text("?!", 10) },
  mistake: { label: "Error", color: "#e0862b", icon: text("?") },
  miss: { label: "Oportunidad perdida", color: "#d4546a", icon: line24('<path d="M6 6l12 12M18 6 6 18"/>') },
  blunder: { label: "Error grave", color: "#c9302c", icon: text("??", 10) },
};

/** El orden del resumen: de lo mejor a lo peor, como en la maqueta */
export const ORDER: readonly Category[] = ["brilliant", "great", "best", "excellent", "good", "book", "forced", "inaccuracy", "mistake", "miss", "blunder"];

/** Las que merecen ir a verlas: «Siguiente momento» salta entre ellas */
export const KEY_MOMENT: ReadonlySet<Category> = new Set(["brilliant", "great", "inaccuracy", "mistake", "miss", "blunder"]);

/** En la casilla a la que fue la jugada, ya en la esquina (sin la animación de fin de partida) */
export const categoryBadge = (category: Category, square: Square): Badge => ({ square, color: CATEGORY[category].color, icon: CATEGORY[category].icon, animate: false });

export function CategoryIcon({ category, size = 16 }: { category: Category; size?: number }) {
  const c = CATEGORY[category];
  return (
    <span
      role="img"
      aria-label={c.label}
      title={c.label}
      className="inline-grid shrink-0 place-items-center rounded-full"
      style={{ width: size, height: size, background: c.color }}
      dangerouslySetInnerHTML={{ __html: c.icon }}
    />
  );
}
