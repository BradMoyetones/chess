// Lectura de la sesión en el servidor. Cada Server Action la vuelve a verificar: ocultar UI no protege datos.
import { db, userProfile } from "@chess/db";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { cache } from "react";
import { auth } from "./auth";

/** Una sola lectura por render */
export const getUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

/** El handle de quien entró, o null si todavía no eligió uno */
export const getProfile = cache(async (userId: string) => {
  const [row] = await db.select().from(userProfile).where(eq(userProfile.userId, userId));
  return row ?? null;
});
