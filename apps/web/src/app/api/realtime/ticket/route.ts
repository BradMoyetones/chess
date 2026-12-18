import { signTicket } from "@chess/contracts/ticket";
import { connection } from "next/server";
import { isGuest } from "@/features/auth/guest";
import { getUser } from "@/features/auth/session";
import { getProfile } from "@/features/profile/profiles";

// GET /api/realtime/ticket → { ticket, url }: el pase de 60 s para conectar con `realtime` (§2.5). Con sesión y nombre
// elegido, o como invitado (su nombre es Invitado-XXXX y el ticket lo marca).
export async function GET() {
  await connection();
  const secret = process.env.REALTIME_SECRET, url = process.env.REALTIME_URL;
  if (!secret || !url) return Response.json({ error: "Partidas en vivo no configuradas" }, { status: 503 });
  const user = await getUser();
  const guest = isGuest(user);
  const name = guest ? user?.name : user && (await getProfile(user.id))?.handle;
  if (!user || !name) return Response.json({ error: "Entra para jugar" }, { status: 401 });
  return Response.json({ ticket: signTicket({ sub: user.id, name, guest }, secret), url }, { headers: { "cache-control": "no-store" } });
}
