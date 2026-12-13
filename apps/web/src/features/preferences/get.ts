import { cache } from "react";
import { getUser } from "@/features/auth/session";
import { getProfile } from "@/features/profile/profiles";
import { DEFAULT_PREFERENCES, parsePreferences, type Preferences } from "./preferences";

/** Los ajustes de quien visita: los suyos si tiene perfil, si no los de por defecto */
export const getPreferences = cache(async (): Promise<Preferences> => {
  const user = await getUser();
  const profile = user && (await getProfile(user.id));
  return profile ? parsePreferences(profile.preferences) : DEFAULT_PREFERENCES;
});
