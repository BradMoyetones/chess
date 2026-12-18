// Reglas del handle (tu nombre público en las partidas), las de Koma con mayúsculas. Lógica pura: la usan /signup (en vivo),
// /api/handles y /welcome.

/** Rutas propias y nombres que no se entregan a nadie */
export const RESERVED = new Set([
  "_", "_next", "about", "account", "admin", "analysis", "api", "app", "auth", "bot", "chess", "editor", "engine", "help",
  "home", "legal", "lobby", "login", "logout", "play", "privacy", "puzzles", "settings", "signin", "signup", "static",
  "support", "terms", "themes", "welcome", "www", "stockfish", "anonymous", "ghost",
]);

export const HANDLE_MIN = 3;
export const HANDLE_MAX = 30;
const VALID = /^[A-Za-z0-9](?:[A-Za-z0-9_-]*[A-Za-z0-9])?$/;
/** Cambios del handle completo que tiene cada persona (las mayúsculas no cuentan) */
export const HANDLE_MAX_CHANGES = 3;

/** Lo que se ve mientras escribes: sin tildes, espacios a guiones y nada fuera de A-Z a-z 0-9 _ -. Se guarda con las
 * mayúsculas que eligió la persona; dos handles que solo difieren en mayúsculas son el mismo (índice sobre lower). */
export const sanitizeHandle = (raw: string) =>
  raw.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, "-").replace(/[^A-Za-z0-9_-]/g, "").slice(0, HANDLE_MAX);

/** El mismo handle sin mirar mayúsculas */
export const sameHandle = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export type HandleProblem = "short" | "invalid" | "reserved";

/** null si el handle es aceptable (sin mirar si está libre: eso lo dice la base) */
export function handleProblem(h: string): HandleProblem | null {
  if (h.length < HANDLE_MIN) return "short";
  if (h.length > HANDLE_MAX || !VALID.test(h)) return "invalid";
  // «invitado…» es de los invitados (Invitado-XXXX, 7.11): nadie se hace pasar por uno ni se confunde con él
  if (RESERVED.has(h.toLowerCase()) || h.toLowerCase().startsWith("invitado")) return "reserved";
  return null;
}

/** Los textos de cada estado, como en Koma */
export const HANDLE_TEXT = {
  free: "¡Está libre!",
  taken: "Ese nombre ya lo tiene alguien.",
  takenMeanwhile: "Alguien lo tomó mientras creabas tu cuenta. Elige otro.",
  reserved: "Ese nombre está reservado.",
  invalid: "Solo letras, números, guion y guion bajo; sin empezar ni terminar en guion.",
  short: `Usa al menos ${HANDLE_MIN} caracteres.`,
} as const;
