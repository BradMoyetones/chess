"use server";

import { db, userProfile } from "@chess/db";
import { eq, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { getUser } from "@/features/auth/session";
import { getProfile } from "@/features/profile/profiles";
import { GUEST_COOKIE, readGuestCookie } from "./get";
import { parsePreferences, validChanges } from "./preferences";

/** Guarda los ajustes que cambiaron, mezclados con los que ya había: en el perfil, o en la cookie si no hay perfil.
 *  Solo claves y valores conocidos. */
export async function savePreferences(changes: unknown): Promise<{ ok: boolean }> {
  const valid = validChanges(changes);
  if (!Object.keys(valid).length) return { ok: false };
  const user = await getUser();
  if (user && (await getProfile(user.id))) {
    await db
      .update(userProfile)
      .set({ preferences: sql`${userProfile.preferences} || ${JSON.stringify(valid)}::jsonb` })
      .where(eq(userProfile.userId, user.id));
    return { ok: true };
  }
  const merged = { ...parsePreferences(await readGuestCookie()), ...valid };
  (await cookies()).set(GUEST_COOKIE, JSON.stringify(merged), { maxAge: 60 * 60 * 24 * 365, sameSite: "lax", path: "/", httpOnly: true });
  return { ok: true };
}
