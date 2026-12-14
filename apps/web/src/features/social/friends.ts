// Los amigos de quien mira, para Retar y Ver: en partida ahora, visto por última vez y si acepta retos (los amigos
// pasan «Solo amigos»; «Nadie» no). En línea lo dice el canal personal en el navegador. Solo servidor.
import { db, game, userProfile } from "@chess/db";
import { and, eq, ilike, inArray, or } from "drizzle-orm";
import { parsePreferences } from "@/features/preferences/preferences";
import { getFollowGraph } from "@/features/profile/history";
import { card, peopleByIds, type PersonCard } from "@/features/profile/people";

export type FriendInfo = PersonCard & {
  readonly lastSeen: number | null;
  readonly playing: { readonly id: string; readonly base: number; readonly increment: number } | null;
  readonly challengeable: boolean;
};

export async function getFriends(me: string): Promise<FriendInfo[]> {
  const { friends } = await getFollowGraph(me);
  const ids = friends.map((f) => f.id);
  if (!ids.length) return [];
  const [profiles, games] = await Promise.all([
    db.select({ id: userProfile.userId, preferences: userProfile.preferences, lastSeen: userProfile.lastSeenAt }).from(userProfile).where(inArray(userProfile.userId, ids)),
    db
      .select({ id: game.id, whiteId: game.whiteId, blackId: game.blackId, base: game.base, increment: game.increment })
      .from(game)
      .where(and(eq(game.status, "playing"), or(inArray(game.whiteId, ids), inArray(game.blackId, ids)))),
  ]);
  return friends.map((f) => {
    const p = profiles.find((x) => x.id === f.id);
    const g = games.find((x) => x.whiteId === f.id || x.blackId === f.id);
    return {
      ...f,
      lastSeen: p?.lastSeen?.getTime() ?? null,
      playing: g ? { id: g.id, base: g.base, increment: g.increment } : null,
      challengeable: parsePreferences(p?.preferences).challenges !== "nobody",
    };
  });
}

/** Buscar personas por su nombre de usuario (contiene, sin distinguir mayúsculas) */
export async function searchPeople(q: string, limit = 30): Promise<PersonCard[]> {
  const term = q.trim().slice(0, 40);
  if (!term) return [];
  const rows = await db
    .select({ id: userProfile.userId })
    .from(userProfile)
    .where(ilike(userProfile.handle, `%${term.replace(/[\\%_]/g, "\\$&")}%`))
    .limit(limit);
  const people = await peopleByIds(rows.map((r) => r.id));
  return rows.flatMap((r) => {
    const p = people.get(r.id);
    return p ? [card(p)] : [];
  });
}
