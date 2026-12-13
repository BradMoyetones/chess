import { signTicket } from "@chess/contracts/ticket";
import { connection } from "next/server";
import { getUser } from "@/features/auth/session";
import { getProfile } from "@/features/profile/profiles";

// GET /api/realtime/ticket → { ticket, url }: el pase de 60 s para conectar con `realtime` (§2.5). Solo con sesión y
// nombre elegido; quien mira sin cuenta no necesita ticket para jugar, pero sí para conectarse en esta fase.
export async function GET() {
  await connection();
  const secret = process.env.REALTIME_SECRET, url = process.env.REALTIME_URL;
  if (!secret || !url) return Response.json({ error: "Partidas en vivo no configuradas" }, { status: 503 });
  const user = await getUser();
  const profile = user && (await getProfile(user.id));
  if (!user || !profile) return Response.json({ error: "Entra para jugar" }, { status: 401 });
  return Response.json({ ticket: signTicket({ sub: user.id, name: profile.handle }, secret), url }, { headers: { "cache-control": "no-store" } });
}
