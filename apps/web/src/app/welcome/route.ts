import { site } from "@/config/site";
import { isGuest } from "@/features/auth/guest";
import { getUser } from "@/features/auth/session";
import { handleProblem } from "@/features/handles/handles";
import { isCountry } from "@/features/profile/flags";
import { claimHandle, getProfile } from "@/features/profile/profiles";

// Como en Koma: destino del registro (callbackURL de Crater ID). Reclama el handle elegido en /signup y abre /play.
// Si alguien lo tomó en el medio, vuelve a /signup a elegir otro. El país se propone con el de Cloudflare (CF-IPCountry;
// XX y T1 = desconocido o Tor, no están en el sprite); se cambia u oculta en Ajustes.
export async function GET(req: Request) {
  // Sobre site.url y no req.url: en el contenedor standalone req.url trae el host interno
  const to = (path: string) => Response.redirect(new URL(path, site.url), 303);
  const user = await getUser();
  if (!user) return to("/login?next=%2Fplay");
  // Un invitado se vuelve cuenta solo pasando por Crater ID (ahí se mueven sus partidas), nunca reclamando un nombre aquí
  if (isGuest(user)) return to("/signup");
  if (await getProfile(user.id)) return to("/play");

  const handle = new URL(req.url).searchParams.get("handle") ?? "";
  if (handleProblem(handle)) return to("/signup");
  const country = req.headers.get("cf-ipcountry")?.toLowerCase();
  if ((await claimHandle(user.id, handle, isCountry(country) ? country : null)) === "taken") return to(`/signup?taken=${encodeURIComponent(handle)}`);
  return to("/play");
}
