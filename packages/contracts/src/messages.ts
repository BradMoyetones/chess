// Los mensajes entre el navegador y `realtime`, validados con zod en los dos lados. El servidor manda: el cliente solo
// pide (jugar, rendirse, ofrecer tablas…) y el servidor responde con eventos numerados (`v`). Al reconectar, el cliente
// manda `hello` con el último `v` que vio y recibe lo que le falta, o el estado entero.
import { z } from "zod";

/** Ritmos de la rejilla (como chess.com), en segundos: base + incremento */
export const TIME_CONTROLS = [
  { base: 60, increment: 0 },
  { base: 180, increment: 0 },
  { base: 180, increment: 2 },
  { base: 300, increment: 0 },
  { base: 600, increment: 0 },
  { base: 900, increment: 10 },
  { base: 1800, increment: 0 },
] as const;

export const timeControl = z.object({ base: z.number().int().min(1).max(10_800), increment: z.number().int().min(0).max(180) });
export type TimeControl = z.infer<typeof timeControl>;

/** Segundos para la primera jugada de cada uno (el reloj aún no corre); si no llega, la partida se anula */
export const FIRST_MOVE_SECONDS = 30;
/** Segundos que tiene quien se desconecta en juego para volver; si no, pierde por abandono (o se anula sin jugadas) */
export const ABANDON_SECONDS = 60;

export type Category = "bullet" | "blitz" | "rapid" | "classical";
/** Categoría de rating por el tiempo estimado de la partida, base + 40·incremento (como lichess) */
export function categoryOf({ base, increment }: TimeControl): Category {
  const estimate = base + 40 * increment;
  return estimate < 180 ? "bullet" : estimate < 480 ? "blitz" : estimate < 1500 ? "rapid" : "classical";
}

export const gameId = z.string().regex(/^[A-Za-z0-9]{8}$/);
const ID_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz0123456789";
/** Un id de partida nuevo: 8 caracteres al azar (crypto del navegador o de Node) */
export const newGameId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => ID_CHARS[b % ID_CHARS.length]).join("");
const uci = z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/);
const color = z.enum(["white", "black"]);

/** Largo máximo de un mensaje del chat de partida (como lichess) */
export const CHAT_MAX = 140;

/** Frases rápidas sobre el campo (como lichess): las de la partida cambian a las de después al terminar. En una partida
 *  con un invitado son lo único que se puede mandar, y el servidor lo comprueba */
export const QUICK_PHRASES = {
  playing: ["Hola 👋", "Suerte", "Buena partida", "Gracias"],
  ended: ["Buena partida", "Bien jugado", "Gracias", "Me tengo que ir"],
} as const;
export const isQuickPhrase = (text: string) => Object.values(QUICK_PHRASES).some((list) => (list as readonly string[]).includes(text));

// Cliente → servidor
export const clientMessage = z.discriminatedUnion("type", [
  /** Entrar a una partida (jugando o mirando); `since` = último evento visto, para ponerse al día */
  z.object({ type: z.literal("hello"), game: gameId, since: z.number().int().min(0).optional() }),
  /** `ply` = jugadas que había cuando se jugó: una jugada repetida o vieja se descarta. `lag` = lo que el cliente estima
   *  que tarda en llegar (la mitad del ping), en ms: se le devuelve al reloj dentro de una cuota */
  z.object({ type: z.literal("move"), uci, ply: z.number().int().min(0), lag: z.number().min(0).max(60_000).optional() }),
  z.object({ type: z.literal("resign") }),
  z.object({ type: z.literal("abort") }),
  z.object({ type: z.literal("draw"), action: z.enum(["offer", "accept", "decline"]) }),
  z.object({ type: z.literal("rematch"), action: z.enum(["offer", "accept", "decline"]) }),
  z.object({ type: z.literal("ping"), t: z.number() }),
  /** Emparejamiento rápido: entrar a la cola de un ritmo de la rejilla (`join` lleva ritmo y rating), o salir */
  z.object({ type: z.literal("pool"), action: z.enum(["join", "leave"]), timeControl: timeControl.optional(), rated: z.boolean().optional() }),
  /** El canal personal, abierto mientras se navega: presencia de los amigos y avisos al instante */
  z.object({ type: z.literal("inbox") }),
  /** Un mensaje en el chat de la partida (solo los dos jugadores) */
  z.object({ type: z.literal("chat"), text: z.string().trim().min(1).max(CHAT_MAX) }),
]);
export type ClientMessage = z.infer<typeof clientMessage>;

/** guest: un invitado (7.11), sin perfil ni rating */
const player = z.object({ id: z.string(), name: z.string(), rating: z.number().int().nullable(), provisional: z.boolean(), guest: z.boolean().optional() });
const clock = z.object({ white: z.number(), black: z.number() });
export const termination = z.enum(["checkmate", "stalemate", "insufficient", "fifty-moves", "threefold", "timeout", "resign", "agreement", "abort", "abandon"]);
const result = z.enum(["1-0", "0-1", "1/2-1/2", "*"]);
const ratingChange = z.object({ before: z.number().int(), after: z.number().int() });

