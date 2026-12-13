// Los ajustes de quien juega. Se guardan como JSON en user_profile.preferences y se validan aquí: un valor que ya no
// existe (un tema que se quitó) o que nunca se eligió toma el de por defecto. Un ajuste nuevo = una clave aquí y su fila
// en Ajustes; la base no cambia.
import { BOARD_THEMES, DEFAULT_BOARD_THEME, DEFAULT_PIECE_SET, PIECE_SETS } from "../themes/catalog.ts";

export const COORDINATES = { inside: "Dentro", outside: "Fuera", none: "Ninguna" } as const;

export type Preferences = {
  readonly pieceSet: string;
  readonly boardTheme: string;
  readonly coordinates: keyof typeof COORDINATES;
};

export const DEFAULT_PREFERENCES: Preferences = { pieceSet: DEFAULT_PIECE_SET, boardTheme: DEFAULT_BOARD_THEME, coordinates: "inside" };

const VALID: { readonly [K in keyof Preferences]: (v: unknown) => boolean } = {
  pieceSet: (v) => PIECE_SETS.some((p) => p.id === v),
  boardTheme: (v) => BOARD_THEMES.some((t) => t.id === v),
  coordinates: (v) => typeof v === "string" && v in COORDINATES,
};

/** Lo guardado (o lo que llega de un formulario), con cada clave válida o la de por defecto; ignora lo que no conoce */
export function parsePreferences(raw: unknown): Preferences {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: Record<string, unknown> = { ...DEFAULT_PREFERENCES };
  for (const key of Object.keys(VALID) as (keyof Preferences)[]) if (VALID[key](r[key])) out[key] = r[key];
  return out as Preferences;
}

/** Solo las claves válidas de un cambio parcial: lo que se puede guardar */
export function validChanges(changes: unknown): Partial<Preferences> {
  const r = changes && typeof changes === "object" ? (changes as Record<string, unknown>) : {};
  return Object.fromEntries((Object.keys(VALID) as (keyof Preferences)[]).filter((k) => k in r && VALID[k](r[k])).map((k) => [k, r[k]]));
}
