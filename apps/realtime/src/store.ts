// Dónde viven las partidas fuera de la memoria del actor. Aquí, la forma y un almacén en memoria (tests y desarrollo);
// el de Postgres llega en el paso 4.4 con la misma interfaz.
import { newGameId, type Category, type GameState, type Notice, type TimeControl } from "@chess/contracts";

export type Player = GameState["white"];
export type Ratings = NonNullable<GameState["ratings"]>;
export type Termination = NonNullable<GameState["termination"]>;

export interface GameRecord {
  readonly id: string;
  readonly white: Player;
  readonly black: Player;
  readonly timeControl: TimeControl;
  readonly rated: boolean;
  /** Jugadas ya hechas (para retomar la partida tras un reinicio) */
  readonly moves: readonly string[];
  /** Relojes tras la última jugada guardada y cuándo fue, para que el reloj siga donde iba */
  readonly clock?: { readonly white: number; readonly black: number; readonly at: number };
  /** Si ya terminó: se muestra tal cual, sin volver a calcular ratings */
  readonly outcome?: { readonly result: GameState["result"]; readonly termination: Termination; readonly ratings: Ratings | null };
}

/** Una línea del chat de partida tal como se guarda */
export type StoredChat = { readonly id: number; readonly userId: string; readonly text: string; readonly at: number };

export interface GameStore {
  load(id: string): Promise<GameRecord | null>;
  /** Cada jugada se guarda al momento (la partida sobrevive a un reinicio), con el reloj de quien la hizo para el PGN */
  saveMove(id: string, uci: string, clock: { white: number; black: number }, mover: "white" | "black"): Promise<void>;
  /** Guarda el resultado y, si cuenta para el rating, devuelve los cambios */
  finish(id: string, result: GameState["result"], termination: Termination): Promise<Ratings | null>;
  /** La revancha: misma gente y ritmo, colores cambiados */
  rematch(from: GameRecord): Promise<string>;
  /** Para el emparejamiento: el rating de la base (nunca el que diga el cliente) y a quién bloqueó */
  ratingOf(userId: string, category: Category): Promise<number>;
  blocksOf(userId: string): Promise<ReadonlySet<string>>;
  /** La partida en juego de alguien, si tiene una: nadie juega dos a la vez */
  activeGame(userId: string): Promise<string | null>;
  /** Una partida nueva ya en juego (la crea el emparejamiento) */
  createGame(input: { white: { id: string; name: string }; black: { id: string; name: string }; timeControl: TimeControl; rated: boolean }): Promise<string>;
  /** Canal personal: los amigos (se siguen los dos), que son quienes ven su presencia */
  friendsOf(userId: string): Promise<readonly string[]>;
  /** «Última vez en línea» de quienes tienen el sitio abierto */
  seen(userIds: readonly string[]): Promise<void>;
  /** Los avisos que publica el sitio, a quién van; devuelve cómo dejar de escuchar */
  onNotice(fn: (to: string, notice: Notice) => void): () => void;
  /** Chat de partida: el historial, en orden, y guardar una línea */
  chatOf(gameId: string): Promise<StoredChat[]>;
  saveChat(gameId: string, userId: string, text: string): Promise<StoredChat>;
  /** Si dos jugadores pueden chatear: nadie bloqueó a nadie y el ajuste «Quién te escribe» de cada uno deja pasar al otro */
  chatOpen(a: string, b: string): Promise<boolean>;
}

type MemoryExtras = {
  readonly games: Map<string, GameRecord & { result?: string; termination?: string }>;
  /** Pares [quien sigue, a quién] (pruebas) */
  readonly follows: Set<string>;
  readonly lastSeen: Map<string, number>;
  /** Lo que haría el sitio con pg_notify (pruebas) */
  notify(to: string, notice: Notice): void;
  /** Pares «a|b» con el chat cerrado (pruebas) */
  readonly chatClosed: Set<string>;
  /** Quién tiene una partida en juego y cuál (pruebas) */
  readonly busy: Map<string, string>;
};

export function memoryStore(records: readonly GameRecord[] = []): GameStore & MemoryExtras {
  const games = new Map<string, GameRecord & { result?: string; termination?: string }>(records.map((r) => [r.id, { ...r }]));
  const follows = new Set<string>(), lastSeen = new Map<string, number>();
  const listeners = new Set<(to: string, notice: Notice) => void>();
  const chats = new Map<string, StoredChat[]>(), chatClosed = new Set<string>(), busy = new Map<string, string>();
  let chatId = 0;
  return {
    games,
    follows,
    lastSeen,
    chatClosed,
    busy,
    async activeGame(userId) {
      return busy.get(userId) ?? null;
    },
    async chatOf(gameId) {
      return [...(chats.get(gameId) ?? [])];
    },
    async saveChat(gameId, userId, text) {
      const line = { id: ++chatId, userId, text, at: Date.now() };
      chats.set(gameId, [...(chats.get(gameId) ?? []), line]);
      return line;
    },
    async chatOpen(a, b) {
      return !chatClosed.has(`${a}|${b}`) && !chatClosed.has(`${b}|${a}`);
    },
    notify(to, notice) {
      for (const fn of listeners) fn(to, notice);
    },
    async friendsOf(userId) {
      return [...follows].filter((f) => f.startsWith(`${userId}>`)).map((f) => f.slice(userId.length + 1)).filter((t) => follows.has(`${t}>${userId}`));
    },
    async seen(userIds) {
      for (const id of userIds) lastSeen.set(id, Date.now());
    },
    onNotice(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    async load(id) {
      return games.get(id) ?? null;
    },
    async saveMove(id, uci) {
      const g = games.get(id);
      if (g) games.set(id, { ...g, moves: [...g.moves, uci] });
    },
    async finish(id, result, termination) {
      const g = games.get(id);
      if (g) games.set(id, { ...g, outcome: { result, termination, ratings: null } });
      return null;
    },
    async rematch(from) {
      const id = newGameId();
      games.set(id, { ...from, id, white: from.black, black: from.white, moves: [] });
      return id;
    },
    async ratingOf() {
      return 1500;
    },
    async blocksOf() {
      return new Set();
    },
    async createGame({ white, black, timeControl, rated }) {
      const id = newGameId();
      const player = (p: { id: string; name: string }) => ({ ...p, rating: 1500, provisional: true });
      games.set(id, { id, white: player(white), black: player(black), timeControl, rated, moves: [] });
      return id;
    },
  };
}
