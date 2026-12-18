// Cómo se ve cada persona en el sitio: handle, foto (la propia, si no la de Crater ID), bandera y nombre de Crater ID.
// Lo usan el perfil, las partidas, la clasificación y la cabecera; nadie más arma estos datos.
import { avatar, db, user, userProfile } from "@chess/db";
import { and, eq, inArray, type SQL } from "drizzle-orm";
import { cache } from "react";

/** Lo que viaja al navegador para pintar a alguien en una barra o una lista. guest: un invitado (7.11): `handle` es su
 *  nombre «Invitado-XXXX» y no tiene página en /u/ */
export type PersonCard = { readonly id: string; readonly handle: string; readonly image: string | null; readonly country: string | null; readonly guest?: boolean };
/** Más lo del perfil: el nombre (null si lo ocultó) y la bio */
export type Person = PersonCard & { readonly name: string | null; readonly bio: string };

/** La foto propia se sirve desde /media/avatar; `v` cambia al subir otra, así se puede guardar en caché un año */
export const avatarUrl = (userId: string, updatedAt: Date) => `/media/avatar/${userId}?v=${updatedAt.getTime().toString(36)}`;

async function select(where: SQL | undefined): Promise<Person[]> {
  const rows = await db
    .select({
      id: userProfile.userId,
      handle: userProfile.handle,
      country: userProfile.country,
      bio: userProfile.bio,
      showName: userProfile.showName,
      name: user.name,
      image: user.image,
      avatarAt: avatar.updatedAt,
    })
    .from(userProfile)
    .innerJoin(user, eq(user.id, userProfile.userId))
    .leftJoin(avatar, eq(avatar.userId, userProfile.userId))
    .where(where);
  return rows.map((r) => ({
    id: r.id,
    handle: r.handle,
    country: r.country,
    bio: r.bio,
    name: r.showName ? r.name : null,
    // Solo https: lo que trae Crater ID se pinta tal cual en un <img>
    image: r.avatarAt ? avatarUrl(r.id, r.avatarAt) : r.image?.startsWith("https://") ? r.image : null,
  }));
}

export const getPerson = cache(async (userId: string) => (await select(eq(userProfile.userId, userId)))[0] ?? null);

/** Varias personas de una vez, por id, con los invitados (las cuentas sin perfil no salen) */
export async function peopleByIds(ids: readonly string[]): Promise<Map<string, Person>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  const [people, guests] = await Promise.all([
    select(inArray(userProfile.userId, unique)),
    db.select({ id: user.id, name: user.name }).from(user).where(and(inArray(user.id, unique), eq(user.isAnonymous, true))),
  ]);
  const asGuest = (g: { id: string; name: string }): Person => ({ id: g.id, handle: g.name, image: null, country: null, guest: true, name: null, bio: "" });
  return new Map([...people, ...guests.map(asGuest)].map((p) => [p.id, p]));
}

/** Solo lo público de una barra o una lista, para pasarlo a un componente de cliente */
export const card = ({ id, handle, image, country, guest }: PersonCard): PersonCard => ({ id, handle, image, country, ...(guest && { guest }) });
