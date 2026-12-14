"use server";
// Ajustes → Perfil y Privacidad. Cada acción vuelve a leer la sesión y valida lo que llega: el formulario no protege
// nada. Nombre, correo y foto de Crater ID no se tocan aquí (se cambian en Crater ID).
import { avatar, db, userProfile } from "@chess/db";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getUser } from "@/features/auth/session";
import { handleProblem, HANDLE_TEXT } from "@/features/handles/handles";
import { allow } from "@/features/http/rate-limit";
import { isCountry } from "./flags";
import { getProfile, renameHandle } from "./profiles";
import { acceptableAvatar, BIO_MAX } from "./avatar-image";

async function me() {
  const user = await getUser();
  return user && (await getProfile(user.id)) ? user.id : null;
}

const refresh = () => revalidatePath("/", "layout");

export type ActionResult = { ok: true } | { ok: false; error: string };
const fail = (error: string): ActionResult => ({ ok: false, error });

/** País (null = no mostrar), bio y si se ve el nombre de Crater ID; solo cambia lo que llega */
export async function saveProfile(input: { country?: string | null; bio?: string; showName?: boolean }): Promise<ActionResult> {
  const id = await me();
  if (!id) return fail("Tu sesión terminó. Entra de nuevo.");
  const set: { country?: string | null; bio?: string; showName?: boolean } = {};
  if (input.country !== undefined) {
    const country = input.country === null ? null : String(input.country).toLowerCase();
    if (country !== null && !isCountry(country)) return fail("Ese país no está en la lista.");
    set.country = country;
  }
  if (input.bio !== undefined) {
    const bio = String(input.bio).replace(/\s+/g, " ").trim();
    if (bio.length > BIO_MAX) return fail(`La bio admite hasta ${BIO_MAX} caracteres.`);
    set.bio = bio;
  }
  if (input.showName !== undefined) set.showName = input.showName === true;
  if (Object.keys(set).length) await db.update(userProfile).set(set).where(eq(userProfile.userId, id));
  refresh();
  return { ok: true };
}

const RENAME_TEXT = { taken: HANDLE_TEXT.taken, limit: "Ya usaste tus 3 cambios de nombre.", same: "Ese ya es tu nombre." } as const;

export async function changeHandle(next: string): Promise<ActionResult> {
  const id = await me();
  if (!id) return fail("Tu sesión terminó. Entra de nuevo.");
  if (!allow(`rename:${id}`, 10)) return fail("Demasiados intentos. Espera un momento.");
  const handle = String(next ?? "");
  const problem = handleProblem(handle);
  if (problem) return fail(HANDLE_TEXT[problem]);
  const r = await renameHandle(id, handle);
  if (r !== "ok") return fail(RENAME_TEXT[r]);
  refresh();
  return { ok: true };
}

/** La foto ya recortada en el navegador (WebP o PNG); el servidor revisa formato, bytes y lado */
export async function uploadAvatar(form: FormData): Promise<ActionResult> {
  const id = await me();
  if (!id) return fail("Tu sesión terminó. Entra de nuevo.");
  if (!allow(`avatar:${id}`, 10)) return fail("Demasiadas fotos seguidas. Espera un momento.");
  const file = form.get("file");
  if (!(file instanceof Blob)) return fail("No llegó la foto.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!acceptableAvatar(bytes)) return fail("Esa imagen no sirve. Prueba con otra.");
  const image = Buffer.from(bytes);
  await db.insert(avatar).values({ userId: id, image }).onConflictDoUpdate({ target: avatar.userId, set: { image, updatedAt: new Date() } });
  refresh();
  return { ok: true };
}

/** Volver a la foto de Crater ID */
export async function removeAvatar(): Promise<ActionResult> {
  const id = await me();
  if (!id) return fail("Tu sesión terminó. Entra de nuevo.");
  await db.delete(avatar).where(eq(avatar.userId, id));
  refresh();
  return { ok: true };
}
