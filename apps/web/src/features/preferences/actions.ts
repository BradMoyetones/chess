"use server";

import { db, userProfile } from "@chess/db";
import { eq, sql } from "drizzle-orm";
import { getUser } from "@/features/auth/session";
import { validChanges } from "./preferences";

/** Guarda los ajustes que cambiaron, mezclados con los que ya había. Solo claves y valores conocidos. */
export async function savePreferences(changes: unknown): Promise<{ ok: boolean }> {
  const user = await getUser();
  const valid = validChanges(changes);
  if (!user || !Object.keys(valid).length) return { ok: false };
  await db
    .update(userProfile)
    .set({ preferences: sql`${userProfile.preferences} || ${JSON.stringify(valid)}::jsonb` })
    .where(eq(userProfile.userId, user.id));
  return { ok: true };
}
