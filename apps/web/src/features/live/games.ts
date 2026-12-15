// Leer partidas en vivo desde el sitio: lo que pinta /game/[id] antes de conectarse a `realtime` (el reto abierto, los
// asientos y quién lo creó). Durante la partida manda `realtime`; esto no cambia nada.
import { db, game } from "@chess/db";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { card, peopleByIds, type PersonCard } from "@/features/profile/people";

export type GameSeat = PersonCard | null;
export type GameView = {
  readonly id: string;
  readonly status: "open" | "playing" | "ended" | "declined";
  readonly base: number;
  readonly increment: number;
  readonly rated: boolean;
  /** Cuándo empezó (ms): al emparejar o al aceptarse el reto */
  readonly startedAt: number;
  readonly createdBy: string | null;
  /** El reto directo: la única persona que puede aceptarlo */
  readonly invited: GameSeat;
  readonly white: GameSeat;
  readonly black: GameSeat;
};

export const getGameView = cache(async (id: string): Promise<GameView | null> => {
  if (!/^[A-Za-z0-9]{8}$/.test(id)) return null;
  const [g] = await db.select().from(game).where(eq(game.id, id));
  if (!g) return null;
  const ids = [g.whiteId, g.blackId, g.invitedId].filter((x): x is string => !!x);
  const people = await peopleByIds(ids);
  const seat = (userId: string | null): GameSeat => {
    if (!userId) return null;
    const p = people.get(userId);
    return p ? card(p) : { id: userId, handle: "—", image: null, country: null };
  };
  return { id: g.id, status: g.status, base: g.base, increment: g.increment, rated: g.rated, startedAt: g.createdAt.getTime(), createdBy: g.createdBy, invited: seat(g.invitedId), white: seat(g.whiteId), black: seat(g.blackId) };
});
