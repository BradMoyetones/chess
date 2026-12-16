import { profilePgn } from "@/features/live/game-pgn";
import { parseFilter } from "@/features/profile/tracks";
import { getProfileByHandle } from "@/features/social/queries";

// GET /u/<handle>/games.pgn → todas sus partidas terminadas con los filtros del historial (show, tc, q), por partes;
// ?clocks=0 las da sin [%clk]
export async function GET(req: Request, { params }: RouteContext<"/u/[handle]/games.pgn">) {
  const { handle } = await params;
  const profile = await getProfileByHandle(decodeURIComponent(handle));
  if (!profile) return new Response("No existe", { status: 404 });
  const sp = new URL(req.url).searchParams;
  const body = profilePgn(profile.userId, parseFilter(Object.fromEntries(sp)), sp.get("clocks") !== "0");
  return new Response(body, {
    headers: { "content-type": "application/x-chess-pgn; charset=utf-8", "content-disposition": `attachment; filename="chess_${profile.handle}.pgn"` },
  });
}
