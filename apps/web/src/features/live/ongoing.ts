// La pestaña «En curso» del panel de Jugar (propuesta de la Fase 7): tus partidas en juego y tus retos abiertos, los
// que creaste y los que te hicieron. Solo servidor.
import { db, game } from "@chess/db";
import { and, desc, eq, gt, or } from "drizzle-orm";
import { card, peopleByIds, type PersonCard } from "@/features/profile/people";

export type Ongoing = {
  readonly id: string;
  readonly status: "playing" | "open";
  readonly base: number;
  readonly increment: number;
  readonly rated: boolean;
  /** Null: un reto por enlace que nadie aceptó todavía */
  readonly opponent: PersonCard | null;
  /** En un reto abierto: lo creaste tú (esperas) o te lo hicieron */
  readonly mine: boolean;
};

// shortcut: los retos no caducan todavía; se muestran los de las últimas 24 h hasta que caduquen de verdad
const OPEN_FOR_MS = 24 * 60 * 60 * 1000;

/** La partida en juego de alguien, si tiene una. Nadie juega dos a la vez (como chess.com y lichess): con una en juego no
 *  se busca, ni se crea ni se acepta un reto, y el sitio ofrece volver a ella */
export async function activeGameOf(userId: string): Promise<string | null> {
  const [g] = await db.select({ id: game.id }).from(game).where(and(eq(game.status, "playing"), or(eq(game.whiteId, userId), eq(game.blackId, userId)))).limit(1);
  return g?.id ?? null;
}

export async function getOngoing(me: string): Promise<Ongoing[]> {
  const rows = await db
    .select({ id: game.id, status: game.status, base: game.base, increment: game.increment, rated: game.rated, whiteId: game.whiteId, blackId: game.blackId, createdBy: game.createdBy, invitedId: game.invitedId })
    .from(game)
    .where(
      or(
        and(eq(game.status, "playing"), or(eq(game.whiteId, me), eq(game.blackId, me))),
        and(eq(game.status, "open"), or(eq(game.createdBy, me), eq(game.invitedId, me)), gt(game.createdAt, new Date(Date.now() - OPEN_FOR_MS))),
      ),
    )
    .orderBy(desc(game.createdAt))
    .limit(20);
  const other = (r: (typeof rows)[number]) =>
    r.status === "playing" ? (r.whiteId === me ? r.blackId : r.whiteId) : r.createdBy === me ? r.invitedId : r.createdBy;
  const people = await peopleByIds(rows.flatMap((r) => other(r) ?? []));
  return rows.map((r) => {
    const o = other(r);
    const p = o ? people.get(o) : undefined;
    return {
      id: r.id,
      status: r.status as "playing" | "open",
      base: r.base,
      increment: r.increment,
      rated: r.rated,
      opponent: p ? card(p) : null,
      mine: r.createdBy === me,
    };
  });
}
