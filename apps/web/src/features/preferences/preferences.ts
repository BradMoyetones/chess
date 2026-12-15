// Los ajustes de quien juega, como datos: cada entrada de SETTINGS dice su pestaña, su texto, sus opciones y su valor por
// defecto. De aquí salen la validación, Ajustes y el engranaje del tablero. Un ajuste nuevo = una entrada aquí y quien lo
// use; la base no cambia (user_profile.preferences es JSON) y las pantallas lo pintan solas.
// Valores por defecto como chess.com, salvo «Mostrar movimientos legales», activo como en sus cuentas nuevas.
import { BOARD_THEMES, DEFAULT_BOARD_THEME, DEFAULT_PIECE_SET, DEFAULT_SOUND_SET, PIECE_SETS, SOUND_SETS } from "../themes/catalog.ts";

export const TABS = { board: "Tablero", play: "Jugar", analysis: "Análisis" } as const;
/** Ajustes de la cuenta: solo en Ajustes, no en el engranaje del tablero */
export const ACCOUNT_TABS = { privacy: "Privacidad", notifications: "Notificaciones" } as const;
export type Tab = keyof typeof TABS | keyof typeof ACCOUNT_TABS;

type Base = { readonly tab: Tab; readonly label: string; readonly description?: string };
type ChoiceSetting = Base & { readonly kind: "choice"; readonly options: Readonly<Record<string, string>>; readonly default: string; readonly picker?: "pieces" | "boards" };
type ToggleSetting = Base & { readonly kind: "toggle"; readonly default: boolean };
export type Setting = ChoiceSetting | ToggleSetting;

const names = (items: readonly { id: string; name: string }[]) => Object.fromEntries(items.map((i) => [i.id, i.name]));

export const SETTINGS = {
  pieceSet: { tab: "board", kind: "choice", label: "Piezas", picker: "pieces", options: names(PIECE_SETS), default: DEFAULT_PIECE_SET },
  boardTheme: { tab: "board", kind: "choice", label: "Tablero", picker: "boards", options: names(BOARD_THEMES), default: DEFAULT_BOARD_THEME },
  coordinates: { tab: "board", kind: "choice", label: "Coordenadas", description: "Letras y números en dos bordes del tablero.", options: { inside: "Dentro", outside: "Fuera", none: "Ninguna" }, default: "inside" },
  notation: { tab: "board", kind: "choice", label: "Notación de piezas", description: "En la lista de jugadas: ♘f3 o Cf3.", options: { figurine: "Figura", text: "Texto" }, default: "figurine" },
  animation: { tab: "board", kind: "choice", label: "Animación de piezas", description: "Al mover con clic y en las jugadas del rival. Soltar una pieza siempre es instantáneo.", options: { none: "Ninguna", fast: "Rápida", medium: "Media", slow: "Lenta" }, default: "medium" },
  highlightLastMove: { tab: "board", kind: "toggle", label: "Resaltar la última jugada", default: true },
  showDests: { tab: "board", kind: "toggle", label: "Mostrar movimientos legales", default: true },
  whiteOnBottom: { tab: "board", kind: "toggle", label: "Blancas siempre abajo", description: "En tus partidas y puzzles, aunque juegues con negras.", default: false },
  sound: { tab: "board", kind: "toggle", label: "Reproducir sonidos", default: true },
  soundSet: { tab: "board", kind: "choice", label: "Tema de sonido", options: names(SOUND_SETS), default: DEFAULT_SOUND_SET },
  moveMethod: { tab: "play", kind: "choice", label: "Método de movimiento", options: { both: "Arrastrar o clic", drag: "Arrastrar", click: "Clic" }, default: "both" },
  premoves: { tab: "play", kind: "toggle", label: "Permitir premoves", description: "Deja lista tu jugada mientras el rival piensa. Se aplica desde la próxima partida.", default: false },
  autoQueen: { tab: "play", kind: "toggle", label: "Coronar siempre a dama", description: "Mantén Alt al coronar para elegir otra pieza.", default: false },
  confirmResign: { tab: "play", kind: "toggle", label: "Confirmar al rendirse", default: true },
  engineLines: { tab: "analysis", kind: "choice", label: "Líneas del motor", options: { 1: "1", 2: "2", 3: "3", 4: "4", 5: "5" }, default: "3" },
  engineTime: { tab: "analysis", kind: "choice", label: "Tiempo máximo", options: { 3: "3 s", 5: "5 s", 10: "10 s", 20: "20 s", 30: "30 s", none: "Sin límite" }, default: "5" },
  challenges: { tab: "privacy", kind: "choice", label: "Quién te puede retar", description: "Desde tu perfil o tu lista de amigos. El enlace de «Jugar con un amigo» sirve para cualquiera que lo tenga.", options: { everyone: "Todos", friends: "Solo amigos", nobody: "Nadie" }, default: "everyone" },
  chat: { tab: "privacy", kind: "choice", label: "Quién te escribe en partida", description: "El chat es solo entre los dos jugadores. Si alguno lo limita, el chat de esa partida se cierra para ambos.", options: { everyone: "Todos", friends: "Solo amigos", nobody: "Nadie" }, default: "everyone" },
  notifyFollow: { tab: "notifications", kind: "toggle", label: "Nuevos seguidores", description: "Alguien empezó a seguirte.", default: true },
  notifyFriend: { tab: "notifications", kind: "toggle", label: "Nuevos amigos", description: "Alguien que sigues te siguió de vuelta.", default: true },
  notifyAccepted: { tab: "notifications", kind: "toggle", label: "Retos aceptados", description: "Alguien aceptó tu reto. Los retos que te hacen llegan siempre; quién puede retarte se elige en Privacidad.", default: true },
} as const satisfies Record<string, Setting>;

