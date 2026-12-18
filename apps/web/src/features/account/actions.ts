"use server";
// Eliminar la cuenta de Chess (no la de Crater ID: con ella se puede volver a entrar y empezar de cero). Al momento, sin
// días de gracia: el cascade de `user` borra perfil, foto, ratings, puzzles, amigos, bloqueos, avisos, mensajes y
// reportes; las partidas quedan con el asiento en null («Cuenta eliminada») y el handle queda libre.
import { db, game, user } from "@chess/db";
import { and, eq, or } from "drizzle-orm";
import { headers } from "next/headers";
import { auth } from "@/features/auth/auth";
import { getUser } from "@/features/auth/session";
import { getProfile } from "@/features/profile/profiles";

const PLAYING = "Termina tu partida en curso antes de eliminar la cuenta.";

export async function deleteAccount(confirm: string): Promise<{ ok: true } | { error: string }> {
  const me = await getUser();
  if (!me) return { error: "Tu sesión terminó: vuelve a entrar." };
  const profile = await getProfile(me.id);
  if (!profile || confirm !== profile.handle) return { error: "Escribe tu nombre de usuario tal cual." };
  try {
    await db.transaction(async (tx) => {
      // Primero los retos que creaste: borrados, ya nadie los acepta mientras se comprueba lo demás (su aviso se va con ellos)
      await tx.delete(game).where(and(eq(game.status, "open"), eq(game.createdBy, me.id)));
      const [playing] = await tx.select({ id: game.id }).from(game).where(and(eq(game.status, "playing"), or(eq(game.whiteId, me.id), eq(game.blackId, me.id)))).limit(1);
      if (playing) throw new Error(PLAYING);
      // Un reto directo que te hicieron quedaría como reto por enlace al irse tu asiento: queda rechazado
      await tx.update(game).set({ status: "declined" }).where(and(eq(game.status, "open"), eq(game.invitedId, me.id)));
      await tx.delete(user).where(eq(user.id, me.id));
    });
  } catch (error) {
    if ((error as Error).message === PLAYING) return { error: PLAYING };
    throw error;
  }
  // La sesión ya no existe (cascade); signOut quita la cookie
  await auth.api.signOut({ headers: await headers() }).catch(() => {});
  return { ok: true };
}
