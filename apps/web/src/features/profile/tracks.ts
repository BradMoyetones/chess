// Ritmos, puzzles y filtros del historial: solo datos, sin base de datos, para usarlos también en el navegador.
import type { Category } from "@chess/contracts";

export const CATEGORIES = { bullet: "Bala", blitz: "Blitz", rapid: "Rápida", classical: "Clásica" } as const satisfies Record<Category, string>;
/** Un ritmo o los puzzles: las tarjetas y la curva del perfil */
export type Track = Category | "puzzles";
export const TRACKS = { ...CATEGORIES, puzzles: "Puzzles" } as const satisfies Record<Track, string>;
/** Provisional mientras la desviación de hoy sea alta (RD ≥ 110, con el aumento por inactividad) */
export { isProvisional as provisional } from "@chess/contracts";

/** Los botones de Partidas: todas, con rating o por resultado (uno a la vez, como lichess) */
export const SHOW = { all: "Todas", rated: "Con rating", win: "Victorias", loss: "Derrotas", draw: "Tablas" } as const;
export type GameFilter = { show: keyof typeof SHOW; category: Category | null; q: string };
export const PAGE_SIZE = 20;

/** Los filtros de la URL (?show=&tc=&q=), con cualquier valor raro como «todas» */
export function parseFilter(sp: Record<string, string | string[] | undefined>): GameFilter {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const show = one("show"), tc = one("tc");
  return { show: Object.hasOwn(SHOW, show) ? (show as GameFilter["show"]) : "all", category: Object.hasOwn(CATEGORIES, tc) ? (tc as Category) : null, q: one("q").trim().slice(0, 40) };
}

export type RatingPoint = { t: number; rating: number };

const MONTH = 30 * 86_400_000;
/** Lo que cambió en 30 días: contra el último punto de hace un mes o, si empezó después, contra el primero */
export function trend(points: readonly RatingPoint[], now = Date.now()) {
  if (points.length < 2) return null;
  const ref = [...points].reverse().find((p) => p.t <= now - MONTH) ?? points[0]!;
  return points.at(-1)!.rating - ref.rating;
}
