// Lo que muestra un perfil (Fase 7.3): partidas con filtros y el tablero final de cada una, la curva de rating por ritmo
// y de puzzles, el récord por ritmo, la partida en curso y quién sigue a quién (amigos = se siguen los dos).
import { createGame } from "@chess-fw/core";
import { categoryOf, type Category } from "@chess/contracts";
import { db, follow, game, puzzleAttempt, rating, userProfile } from "@chess/db";
import { and, asc, count, desc, eq, isNotNull, ne, or, sql, type SQL } from "drizzle-orm";
import { card, peopleByIds, type PersonCard } from "./people";
import { PAGE_SIZE, type GameFilter, type RatingPoint, type Track } from "./tracks";

const mine = (u: string) => or(eq(game.whiteId, u), eq(game.blackId, u));
const finished = (u: string) => and(mine(u), eq(game.status, "ended"), ne(game.termination, "abort"));
// El mismo corte que categoryOf de @chess/contracts (base + 40 × incremento), para filtrar y agrupar en la base
const categorySql = sql<Category>`case when ${game.base} + 40 * ${game.increment} < 180 then 'bullet' when ${game.base} + 40 * ${game.increment} < 480 then 'blitz' when ${game.base} + 40 * ${game.increment} < 1500 then 'rapid' else 'classical' end`;
const won = (u: string) => sql`((${game.whiteId} = ${u} and ${game.result} = '1-0') or (${game.blackId} = ${u} and ${game.result} = '0-1'))`;
const lost = (u: string) => sql`((${game.whiteId} = ${u} and ${game.result} = '0-1') or (${game.blackId} = ${u} and ${game.result} = '1-0'))`;