export const gameState = z.object({
  id: gameId,
  white: player,
  black: player,
  timeControl,
  rated: z.boolean(),
  moves: z.array(uci),
  clock,
  /** Quién tiene el reloj corriendo; null antes de la primera jugada de cada uno y al terminar */
  running: color.nullable(),
  status: z.enum(["playing", "ended"]),
  result,
  termination: termination.nullable(),
  drawOffer: color.nullable(),
  rematchOffer: color.nullable(),
  ratings: z.object({ white: ratingChange, black: ratingChange }).nullable(),
});
export type GameState = z.infer<typeof gameState>;

/** Un aviso de la campana tal como se pinta: quién, qué y, si es un reto, cuál. Lo arma el sitio y `realtime` lo reenvía */
export const notice = z.object({
  id: z.number().int(),
  kind: z.enum(["follow", "friend", "challenge", "accepted"]),
  actor: z.object({ id: z.string(), handle: z.string(), image: z.string().nullable(), country: z.string().nullable() }),
  game: z.object({ id: gameId, base: z.number().int(), increment: z.number().int(), rated: z.boolean() }).nullable(),
  at: z.number(),
});
export type Notice = z.infer<typeof notice>;
/** Lo que el sitio publica con pg_notify en INBOX_CHANNEL: a quién va y el aviso */
export const inboxPayload = z.object({ to: z.string(), notice });
export const INBOX_CHANNEL = "chess_inbox";

/** Una línea del chat de partida: quién (por color), qué y cuándo */
export const chatLine = z.object({ id: z.number().int(), by: color, text: z.string(), at: z.number() });
export type ChatLine = z.infer<typeof chatLine>;

// Servidor → cliente. Todos los que cambian la partida llevan `v`.
const versioned = { v: z.number().int().min(1) };
export const serverMessage = z.discriminatedUnion("type", [
  /** El estado entero: al entrar, o al reconectar si faltan demasiados eventos */
  z.object({ type: z.literal("state"), ...versioned, game: gameState, you: color.nullable() }),
  z.object({ type: z.literal("move"), ...versioned, uci, san: z.string(), clock, running: color.nullable() }),
  z.object({ type: z.literal("end"), ...versioned, result, termination, ratings: gameState.shape.ratings }),
  z.object({ type: z.literal("draw"), ...versioned, action: z.enum(["offer", "decline"]), by: color }),
  z.object({ type: z.literal("rematch"), ...versioned, action: z.enum(["offer", "decline"]), by: color }),
  /** La revancha empezó: la nueva partida */
  z.object({ type: z.literal("next"), ...versioned, game: gameId }),
  /** El rival se fue o volvió (la cuenta atrás para reclamar el abandono la lleva el servidor) */
  z.object({ type: z.literal("presence"), ...versioned, color, online: z.boolean() }),
  z.object({ type: z.literal("pong"), t: z.number() }),
  /** La cola: esperando, fuera, emparejado (con la partida nueva) u ocupado: ya juegas otra (`game`), a la que se vuelve.
   *  Nunca dos partidas a la vez, como chess.com y lichess */
  z.object({ type: z.literal("pool"), status: z.enum(["waiting", "left", "paired", "busy"]), game: gameId.optional() }),
  /** Canal personal: los amigos en línea al abrirlo, luego cada cambio, y los avisos nuevos */
  z.object({ type: z.literal("friends"), online: z.array(z.string()) }),
  z.object({ type: z.literal("friend"), id: z.string(), online: z.boolean() }),
  z.object({ type: z.literal("notice"), notice }),
  /** Chat de partida, solo a los jugadores y sin `v` (no cambia la partida): el historial al entrar, con si el chat está
   *  abierto entre los dos (privacidad y bloqueos), y luego cada línea nueva */
  z.object({ type: z.literal("chats"), lines: z.array(chatLine), open: z.boolean() }),
  z.object({ type: z.literal("chat"), line: chatLine }),
  /** Quiénes miran la partida (sin los jugadores), a todos los conectados */
  z.object({ type: z.literal("watchers"), names: z.array(z.string()) }),
  z.object({
    type: z.literal("error"),
    code: z.enum(["bad-message", "not-found", "not-your-turn", "illegal", "not-player", "ended", "chat-closed", "chat-rate"]),
    message: z.string(),
  }),
]);
export type ServerMessage = z.infer<typeof serverMessage>;

/** Lee un mensaje de texto: JSON y forma válidos, o null (el que llama responde `bad-message`) */
export function parseClient(raw: string): ClientMessage | null {
  try {
    const parsed = clientMessage.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function parseServer(raw: string): ServerMessage | null {
  try {
    const parsed = serverMessage.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
