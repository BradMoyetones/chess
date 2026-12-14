// Quién puede mandarle un reto directo a quién. Solo servidor y fuera de actions.ts a propósito: como acción expuesta
// diría a cualquiera si dos personas se bloquearon.
import { db, follow, userProfile } from "@chess/db";
import { and, eq, or } from "drizzle-orm";
import { parsePreferences } from "@/features/preferences/preferences";
import { isBlockedBetween } from "@/features/social/queries";

/** Si `me` puede mandarle un reto directo a `to`: no bloqueados y según «Quién te puede retar» de `to` */
export async function challengeProblem(me: string, to: string): Promise<string | null> {
  if (me === to) return "No puedes retarte a ti.";
  const [target] = await db.select({ preferences: userProfile.preferences }).from(userProfile).where(eq(userProfile.userId, to));
  if (!target) return "Esa persona no existe.";
  if (await isBlockedBetween(me, to)) return "No puedes retar a esta persona.";
  const who = parsePreferences(target.preferences).challenges;
  if (who === "nobody") return "Esta persona no recibe retos.";
  if (who === "friends") {
    const both = await db.select({ u: follow.userId }).from(follow).where(or(and(eq(follow.userId, me), eq(follow.targetId, to)), and(eq(follow.userId, to), eq(follow.targetId, me))));
    if (both.length < 2) return "Esta persona solo recibe retos de sus amigos.";
  }
  return null;
}

