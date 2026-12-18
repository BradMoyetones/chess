// El PGN de las partidas guardadas: una (/game/[id]/pgn) o todas las de un perfil con sus filtros (/u/[handle]/games.pgn).
import { categoryOf } from "@chess/contracts";
import { db, game } from "@chess/db";
import { desc, eq } from "drizzle-orm";
import { site } from "@/config/site";
import openings from "@/features/openings/openings.json";
import { where } from "@/features/profile/history";
import { peopleByIds } from "@/features/profile/people";
import { CATEGORIES, type GameFilter } from "@/features/profile/tracks";
import { pgnOf, treeOf } from "./pgn";

type Row = typeof game.$inferSelect;

async function handlesOf(rows: readonly Row[]) {
  const people = await peopleByIds(rows.flatMap((g) => [g.whiteId, g.blackId]).filter((x): x is string => !!x));
  return (id: string | null) => (id && people.get(id)?.handle) || "?";
}

function rowPgn(g: Row, name: (id: string | null) => string, clocks: boolean) {
  const rated = g.whiteRating !== null && g.blackRating !== null;
  return pgnOf(
    treeOf(g.moves ? g.moves.split(" ") : [], g.clocks),
    {
      event: `${CATEGORIES[categoryOf(g)]} ${g.rated ? "con rating" : "sin rating"}`,
      site: new URL(`/game/${g.id}`, site.url).href,
      startedAt: g.createdAt,
      white: name(g.whiteId),
      black: name(g.blackId),
      result: g.result,
      elo: rated ? { white: g.whiteRating!, black: g.blackRating! } : null,
      diff: rated && g.whiteRatingAfter !== null && g.blackRatingAfter !== null ? { white: g.whiteRatingAfter - g.whiteRating!, black: g.blackRatingAfter - g.blackRating! } : null,
      timeControl: { base: g.base, increment: g.increment },
      termination: g.termination,
      gameId: g.id,
    },
    openings,
    { clocks },
  );
}

/** Una partida terminada; en juego o inexistente, null (no se adelanta nada de una partida viva) */
export async function gamePgn(id: string, clocks: boolean): Promise<string | null> {
  if (!/^[A-Za-z0-9]{8}$/.test(id)) return null;
  const [g] = await db.select().from(game).where(eq(game.id, id));
  if (!g || g.status !== "ended") return null;
  return rowPgn(g, await handlesOf([g]), clocks);
}

const BATCH = 100;

/** Todas las partidas del historial con estos filtros, lo más reciente primero, en tandas de BATCH sin cargarlas todas */
export function profilePgn(userId: string, filter: GameFilter, clocks: boolean): ReadableStream<Uint8Array> {
  const text = new TextEncoder();
  let page = 0;
  return new ReadableStream({
    async pull(controller) {
      const rows = await db.select().from(game).where(where(userId, filter)).orderBy(desc(game.endedAt), desc(game.id)).limit(BATCH).offset(page++ * BATCH);
      const name = await handlesOf(rows);
      for (const g of rows) controller.enqueue(text.encode(rowPgn(g, name, clocks) + "\n"));
      if (rows.length < BATCH) controller.close();
    },
  });
}