/** Las partidas terminadas de u (sin las anuladas) que cumplen el filtro: el historial y la exportación a PGN */
export function where(u: string, f: GameFilter) {
  const parts: (SQL | undefined)[] = [finished(u)];
  if (f.show === "rated") parts.push(eq(game.rated, true));
  if (f.show === "win") parts.push(won(u));
  if (f.show === "loss") parts.push(lost(u));
  if (f.show === "draw") parts.push(eq(game.result, "1/2-1/2"));
  if (f.category) parts.push(sql`${categorySql} = ${f.category}`);
  if (f.q) {
    const like = `%${f.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    parts.push(sql`exists (select 1 from ${userProfile} where ${userProfile.userId} = case when ${game.whiteId} = ${u} then ${game.blackId} else ${game.whiteId} end and ${userProfile.handle} ilike ${like})`);
  }
  return and(...parts);
}

// shortcut: la posición final se calcula al vuelo y se guarda en la memoria del proceso (una partida terminada no cambia);
// si el historial crece mucho, guardarla en la partida al terminar (realtime)
const fens = new Map<string, string>();
function finalFen(id: string, moves: string) {
  let fen = fens.get(id);
  if (!fen) {
    const g = createGame();
    for (const uci of moves.split(" ").filter(Boolean)) g.move(uci);
    fen = g.getSnapshot().live.fen;
    g.dispose();
    if (fens.size > 5000) fens.clear();
    fens.set(id, fen);
  }
  return fen;
}

export type Seat = { person: PersonCard | null; rating: number | null };
export type GameRow = {
  id: string;
  category: Category;
  base: number;
  increment: number;
  rated: boolean;
  white: Seat;
  black: Seat;
  /** Con qué color jugó la persona del perfil */
  color: "white" | "black";
  outcome: "win" | "loss" | "draw";
  termination: string | null;
  /** Lo que ganó o perdió de rating en esta partida */
  change: number | null;
  moves: number;
  fen: string;
  endedAt: Date | null;
};

/** Cuántas partidas terminadas tiene u (lo que baja /me/export/games.pgn) */
export async function countGames(u: string) {
  const [row] = await db.select({ n: count() }).from(game).where(finished(u));
  return Number(row?.n ?? 0);
}

/** Una página del historial, lo más reciente primero, y cuántas partidas cumplen el filtro */
export async function getHistory(u: string, f: GameFilter, page: number, size = PAGE_SIZE) {
  const [rows, [total]] = await Promise.all([
    db.select().from(game).where(where(u, f)).orderBy(desc(game.endedAt)).limit(size + 1).offset(page * size),
    db.select({ n: count() }).from(game).where(where(u, f)),
  ]);
  const people = await peopleByIds([...new Set(rows.flatMap((g) => [g.whiteId, g.blackId]).filter((x): x is string => !!x))]);
  const seat = (id: string | null, r: number | null): Seat => {
    const p = id ? people.get(id) : undefined;
    return { person: p ? card(p) : null, rating: r };
  };
  const games: GameRow[] = rows.slice(0, size).map((g) => {
    const color = g.whiteId === u ? ("white" as const) : ("black" as const);
    const outcome = g.result === "1/2-1/2" ? ("draw" as const) : (g.result === "1-0") === (color === "white") ? ("win" as const) : ("loss" as const);
    const before = color === "white" ? g.whiteRating : g.blackRating, after = color === "white" ? g.whiteRatingAfter : g.blackRatingAfter;
    return {
      id: g.id,
      category: categoryOf(g),
      base: g.base,
      increment: g.increment,
      rated: g.rated,
      white: seat(g.whiteId, g.whiteRating),
      black: seat(g.blackId, g.blackRating),
      color,
      outcome,
      termination: g.termination,
      change: g.rated && before !== null && after !== null ? after - before : null,
      moves: Math.ceil((g.moves ? g.moves.split(" ").length : 0) / 2),
      fen: finalFen(g.id, g.moves),
      endedAt: g.endedAt,
    };
  });
  return { games, more: rows.length > size, total: Number(total?.n ?? 0) };
}

export type GameRecord = { total: number; wins: number; draws: number; losses: number };

/** Partidas terminadas, ganadas, tablas y perdidas por ritmo, y el total */
export async function getRecords(u: string) {
  const rows = await db
    .select({ category: categorySql, total: count(), wins: sql<number>`count(*) filter (where ${won(u)})`, draws: sql<number>`count(*) filter (where ${game.result} = '1/2-1/2')` })
    .from(game)
    .where(finished(u))
    .groupBy(categorySql);
  const by: Partial<Record<Category, GameRecord>> = {};
  for (const r of rows) {
    const total = Number(r.total), wins = Number(r.wins), draws = Number(r.draws);
    by[r.category] = { total, wins, draws, losses: total - wins - draws };
  }
  return { by, total: rows.reduce((s, r) => s + Number(r.total), 0) };
}

/** La curva de rating de cada ritmo (partidas con rating) y de puzzles, de la más vieja a la más nueva */
export async function getRatingHistory(u: string): Promise<Record<Track, RatingPoint[]>> {
  const [games, puzzles] = await Promise.all([
    db
      .select({ base: game.base, increment: game.increment, whiteId: game.whiteId, wb: game.whiteRating, wa: game.whiteRatingAfter, bb: game.blackRating, ba: game.blackRatingAfter, endedAt: game.endedAt })
      .from(game)
      .where(and(finished(u), eq(game.rated, true), isNotNull(game.endedAt)))
      .orderBy(asc(game.endedAt)),
    db.select({ rating: puzzleAttempt.ratingAfter, at: puzzleAttempt.createdAt }).from(puzzleAttempt).where(and(eq(puzzleAttempt.userId, u), isNotNull(puzzleAttempt.ratingAfter))).orderBy(asc(puzzleAttempt.createdAt)),
  ]);
  const out: Record<Track, RatingPoint[]> = { bullet: [], blitz: [], rapid: [], classical: [], puzzles: [] };
  for (const g of games) {
    const white = g.whiteId === u, before = white ? g.wb : g.bb, after = white ? g.wa : g.ba;
    if (after === null) continue;
    const line = out[categoryOf(g)], t = g.endedAt!.getTime();
    // El punto de partida: el rating con que jugó la primera
    if (!line.length && before !== null) line.push({ t: t - 1, rating: before });
    line.push({ t, rating: after });
  }
  for (const p of puzzles) out.puzzles.push({ t: p.at.getTime(), rating: p.rating! });
  return out;
}

/** El rating de hoy por ritmo (sin fila = aún no juega ese ritmo) y el de puzzles */
export async function getCurrentRatings(u: string) {
  const [rows, [p]] = await Promise.all([
    db.select().from(rating).where(eq(rating.userId, u)),
    db.select({ rating: userProfile.puzzleRating }).from(userProfile).where(eq(userProfile.userId, u)),
  ]);
  return { rows, puzzles: p?.rating ?? null };
}

/** La partida que está jugando ahora, si hay una (para «Jugando ahora · Ver») */
export async function getPlaying(u: string) {
  const [g] = await db.select({ id: game.id }).from(game).where(and(mine(u), eq(game.status, "playing"))).orderBy(desc(game.createdAt)).limit(1);
  return g?.id ?? null;
}

/** Seguidores, seguidos y amigos (se siguen los dos), con su tarjeta */
export async function getFollowGraph(u: string) {
  // shortcut: trae las listas completas; cuando alguien tenga miles de seguidores, paginar
  const [followers, following] = await Promise.all([
    db.select({ id: follow.userId }).from(follow).where(eq(follow.targetId, u)).orderBy(desc(follow.createdAt)),
    db.select({ id: follow.targetId }).from(follow).where(eq(follow.userId, u)).orderBy(desc(follow.createdAt)),
  ]);
  const followed = new Set(following.map((f) => f.id));
  const people = await peopleByIds([...new Set([...followers, ...following].map((f) => f.id))]);
  const cards = (ids: { id: string }[]) => ids.flatMap(({ id }) => {
    const p = people.get(id);
    return p ? [card(p)] : [];
  });
  return { followers: cards(followers), following: cards(following), friends: cards(followers.filter((f) => followed.has(f.id))) };
}

/** Si `target` sigue a `viewer` (la etiqueta «Te sigue») */
export async function followsYou(target: string, viewer: string) {
  const [r] = await db.select({ n: count() }).from(follow).where(and(eq(follow.userId, target), eq(follow.targetId, viewer)));
  return Number(r?.n ?? 0) > 0;
}
