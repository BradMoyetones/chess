// El PGN de una partida, con las cabeceras de Lichess y [%clk] por jugada. Sirve en el servidor (partidas guardadas, con
// treeOf) y en el navegador (contra bots, con el árbol del store, que ya trae los relojes).
import { createAnalysis, lineTo, mainlinePath, writePgn, type TreeNode } from "@chess-fw/core";
import { openingOf, type OpeningTable } from "../openings/opening.ts";

export type PgnInfo = {
  readonly event: string;
  readonly site: string;
  readonly startedAt: Date;
  readonly white: string;
  readonly black: string;
  readonly result: string;
  /** Rating con el que se jugó y cuánto cambió, si contó */
  readonly elo?: { readonly white: number; readonly black: number } | null;
  readonly diff?: { readonly white: number; readonly black: number } | null;
  readonly timeControl?: { readonly base: number; readonly increment: number } | null;
  /** La del sitio (checkmate, timeout, resign…) */
  readonly termination?: string | null;
  readonly gameId?: string;
};

/** El árbol de una partida guardada; los relojes solo si hay uno por jugada (las anteriores a la migración 0010 no) */
export function treeOf(moves: readonly string[], clocks: readonly number[] | null): TreeNode {
  const analysis = createAnalysis();
  for (const uci of moves) if (!analysis.move(uci).ok) break;
  const tree = analysis.getSnapshot().tree;
  analysis.dispose();
  return clocks?.length === moves.length ? withClocks(tree, (ply) => clocks[ply - 1]) : tree;
}

function withClocks(node: TreeNode, clockAt: (ply: number) => number | undefined): TreeNode {
  const { clock: _, ...rest } = node;
  const clock = node.san ? clockAt(node.ply) : undefined;
  return { ...rest, ...(clock !== undefined ? { clock } : {}), children: node.children.map((c) => withClocks(c, clockAt)) };
}

/** El mismo árbol sin [%clk] (el interruptor «Relojes de cada jugada») */
export const withoutClocks = (tree: TreeNode): TreeNode => withClocks(tree, () => undefined);

const pad = (n: number) => String(n).padStart(2, "0");
const signed = (n: number) => (n >= 0 ? `+${n}` : String(n));

export function pgnOf(tree: TreeNode, info: PgnInfo, openings: OpeningTable, { clocks = true } = {}): string {
  const d = info.startedAt;
  const date = `${d.getUTCFullYear()}.${pad(d.getUTCMonth() + 1)}.${pad(d.getUTCDate())}`;
  const opening = openingOf(openings, lineTo(tree, mainlinePath(tree)).map((n) => n.fen));
  const t = info.termination;
  const headers: Record<string, string> = {
    Event: info.event,
    Site: info.site,
    Date: date,
    White: info.white,
    Black: info.black,
    Result: info.result,
    ...(info.gameId ? { GameId: info.gameId } : {}),
    UTCDate: date,
    UTCTime: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`,
    ...(info.elo ? { WhiteElo: String(info.elo.white), BlackElo: String(info.elo.black) } : {}),
    ...(info.diff ? { WhiteRatingDiff: signed(info.diff.white), BlackRatingDiff: signed(info.diff.black) } : {}),
    Variant: "Standard",
    TimeControl: info.timeControl ? `${info.timeControl.base}+${info.timeControl.increment}` : "-",
    ECO: opening?.eco ?? "?",
    ...(opening ? { Opening: opening.name } : {}),
    // Los valores que usan Lichess y los lectores de PGN
    ...(t ? { Termination: t === "timeout" ? "Time forfeit" : t === "abandon" || t === "abort" ? "Abandoned" : "Normal" } : {}),
  };
  return writePgn(clocks ? tree : withoutClocks(tree), headers);
}
