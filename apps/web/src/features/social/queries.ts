// Lo social para leer: perfiles por nombre, clasificación y seguir/bloquear (el historial y las estadísticas: profile/history.ts).
import type { Category } from "@chess/contracts";
import { block, db, follow, rating, userProfile } from "@chess/db";
import { and, count, desc, eq, or, sql } from "drizzle-orm";
import { cache } from "react";
import { card, peopleByIds, type PersonCard } from "@/features/profile/people";


export const getProfileByHandle = cache(async (handle: string) => {
  const [p] = await db.select().from(userProfile).where(sql`lower(${userProfile.handle}) = lower(${handle})`);
  return p ?? null;
});

/** Los mejores de una categoría; los provisionales también, marcados (con pocos jugadores no quedaría nadie) */
export async function getLeaderboard(category: Category, limit = 50) {
  return db
    .select({ userId: rating.userId, handle: userProfile.handle, rating: rating.rating, deviation: rating.deviation, volatility: rating.volatility, updatedAt: rating.updatedAt, games: rating.games })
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
