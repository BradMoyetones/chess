// Los avisos de la campana: crearlos (y publicarlos a `realtime` con pg_notify, que los reenvía al canal personal) y
// leerlos. Solo servidor. Qué avisos recibe cada persona lo eligen sus ajustes (Notificaciones); los retos llegan siempre.
import { INBOX_CHANNEL, type Notice } from "@chess/contracts";
import { db, game, notification, userProfile } from "@chess/db";
import { and, count, desc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { parsePreferences } from "@/features/preferences/preferences";
import { card, peopleByIds } from "@/features/profile/people";

export type Kind = Notice["kind"];
/** Un aviso en la lista: si ya se leyó y, en un reto, cómo quedó (abierto, en juego, terminado o rechazado) */
export type NoticeRow = Notice & { readonly read: boolean; readonly state: (typeof game.$inferSelect)["status"] | null };

const WANTS = { follow: "notifyFollow", friend: "notifyFriend", accepted: "notifyAccepted" } as const;

type Row = { id: number; kind: Kind; actorId: string; gameId: string | null; readAt: Date | null; createdAt: Date };

async function toNotices(rows: readonly Row[]): Promise<NoticeRow[]> {
  const gameIds = rows.flatMap((r) => (r.gameId ? [r.gameId] : []));
  const [people, games] = await Promise.all([
    peopleByIds(rows.map((r) => r.actorId)),
    gameIds.length ? db.select({ id: game.id, base: game.base, increment: game.increment, rated: game.rated, status: game.status }).from(game).where(inArray(game.id, gameIds)) : [],
  ]);
  return rows.flatMap((r) => {
    const actor = people.get(r.actorId);
    if (!actor) return [];
    const g = games.find((x) => x.id === r.gameId);
    return [
      {
        id: r.id,
        kind: r.kind,
        actor: card(actor),
        game: g ? { id: g.id, base: g.base, increment: g.increment, rated: g.rated } : null,
        at: r.createdAt.getTime(),
        read: !!r.readAt,
        state: g?.status ?? null,
      },
    ];
  });
}

/** Crea el aviso y lo manda al momento a quien tenga el sitio abierto. Seguir y dejar de seguir varias veces no llena la
 *  campana: un aviso igual que no se ha leído se reemplaza. */
export async function notify(to: string, kind: Kind, actorId: string, gameId: string | null = null): Promise<void> {
  if (to === actorId) return;
  const [target] = await db.select({ preferences: userProfile.preferences }).from(userProfile).where(eq(userProfile.userId, to));
  if (!target) return;
  if (kind !== "challenge" && !parsePreferences(target.preferences)[WANTS[kind]]) return;
  const row = await db.transaction(async (tx) => {
    if (kind === "follow" || kind === "friend")
      await tx.delete(notification).where(and(eq(notification.userId, to), eq(notification.actorId, actorId), inArray(notification.kind, ["follow", "friend"]), isNull(notification.readAt)));
    const [r] = await tx.insert(notification).values({ userId: to, kind, actorId, gameId }).returning();
    return r!;
  });
  const [notice] = await toNotices([row]);
  if (!notice) return;
  const { read: _read, state: _state, ...payload } = notice;
  await db.execute(sql`select pg_notify(${INBOX_CHANNEL}, ${JSON.stringify({ to, notice: payload })})`);
}

/** Los avisos de alguien, del más nuevo al más viejo; `before` = id del último ya mostrado (para «Cargar más») */
export async function getNotices(userId: string, limit: number, before?: number): Promise<NoticeRow[]> {
  const rows = await db
    .select()
    .from(notification)
    .where(and(eq(notification.userId, userId), before ? lt(notification.id, before) : undefined))
    .orderBy(desc(notification.id))
    .limit(limit);
  return toNotices(rows);
}

export async function unreadCount(userId: string): Promise<number> {
  const [r] = await db.select({ n: count() }).from(notification).where(and(eq(notification.userId, userId), isNull(notification.readAt)));
  return r?.n ?? 0;
}

export async function markRead(userId: string, id?: number): Promise<void> {
  await db
    .update(notification)
    .set({ readAt: new Date() })
    .where(and(eq(notification.userId, userId), isNull(notification.readAt), id === undefined ? undefined : eq(notification.id, id)));
}
