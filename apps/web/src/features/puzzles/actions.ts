"use server";

import { db, puzzle, puzzleAttempt, userProfile } from "@chess/db";
import { and, eq } from "drizzle-orm";
import { getUser } from "@/features/auth/session";
import { ratedAfter } from "./rating";

/** Anota el primer intento de un puzzle y ajusta tu rating. Los siguientes intentos del mismo puzzle no cuentan. */
export async function recordAttempt(puzzleId: string, win: boolean): Promise<{ rating: number; delta: number } | null> {
  const user = await getUser();
  if (!user || typeof puzzleId !== "string" || typeof win !== "boolean") return null;
  return db.transaction(async (tx) => {
    // Sin perfil (un invitado) no se guarda nada: el perfil se mira antes de anotar el intento
    const [profile] = await tx.select({ rating: userProfile.puzzleRating }).from(userProfile).where(eq(userProfile.userId, user.id)).for("update");
    if (!profile) return null;
    const [first] = await tx.insert(puzzleAttempt).values({ userId: user.id, puzzleId, win }).onConflictDoNothing().returning();
    if (!first) return { rating: profile.rating, delta: 0 };
    const [p] = await tx.select({ rating: puzzle.rating }).from(puzzle).where(eq(puzzle.id, puzzleId));
    if (!p) return null;
    const rating = ratedAfter(profile.rating, p.rating, win);
    await tx.update(userProfile).set({ puzzleRating: rating }).where(eq(userProfile.userId, user.id));
    await tx.update(puzzleAttempt).set({ ratingAfter: rating }).where(and(eq(puzzleAttempt.userId, user.id), eq(puzzleAttempt.puzzleId, puzzleId)));
    return { rating, delta: rating - profile.rating };
  });
}
