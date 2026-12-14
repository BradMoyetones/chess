import { connection } from "next/server";
import { getUser } from "@/features/auth/session";
import { handleProblem } from "@/features/handles/handles";
import { allow, clientIp } from "@/features/http/rate-limit";
import { isHandleFree } from "@/features/profile/profiles";

// GET /api/handles/<handle> → { available, problem? } para el chequeo en vivo de /signup y Ajustes (con sesión, tus
// handles viejos cuentan como libres para ti)
export async function GET(req: Request, { params }: RouteContext<"/api/handles/[handle]">) {
  await connection();
  if (!allow(clientIp(req), 60)) return Response.json({ error: "Demasiadas peticiones" }, { status: 429 });
  const { handle } = await params;
  const problem = handleProblem(handle);
  if (problem) return Response.json({ available: false, problem });
  const user = await getUser();
  return Response.json({ available: await isHandleFree(handle, user?.id) }, { headers: { "cache-control": "no-store" } });
}
