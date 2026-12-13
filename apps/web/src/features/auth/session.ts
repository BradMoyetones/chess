// Lectura de la sesión en el servidor. Cada Server Action la vuelve a verificar: ocultar UI no protege datos.
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { auth } from "./auth";

/** Una sola lectura por render */
export const getUser = cache(async () => {
  await connection(); // better-auth mira la hora: siempre en la visita
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

/** El usuario, o a /login con vuelta a `next` */
export async function requireUser(next: string) {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}
