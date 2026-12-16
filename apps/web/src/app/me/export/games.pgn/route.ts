import { getUser } from "@/features/auth/session";
import { profilePgn } from "@/features/live/game-pgn";
import { getProfile } from "@/features/profile/profiles";
import { parseFilter } from "@/features/profile/tracks";

// GET /me/export/games.pgn → todas tus partidas terminadas, con relojes (Ajustes → Cuenta)
export async function GET() {
  const user = await getUser();
  const profile = user && (await getProfile(user.id));
  if (!user || !profile) return new Response("Entra para descargar tus partidas", { status: 401 });
  return new Response(profilePgn(user.id, parseFilter({}), true), {
    headers: { "content-type": "application/x-chess-pgn; charset=utf-8", "content-disposition": `attachment; filename="chess_${profile.handle}.pgn"`, "cache-control": "private, no-store" },
  });
}
