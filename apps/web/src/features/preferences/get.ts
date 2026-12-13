import { cookies } from "next/headers";
import { cache } from "react";
import { getUser } from "@/features/auth/session";
import { getProfile } from "@/features/profile/profiles";
import { parsePreferences, type Preferences } from "./preferences";

/** Cookie de los ajustes de quien no tiene perfil (como lichess): el servidor los pinta sin parpadeo */
export const GUEST_COOKIE = "chess-prefs";

export const readGuestCookie = async (): Promise<unknown> => {
  try {
    return JSON.parse((await cookies()).get(GUEST_COOKIE)?.value ?? "null");
  } catch {
    return null; // una cookie rota vale lo mismo que ninguna
  }
};

/** Los ajustes de quien visita: los de su perfil, o los de su cookie de invitado */
export const getPreferences = cache(async (): Promise<Preferences> => {
  const user = await getUser();
  const profile = user && (await getProfile(user.id));
  return parsePreferences(profile ? profile.preferences : await readGuestCookie());
});
