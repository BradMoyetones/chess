import { avatar, db } from "@chess/db";
import { eq } from "drizzle-orm";
import { imageInfo } from "@/features/profile/avatar-image";

// GET /media/avatar/<userId>?v=… → la foto que esa persona subió (WebP o PNG, validada al subir; el tipo sale de sus
// bytes). La URL cambia con cada foto nueva (v), así que se guarda en caché un año; nosniff + CSP: nunca se interpreta
// como otra cosa que una imagen.
export async function GET(_req: Request, { params }: RouteContext<"/media/avatar/[id]">) {
  const { id } = await params;
  const [row] = await db.select({ image: avatar.image }).from(avatar).where(eq(avatar.userId, id));
  if (!row) return new Response("No existe", { status: 404 });
  const bytes = new Uint8Array(row.image);
  return new Response(bytes, {
    headers: {
      "content-type": imageInfo(bytes)?.type ?? "application/octet-stream",
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
    },
  });
}
