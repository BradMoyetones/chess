import { cache } from "react";
import { getUser } from "@/features/auth/session";
import { getProfile } from "@/features/profile/profiles";
import { DEFAULT_LOOK, type Look } from "./catalog";

/** Piezas y tablero de quien visita: los suyos si eligió, si no los de por defecto */
export const getLook = cache(async (): Promise<Look> => {
  const user = await getUser();
  const profile = user && (await getProfile(user.id));
  return { pieceSet: profile?.pieceSet ?? DEFAULT_LOOK.pieceSet, boardTheme: profile?.boardTheme ?? DEFAULT_LOOK.boardTheme };
});
