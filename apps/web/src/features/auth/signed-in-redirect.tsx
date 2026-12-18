import { redirect } from "next/navigation";
import { getProfile } from "@/features/profile/profiles";
import { isGuest } from "./guest";
import { getUser } from "./session";

/**
 * Como en Koma: quien ya tiene handle no vuelve a /login ni a /signup. En /login basta con la sesión (sin handle, /play
 * lo manda a elegirlo). Un invitado sí entra: desde ahí crea su cuenta o entra a la que ya tiene. Va dentro de <Suspense>:
 * el formulario estático se pinta igual.
 */
export async function SignedInRedirect({ needsProfile }: { needsProfile: boolean }) {
  const user = await getUser();
  if (user && !isGuest(user) && (!needsProfile || (await getProfile(user.id)))) redirect("/play");
  return null;
}
