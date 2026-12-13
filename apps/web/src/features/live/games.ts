// Leer partidas en vivo desde el sitio: lo que pinta /game/[id] antes de conectarse a `realtime` (el reto abierto, los
// asientos y quién lo creó). Durante la partida manda `realtime`; esto no cambia nada.
import { db, game, userProfile } from "@chess/db";
import { eq, inArray } from "drizzle-orm";
import { cache } from "react";

export type GameSeat = { readonly id: string; readonly handle: string } | null;
export type GameView = {
  readonly id: string;
  readonly status: "open" | "playing" | "ended";
  readonly base: number;
  readonly increment: number;
  readonly rated: boolean;
  readonly createdBy: string | null;
  readonly white: GameSeat;
  readonly black: GameSeat;
};

export const getGameView = cache(async (id: string): Promise<GameView | null> => {
  if (!/^[A-Za-z0-9]{8}$/.test(id)) return null;
  const [g] = await db.select().from(game).where(eq(game.id, id));
  if (!g) return null;
  const ids = [g.whiteId, g.blackId].filter((x): x is string => !!x);
  const profiles = ids.length ? await db.select({ userId: userProfile.userId, handle: userProfile.handle }).from(userProfile).where(inArray(userProfile.userId, ids)) : [];
  const seat = (userId: string | null): GameSeat => (userId ? { id: userId, handle: profiles.find((p) => p.userId === userId)?.handle ?? "—" } : null);
  return { id: g.id, status: g.status, base: g.base, increment: g.increment, rated: g.rated, createdBy: g.createdBy, white: seat(g.whiteId), black: seat(g.blackId) };
});
