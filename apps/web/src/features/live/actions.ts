"use server";
// Retos por enlace («Jugar con un amigo»): crear deja un asiento ocupado y la partida en `open`; quien abre el enlace y
// acepta ocupa el otro y la partida pasa a `playing`, que es cuando `realtime` la toma. Ritmos solo de la rejilla.
import { newGameId, TIME_CONTROLS } from "@chess/contracts";
import { db, game } from "@chess/db";
import { and, eq, isNull, ne, or, sql } from "drizzle-orm";
import { getUser } from "@/features/auth/session";
import { getProfile } from "@/features/profile/profiles";
import { isBlockedBetween } from "@/features/social/queries";

const player = async () => {
  const user = await getUser();
  return user && (await getProfile(user.id)) ? user : null;
};

export async function createChallenge(input: { base: number; increment: number; color: "white" | "black" | "random"; rated: boolean }): Promise<{ id: string } | { error: string }> {
  const me = await player();
  if (!me) return { error: "Entra para retar a alguien." };
  if (!TIME_CONTROLS.some((t) => t.base === input.base && t.increment === input.increment)) return { error: "Ritmo no válido." };
  if (!["white", "black", "random"].includes(input.color)) return { error: "Color no válido." };
  const color = input.color === "random" ? (crypto.getRandomValues(new Uint8Array(1))[0]! < 128 ? "white" : "black") : input.color;
  const id = newGameId();
  await db.insert(game).values({ id, createdBy: me.id, ...(color === "white" ? { whiteId: me.id } : { blackId: me.id }), base: input.base, increment: input.increment, rated: !!input.rated, status: "open" });
  return { id };
}

export async function acceptChallenge(id: string): Promise<{ ok: true } | { error: string }> {
  const me = await player();
  if (!me) return { error: "Entra para aceptar el reto." };
  const [open] = await db.select({ createdBy: game.createdBy }).from(game).where(eq(game.id, id));
  if (open?.createdBy && (await isBlockedBetween(open.createdBy, me.id))) return { error: "No puedes aceptar este reto." };
  // Un solo UPDATE condicionado ocupa el asiento libre y empieza la partida: si dos lo aceptan a la vez, entra uno
  const [taken] = await db
    .update(game)
    .set({ status: "playing", whiteId: sql`coalesce(${game.whiteId}, ${me.id})`, blackId: sql`coalesce(${game.blackId}, ${me.id})` })
    .where(and(eq(game.id, id), eq(game.status, "open"), ne(game.createdBy, me.id), or(isNull(game.whiteId), isNull(game.blackId))))
    .returning({ id: game.id });
  return taken ? { ok: true } : { error: "Este reto ya no está disponible." };
}

export async function cancelChallenge(id: string): Promise<void> {
  const me = await player();
  if (me) await db.delete(game).where(and(eq(game.id, id), eq(game.status, "open"), eq(game.createdBy, me.id)));
}
