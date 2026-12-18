// Invitados (7.11): juegan en línea sin cuenta, con el plugin `anonymous` de Better Auth. Fuera de "use server".
import { db, game, gameChat, report } from "@chess/db";
import { and, eq, isNull, ne, or } from "drizzle-orm";

/** Invitado-0000…9999. Puede repetirse: no es un enlace ni se busca */
export const guestName = () => `Invitado-${String(Math.floor(Math.random() * 10_000)).padStart(4, "0")}`;

/** ¿Es un invitado? Su `user.name` es «Invitado-XXXX»; el de una cuenta es el nombre real de Crater ID, que no es público */
export const isGuest = (user: { isAnonymous?: boolean | null } | null | undefined) => !!user?.isAnonymous;

/**
 * Pasa lo del invitado `from` a la cuenta `to`. Va en `onLinkAccount`, justo antes de que el plugin borre al invitado: el
 * cascade dejaría sus asientos en null («Cuenta eliminada»). Una partida contra esa misma cuenta se deja, para que no
 * quede contra sí misma.
 */
export async function moveGuest(from: string, to: string) {
  await db.transaction(async (tx) => {
    await tx.update(game).set({ whiteId: to }).where(and(eq(game.whiteId, from), or(isNull(game.blackId), ne(game.blackId, to))));
    await tx.update(game).set({ blackId: to }).where(and(eq(game.blackId, from), or(isNull(game.whiteId), ne(game.whiteId, to))));
    await tx.update(game).set({ createdBy: to }).where(eq(game.createdBy, from));
    await tx.update(game).set({ invitedId: to }).where(eq(game.invitedId, from));
    await tx.update(gameChat).set({ userId: to }).where(eq(gameChat.userId, from));
    await tx.update(report).set({ targetId: to }).where(eq(report.targetId, from));
  });
}
