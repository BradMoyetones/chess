import { connection } from "next/server";
import { handleProblem } from "@/features/handles/handles";
import { allow, clientIp } from "@/features/http/rate-limit";
import { isHandleFree } from "@/features/profile/profiles";

// GET /api/handles/<handle> → { available, problem? } para el chequeo en vivo de /signup
export async function GET(req: Request, { params }: RouteContext<"/api/handles/[handle]">) {
  await connection();
  if (!allow(clientIp(req), 60)) return Response.json({ error: "Demasiadas peticiones" }, { status: 429 });
  const { handle } = await params;
  const problem = handleProblem(handle);
  if (problem) return Response.json({ available: false, problem });
  return Response.json({ available: await isHandleFree(handle) }, { headers: { "cache-control": "no-store" } });
}
