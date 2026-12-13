import { db, userProfile } from "@chess/db";
import { eq, sql } from "drizzle-orm";
import { cache } from "react";

/** El perfil de quien entró, o null si todavía no eligió handle */
export const getProfile = cache(async (userId: string) => {
  const [row] = await db.select().from(userProfile).where(eq(userProfile.userId, userId));
  return row ?? null;
});

export async function isHandleFree(handle: string): Promise<boolean> {
  const [row] = await db.select({ id: userProfile.userId }).from(userProfile).where(sql`lower(${userProfile.handle}) = ${handle}`).limit(1);
  return !row;
}

/** Crea el perfil con ese handle. "taken" si alguien lo reservó primero (el índice único de la base decide). */
export async function claimHandle(userId: string, handle: string): Promise<"ok" | "taken"> {
  const rows = await db.insert(userProfile).values({ userId, handle }).onConflictDoNothing().returning({ id: userProfile.userId });
  return rows.length ? "ok" : "taken";
}
