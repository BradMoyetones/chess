import { gamePgn } from "@/features/live/game-pgn";

// GET /game/<id>/pgn → el PGN de una partida terminada, para descargar; ?clocks=0 lo da sin [%clk]
export async function GET(req: Request, { params }: RouteContext<"/game/[id]/pgn">) {
  const { id } = await params;
  const pgn = await gamePgn(id, new URL(req.url).searchParams.get("clocks") !== "0");
  if (!pgn) return new Response("No existe o aún se juega", { status: 404 });
  return new Response(pgn, {
    headers: { "content-type": "application/x-chess-pgn; charset=utf-8", "content-disposition": `attachment; filename="chess_${id}.pgn"` },
  });
}
