import { site } from "@/config/site";
import { getUser } from "@/features/auth/session";
import { getProfile } from "@/features/profile/profiles";

// «Mis partidas» del menú: el menú es el mismo para todos, así que esta ruta lleva al historial de quien entró
export async function GET() {
  // Sobre site.url y no req.url: en el contenedor standalone req.url trae el host interno
  const to = (path: string) => Response.redirect(new URL(path, site.url), 303);
  const user = await getUser();
  if (!user) return to("/login?next=%2Fme%2Fgames");
  const profile = await getProfile(user.id);
  return to(profile ? `/u/${encodeURIComponent(profile.handle)}?tab=games` : "/signup");
}
