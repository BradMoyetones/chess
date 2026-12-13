// Dónde viven las partidas fuera de la memoria del actor. Aquí, la forma y un almacén en memoria (tests y desarrollo);
// el de Postgres llega en el paso 4.4 con la misma interfaz.
import { newGameId, type GameState, type TimeControl } from "@chess/contracts";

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

export interface GameStore {
  load(id: string): Promise<GameRecord | null>;
  /** Cada jugada se guarda al momento (la partida sobrevive a un reinicio) */
  saveMove(id: string, uci: string, clock: { white: number; black: number }): Promise<void>;
  /** Guarda el resultado y, si cuenta para el rating, devuelve los cambios */
  finish(id: string, result: GameState["result"], termination: Termination): Promise<Ratings | null>;
  /** La revancha: misma gente y ritmo, colores cambiados */
  rematch(from: GameRecord): Promise<string>;
}

export function memoryStore(records: readonly GameRecord[] = []): GameStore & { readonly games: Map<string, GameRecord & { result?: string; termination?: string }> } {
  const games = new Map<string, GameRecord & { result?: string; termination?: string }>(records.map((r) => [r.id, { ...r }]));
  return {
    games,
    async load(id) {
      return games.get(id) ?? null;
    },
    async saveMove(id, uci) {
      const g = games.get(id);
      if (g) games.set(id, { ...g, moves: [...g.moves, uci] });
    },
    async finish(id, result, termination) {
      const g = games.get(id);
      if (g) games.set(id, { ...g, result, termination });
      return null;
    },
    async rematch(from) {
      const id = newGameId();
      games.set(id, { ...from, id, white: from.black, black: from.white, moves: [] });
      return id;
    },
  };
}
