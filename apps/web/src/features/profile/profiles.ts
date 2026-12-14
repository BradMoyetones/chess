import { db, handleHistory, userProfile } from "@chess/db";
import { and, eq, ne, sql } from "drizzle-orm";
import { cache } from "react";
import { HANDLE_MAX_CHANGES, sameHandle } from "@/features/handles/handles";

/** El perfil de quien entró, o null si todavía no eligió handle */
export const getProfile = cache(async (userId: string) => {
  const [row] = await db.select().from(userProfile).where(eq(userProfile.userId, userId));
  return row ?? null;
});

/**
 * Libre = nadie lo usa ni lo dejó al cambiarse (sin mirar mayúsculas). `userId`: quien pregunta; sus propios handles
 * viejos sí le sirven (volver a uno no se le niega).
 */
export async function isHandleFree(handle: string, userId?: string): Promise<boolean> {
  const lower = handle.toLowerCase();
  const [[used], [left]] = await Promise.all([
    db.select({ id: userProfile.userId }).from(userProfile).where(and(sql`lower(${userProfile.handle}) = ${lower}`, userId ? ne(userProfile.userId, userId) : undefined)).limit(1),
    db.select({ id: handleHistory.userId }).from(handleHistory).where(and(sql`lower(${handleHistory.handle}) = ${lower}`, userId ? ne(handleHistory.userId, userId) : undefined)).limit(1),
  ]);
  return !used && !left;
}

/** Crea el perfil con ese handle. "taken" si alguien lo usa o lo dejó (el índice único de la base decide la carrera). */
export async function claimHandle(userId: string, handle: string, country: string | null): Promise<"ok" | "taken"> {
  if (!(await isHandleFree(handle))) return "taken";
  const rows = await db.insert(userProfile).values({ userId, handle, country }).onConflictDoNothing().returning({ id: userProfile.userId });
  return rows.length ? "ok" : "taken";
}

/** El handle actual de quien usaba antes `oldHandle`: para que /u/<viejo> lleve al de ahora */
export async function currentHandleOf(oldHandle: string): Promise<string | null> {
  const [row] = await db
    .select({ handle: userProfile.handle })
    .from(handleHistory)
    .innerJoin(userProfile, eq(userProfile.userId, handleHistory.userId))
    .where(sql`lower(${handleHistory.handle}) = ${oldHandle.toLowerCase()}`)
    .limit(1);
  return row?.handle ?? null;
}

export type RenameResult = "ok" | "taken" | "limit" | "same";

/**
 * Cambia el handle. Solo mayúsculas: libre y no cuenta. Uno distinto: hasta HANDLE_MAX_CHANGES veces; el viejo queda en
 * handle_history (suyo para siempre) y, si vuelve a uno que dejó, ese sale del historial.
 */
export async function renameHandle(userId: string, next: string): Promise<RenameResult> {
  const profile = await getProfile(userId);
  if (!profile) return "taken";
  if (profile.handle === next) return "same";
  if (sameHandle(profile.handle, next)) {
    await db.update(userProfile).set({ handle: next }).where(eq(userProfile.userId, userId));
    return "ok";
  }
  if (profile.handleChanges >= HANDLE_MAX_CHANGES) return "limit";
  if (!(await isHandleFree(next, userId))) return "taken";
  try {
    await db.transaction(async (tx) => {
      await tx.delete(handleHistory).where(and(eq(handleHistory.userId, userId), sql`lower(${handleHistory.handle}) = ${next.toLowerCase()}`));
      await tx.insert(handleHistory).values({ userId, handle: profile.handle });
      await tx.update(userProfile).set({ handle: next, handleChanges: sql`${userProfile.handleChanges} + 1` }).where(eq(userProfile.userId, userId));
    });
  } catch {
    return "taken"; // alguien lo tomó entre el chequeo y la escritura: lo decide el índice único
  }
  return "ok";
}