export type SettingKey = keyof typeof SETTINGS;
type ValueOf<S> = S extends { kind: "toggle" } ? boolean : S extends { options: infer O } ? keyof O & string : never;
export type Preferences = { readonly [K in SettingKey]: ValueOf<(typeof SETTINGS)[K]> };

export const DEFAULT_PREFERENCES = Object.fromEntries(Object.entries(SETTINGS).map(([k, s]) => [k, s.default])) as Preferences;

const valid = (s: Setting, v: unknown) => (s.kind === "toggle" ? typeof v === "boolean" : typeof v === "string" && Object.hasOwn(s.options, v));
const KEYS = Object.keys(SETTINGS) as SettingKey[];

/** Lo guardado, con cada clave válida o la de por defecto: un valor que ya no existe (un tema que se quitó) o que nunca
 *  se eligió toma el de por defecto; lo que no se conoce se ignora */
export function parsePreferences(raw: unknown): Preferences {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return Object.fromEntries(KEYS.map((k) => [k, valid(SETTINGS[k], r[k]) ? r[k] : SETTINGS[k].default])) as Preferences;
}

/** Solo las claves válidas de un cambio parcial: lo que se puede guardar */
export function validChanges(changes: unknown): Partial<Preferences> {
  const r = changes && typeof changes === "object" ? (changes as Record<string, unknown>) : {};
  return Object.fromEntries(KEYS.filter((k) => k in r && valid(SETTINGS[k], r[k])).map((k) => [k, r[k]]));
}

/** Duración de la animación en ms (los valores de lichess; chess.com no los publica) */
export const ANIMATION_MS: Record<Preferences["animation"], number> = { none: 0, fast: 120, medium: 250, slow: 500 };

export type TimeControl = { readonly base: number; readonly increment: number };

/** La animación del ajuste, acortada por el ritmo como en lichess: con el tiempo estimado T = base + 40·incremento (s),
 *  factor = (T − 60) / 300, entre 0 y 1,2; por debajo de 70 ms no se anima. En bala no hay animación (no resta
 *  tiempo de juego); sin reloj (bots, análisis) o con la partida terminada, la del ajuste tal cual. */
export function animationFor(animation: Preferences["animation"], clock?: TimeControl | null): number {
  const ms = ANIMATION_MS[animation];
  if (!clock) return ms;
  const factor = Math.min(1.2, Math.max(0, (clock.base + 40 * clock.increment - 60) / 300));
  return ms * factor < 70 ? 0 : Math.round(ms * factor);
}
