import { redirect } from "next/navigation";
import { getProfile } from "@/features/profile/profiles";
import { getUser } from "./session";

/**
 * Como en Koma: quien ya tiene handle no vuelve a /login ni a /signup. En /login basta con la sesión (sin handle, /play
 * lo manda a elegirlo). Va dentro de <Suspense>: el formulario estático se pinta igual.
 */
export async function SignedInRedirect({ needsProfile }: { needsProfile: boolean }) {
  const user = await getUser();
  if (user && (!needsProfile || (await getProfile(user.id)))) redirect("/play");
  return null;
}
