"use server";

import { db, userProfile } from "@chess/db";
import { eq } from "drizzle-orm";
import { getUser } from "@/features/auth/session";
import { BOARD_THEMES, PIECE_SETS, type Look } from "./catalog";

/** Guarda las piezas y el tablero elegidos en Ajustes. Solo ids del catálogo. */
export async function saveLook(look: Look): Promise<{ ok: boolean }> {
  const user = await getUser();
  if (!user) return { ok: false };
  if (!PIECE_SETS.some((p) => p.id === look.pieceSet) || !BOARD_THEMES.some((t) => t.id === look.boardTheme)) return { ok: false };
  await db.update(userProfile).set({ pieceSet: look.pieceSet, boardTheme: look.boardTheme }).where(eq(userProfile.userId, user.id));
  return { ok: true };
}
