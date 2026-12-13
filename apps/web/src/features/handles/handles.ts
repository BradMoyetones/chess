// Reglas del handle (tu nombre público en las partidas), las mismas de Koma. Lógica pura: la usan /signup (en vivo),
// /api/handles y /welcome.

/** Rutas propias y nombres que no se entregan a nadie */
export const RESERVED = new Set([
  "_", "_next", "about", "account", "admin", "analysis", "api", "app", "auth", "bot", "chess", "editor", "engine", "help",
  "home", "legal", "lobby", "login", "logout", "play", "privacy", "puzzles", "settings", "signin", "signup", "static",
  "support", "terms", "themes", "welcome", "www", "stockfish", "anonymous", "ghost",
]);

export const HANDLE_MIN = 3;
export const HANDLE_MAX = 30;
const VALID = /^[a-z0-9](?:[a-z0-9_-]*[a-z0-9])?$/;

/** Lo que se ve mientras escribes: minúsculas, espacios a guiones y nada fuera de a-z 0-9 _ - */
export const sanitizeHandle = (raw: string) =>
  raw.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, "-").replace(/[^a-z0-9_-]/g, "").slice(0, HANDLE_MAX);

export type HandleProblem = "short" | "invalid" | "reserved";

/** null si el handle es aceptable (sin mirar si está libre: eso lo dice la base) */
export function handleProblem(h: string): HandleProblem | null {
  if (h.length < HANDLE_MIN) return "short";
  if (h.length > HANDLE_MAX || !VALID.test(h)) return "invalid";
  if (RESERVED.has(h)) return "reserved";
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
