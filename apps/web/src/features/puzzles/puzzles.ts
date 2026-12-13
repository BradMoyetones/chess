// Elegir el próximo puzzle: uno de tu nivel (±150) que no hayas intentado; si no queda ninguno, el más cercano.
import { db, puzzle, puzzleAttempt } from "@chess/db";
import { and, asc, between, notExists, eq, sql } from "drizzle-orm";

export type PuzzleRow = typeof puzzle.$inferSelect;

const RANGE = 150;

export async function nextPuzzle(userId: string | null, rating: number): Promise<PuzzleRow | null> {
  const fresh = userId
    ? notExists(db.select().from(puzzleAttempt).where(and(eq(puzzleAttempt.userId, userId), eq(puzzleAttempt.puzzleId, puzzle.id))))
    : undefined;
  const [near] = await db.select().from(puzzle).where(and(between(puzzle.rating, rating - RANGE, rating + RANGE), fresh)).orderBy(sql`random()`).limit(1);
  if (near) return near;
  const [closest] = await db.select().from(puzzle).where(fresh).orderBy(asc(sql`abs(${puzzle.rating} - ${rating})`)).limit(1);
  return closest ?? null;
}
