"use server";
// Retos por enlace («Jugar con un amigo»): crear deja un asiento ocupado y la partida en `open`; quien abre el enlace y
// acepta ocupa el otro y la partida pasa a `playing`, que es cuando `realtime` la toma. Ritmos solo de la rejilla.
// Un reto directo (`to`, desde un perfil o Amigos) solo lo acepta o rechaza esa persona, y le llega como aviso.
import { gameId, newGameId, TIME_CONTROLS } from "@chess/contracts";
import { db, game, notification, report } from "@chess/db";
import { and, eq, isNull, ne, or, sql } from "drizzle-orm";
import { isGuest } from "@/features/auth/guest";
import { getUser } from "@/features/auth/session";
import { notify } from "@/features/notifications/notices";
import { getProfile } from "@/features/profile/profiles";
import { isBlockedBetween } from "@/features/social/queries";
import { challengeProblem } from "./challenge-rules";
import { activeGameOf } from "./ongoing";
import { isReportReason } from "./chat-rules";

const player = async () => {
  const user = await getUser();
  return user && (await getProfile(user.id)) ? user : null;
};
/** Una cuenta con nombre elegido o un invitado (que solo juega sin rating, 7.11) */
const playerOrGuest = async () => {
  const user = await getUser();
  if (isGuest(user)) return { user: user!, guest: true };
  return user && (await getProfile(user.id)) ? { user, guest: false } : null;
};

export async function createChallenge(input: { base: number; increment: number; color: "white" | "black" | "random"; rated: boolean; to?: string }): Promise<{ id: string } | { error: string }> {
  const who = await playerOrGuest();
  if (!who) return { error: "Entra para retar a alguien." };
  const me = who.user;
  if (who.guest && input.to) return { error: "Como invitado solo puedes retar por enlace." };
  if (await activeGameOf(me.id)) return { error: "Termina tu partida en juego antes de crear un reto." };
  if (!TIME_CONTROLS.some((t) => t.base === input.base && t.increment === input.increment)) return { error: "Ritmo no válido." };
  if (!["white", "black", "random"].includes(input.color)) return { error: "Color no válido." };
  const to = typeof input.to === "string" ? input.to : null;
  if (to) {
    const problem = await challengeProblem(me.id, to);
    if (problem) return { error: problem };
  }
  const color = input.color === "random" ? (crypto.getRandomValues(new Uint8Array(1))[0]! < 128 ? "white" : "black") : input.color;
  const id = newGameId();
  await db.insert(game).values({ id, createdBy: me.id, invitedId: to, ...(color === "white" ? { whiteId: me.id } : { blackId: me.id }), base: input.base, increment: input.increment, rated: !who.guest && !!input.rated, status: "open" });
  if (to) await notify(to, "challenge", me.id, id);
  return { id };
}

export async function acceptChallenge(id: string): Promise<{ ok: true } | { error: string }> {
  const who = await playerOrGuest();
  if (!who) return { error: "Entra para aceptar el reto." };
  const me = who.user;
  const [open] = await db.select({ createdBy: game.createdBy, invitedId: game.invitedId, rated: game.rated }).from(game).where(eq(game.id, id));
  if (who.guest && open?.rated) return { error: "Este reto cuenta para el rating. Entra con Crater ID para aceptarlo." };
  // Nadie juega dos a la vez: ni quien acepta ni quien retó (pudo empezar otra mientras el enlace esperaba)
  if (await activeGameOf(me.id)) return { error: "Ya tienes una partida en juego: termínala antes de aceptar otra." };
  if (open?.createdBy && (await activeGameOf(open.createdBy))) return { error: "Quien te retó está jugando otra partida. Prueba en un rato." };
  if (open?.invitedId && open.invitedId !== me.id) return { error: "Este reto es para otra persona." };
  if (open?.createdBy && (await isBlockedBetween(open.createdBy, me.id))) return { error: "No puedes aceptar este reto." };
  // Un solo UPDATE condicionado ocupa el asiento libre y empieza la partida: si dos lo aceptan a la vez, entra uno.
  // created_at pasa a ser la hora de inicio (lo que muestra «Empezó hace…»), no la del reto
  const [taken] = await db
    .update(game)
    .set({ status: "playing", createdAt: sql`now()`, whiteId: sql`coalesce(${game.whiteId}, ${me.id})`, blackId: sql`coalesce(${game.blackId}, ${me.id})` })
    .where(
      and(
        eq(game.id, id),
        eq(game.status, "open"),
        ne(game.createdBy, me.id),
        or(isNull(game.whiteId), isNull(game.blackId)),
        // Lo mismo que arriba, dentro del UPDATE: dos aceptaciones a la vez no abren dos partidas
        sql`not exists (select 1 from "game" g where g.status = 'playing' and ${me.id} in (g.white_id, g.black_id))`,
      ),
    )
    .returning({ id: game.id });
  if (!taken) return { error: "Este reto ya no está disponible." };
  // Su aviso queda leído; quien retó se entera (y su pantalla de espera entra a la partida)
  await db.update(notification).set({ readAt: new Date() }).where(and(eq(notification.gameId, id), eq(notification.userId, me.id), isNull(notification.readAt)));
  // Sin aviso si acepta un invitado: no tiene perfil para la tarjeta. La pantalla de espera igual lo ve (se refresca)
  if (open?.createdBy && !who.guest) await notify(open.createdBy, "accepted", me.id, id);
  return { ok: true };
}

/** La persona invitada dice que no: el reto queda `declined` (quien retó lo ve en su pantalla de espera) */
export async function declineChallenge(id: string): Promise<void> {
  const me = await player();
  if (!me) return;
  const [declined] = await db.update(game).set({ status: "declined" }).where(and(eq(game.id, id), eq(game.status, "open"), eq(game.invitedId, me.id))).returning({ id: game.id });
  if (declined) await db.update(notification).set({ readAt: new Date() }).where(and(eq(notification.gameId, id), eq(notification.userId, me.id), isNull(notification.readAt)));
}

export async function cancelChallenge(id: string): Promise<void> {
  const me = (await playerOrGuest())?.user;
  if (me) await db.delete(game).where(and(eq(game.id, id), eq(game.status, "open"), eq(game.createdBy, me.id)));
}

/** Reportar al rival desde el chat de una partida: solo a quien jugó contra ti en ella, una vez por partida */
export async function reportPlayer(id: string, reason: string): Promise<{ ok: true } | { error: string }> {
  const me = await player();
  if (!me) return { error: "Entra para reportar." };
  if (!gameId.safeParse(id).success || !isReportReason(reason)) return { error: "Reporte no válido." };
  const [g] = await db.select({ white: game.whiteId, black: game.blackId }).from(game).where(eq(game.id, id));
  const target = g?.white === me.id ? g.black : g?.black === me.id ? g.white : null;
  if (!target) return { error: "Solo puedes reportar a tu rival de esta partida." };
  await db.insert(report).values({ reporterId: me.id, targetId: target, gameId: id, reason }).onConflictDoNothing();
  return { ok: true };
}
