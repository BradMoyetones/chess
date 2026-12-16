// Una partida en una línea, para compartirla (Fase 7.10): el título «Bradfield vs camila_r · 1-0», la frase «Ganan
// blancas por abandono · Blitz 5+0 · 15 dic 2026» y la posición final con la última jugada. Solo servidor.
import { createGame, type Termination } from "@chess-fw/core";
import { categoryOf } from "@chess/contracts";
import { db, game } from "@chess/db";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { WHY } from "@/features/board/status";
import { peopleByIds } from "@/features/profile/people";
import { CATEGORIES } from "@/features/profile/tracks";

const day = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const HEAD: Record<string, string> = { "1-0": "Ganan blancas", "0-1": "Ganan negras", "1/2-1/2": "Tablas" };
const SCORE: Record<string, readonly [string, string]> = { "1-0": ["1", "0"], "0-1": ["0", "1"], "1/2-1/2": ["½", "½"] };

export const getGameCard = cache(async (id: string) => {
  if (!/^[A-Za-z0-9]{8}$/.test(id)) return null;
  const [g] = await db.select().from(game).where(eq(game.id, id));
  if (!g) return null;
  const people = await peopleByIds([g.whiteId, g.blackId].filter((x): x is string => !!x));
  // Asiento vacío: el reto que nadie aceptó, o la cuenta que se eliminó (7.9)
  const seat = (userId: string | null) => {
    const p = userId ? people.get(userId) : undefined;
    return p ? { id: p.id, handle: p.handle, image: p.image } : { id: "", handle: g.status === "open" ? "Por decidir" : "Cuenta eliminada", image: null };
  };
  const white = seat(g.whiteId), black = seat(g.blackId);
  const moves = g.moves ? g.moves.split(" ") : [];
  const board = createGame();
  for (const uci of moves) board.move(uci);
  const fen = board.getSnapshot().live.fen;
  board.dispose();
  const last = moves.at(-1);

  const ended = g.status === "ended";
  const result = ended && g.termination === "abort" ? "Partida anulada" : ended ? [HEAD[g.result], WHY[g.termination as Termination]].filter(Boolean).join(" ") : g.status === "playing" ? "En juego" : "Reto abierto";
  const tc = `${CATEGORIES[categoryOf(g)]} ${g.base / 60}+${g.increment}`;
  const when = g.endedAt ?? g.createdAt;
  const score = ended ? SCORE[g.result] : undefined;
  return {
    id: g.id,
    title: `${white.handle} vs ${black.handle}${ended && score ? ` · ${g.result === "1/2-1/2" ? "½-½" : g.result}` : ""}`,
    line: [result, tc, day.format(when)].join(" · "),
    fen,
    last: last ? [last.slice(0, 2), last.slice(2, 4)] : [],
    players: [
      { person: white, rating: g.whiteRating, score: score?.[0] ?? "" },
      { person: black, rating: g.blackRating, score: score?.[1] ?? "" },
    ],
  };
});
