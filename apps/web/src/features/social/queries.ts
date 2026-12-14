// Lo social para leer: perfiles por nombre, ratings, récord, historial de partidas, clasificación y seguir/bloquear.
import type { Category } from "@chess/contracts";
import { block, db, follow, game, rating, userProfile } from "@chess/db";
import { and, count, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { cache } from "react";
import { card, peopleByIds, type PersonCard } from "@/features/profile/people";

export const CATEGORIES = { bullet: "Bala", blitz: "Blitz", rapid: "Rápida", classical: "Clásica" } as const satisfies Record<Category, string>;
/** Provisional mientras la desviación sea alta (lichess: RD ≥ 110) */
export const provisional = (deviation: number) => deviation >= 110;

export const getProfileByHandle = cache(async (handle: string) => {
  const [p] = await db.select().from(userProfile).where(sql`lower(${userProfile.handle}) = lower(${handle})`);
  return p ?? null;
});

export async function getRatings(userId: string) {
  return db.select().from(rating).where(eq(rating.userId, userId));
}

const finished = (userId: string) => and(or(eq(game.whiteId, userId), eq(game.blackId, userId)), eq(game.status, "ended"), ne(game.termination, "abort"));

/** Ganadas, tablas y perdidas (sin anuladas) */
export async function getRecord(userId: string) {
  const [r] = await db
    .select({
      total: count(),
      wins: sql<number>`count(*) filter (where (${game.whiteId} = ${userId} and ${game.result} = '1-0') or (${game.blackId} = ${userId} and ${game.result} = '0-1'))`,
      draws: sql<number>`count(*) filter (where ${game.result} = '1/2-1/2')`,
    })
    .from(game)
    .where(finished(userId));
  const total = Number(r?.total ?? 0), wins = Number(r?.wins ?? 0), draws = Number(r?.draws ?? 0);
  return { total, wins, draws, losses: total - wins - draws };
}

export const PAGE_SIZE = 20;
/** Una página del historial, la más reciente primero, con el rival y el resultado desde el punto de vista de `userId` */
export async function getGames(userId: string, page: number) {
  const rows = await db.select().from(game).where(finished(userId)).orderBy(desc(game.endedAt)).limit(PAGE_SIZE + 1).offset(page * PAGE_SIZE);
  const others = [...new Set(rows.map((g) => (g.whiteId === userId ? g.blackId : g.whiteId)).filter((x): x is string => !!x))];
  const names = others.length ? await db.select({ userId: userProfile.userId, handle: userProfile.handle }).from(userProfile).where(inArray(userProfile.userId, others)) : [];
  return {
    more: rows.length > PAGE_SIZE,
    games: rows.slice(0, PAGE_SIZE).map((g) => {
      const color = g.whiteId === userId ? ("white" as const) : ("black" as const);
      const opponentId = color === "white" ? g.blackId : g.whiteId;
      const outcome = g.result === "1/2-1/2" ? ("draw" as const) : (g.result === "1-0") === (color === "white") ? ("win" as const) : ("loss" as const);
      const before = color === "white" ? g.whiteRating : g.blackRating, after = color === "white" ? g.whiteRatingAfter : g.blackRatingAfter;
      return {
        id: g.id,
        color,
        opponent: names.find((n) => n.userId === opponentId)?.handle ?? "—",
        outcome,
        termination: g.termination,
        base: g.base,
        increment: g.increment,
        rated: g.rated,
        change: before !== null && after !== null ? after - before : null,
        plies: g.moves ? g.moves.split(" ").length : 0,
        endedAt: g.endedAt,
      };
    }),
  };
}

/** Los mejores de una categoría; los provisionales también, marcados (con pocos jugadores no quedaría nadie) */
export async function getLeaderboard(category: Category, limit = 50) {
  return db
    .select({ userId: rating.userId, handle: userProfile.handle, rating: rating.rating, deviation: rating.deviation, games: rating.games })
    .from(rating)
    .innerJoin(userProfile, eq(userProfile.userId, rating.userId))
    .where(eq(rating.category, category))
    .orderBy(desc(rating.rating))
    .limit(limit);
}

export async function getRelation(me: string, target: string) {
  const [[f], [b], [followers]] = await Promise.all([
    db.select().from(follow).where(and(eq(follow.userId, me), eq(follow.targetId, target))),
    db.select().from(block).where(and(eq(block.userId, me), eq(block.targetId, target))),
    db.select({ n: count() }).from(follow).where(eq(follow.targetId, target)),
  ]);
  return { following: !!f, blocked: !!b, followers: Number(followers?.n ?? 0) };
}

export async function getFollowers(target: string) {
  const [r] = await db.select({ n: count() }).from(follow).where(eq(follow.targetId, target));
  return Number(r?.n ?? 0);
}

/** A quién bloqueó `userId`, lo más reciente primero (Ajustes → Privacidad) */
export async function getBlocked(userId: string): Promise<PersonCard[]> {
  const rows = await db.select({ id: block.targetId }).from(block).where(eq(block.userId, userId)).orderBy(desc(block.createdAt));
  const people = await peopleByIds(rows.map((r) => r.id));
  return rows.flatMap((r) => { const p = people.get(r.id); return p ? [card(p)] : []; });
}

/** Si alguno bloqueó al otro (para no emparejar ni aceptar retos) */
export async function isBlockedBetween(a: string, b: string) {
  const [r] = await db.select({ n: count() }).from(block).where(or(and(eq(block.userId, a), eq(block.targetId, b)), and(eq(block.userId, b), eq(block.targetId, a))));
  return Number(r?.n ?? 0) > 0;
}
