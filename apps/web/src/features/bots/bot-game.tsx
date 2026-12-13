"use client";
// Partida contra un bot: Stockfish con el Skill Level y la profundidad del bot, y una pausa para que no responda al
// instante. Tus jugadas en su turno quedan como premove. «Nueva partida» monta otra (key) con el color elegido.
import { createGame, type Color } from "@chess-fw/core";
import { useGame, useStore } from "@chess-fw/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ChessBoard } from "@/features/board/chess-board";
import { MoveTree } from "@/features/board/move-tree";
import { endText } from "@/features/board/status";
import { useEngine } from "@/features/engine/use-engine";
import { Choice } from "@/features/settings/ui";
import type { Look } from "@/features/themes/catalog";
import { BotAvatar } from "./bot-avatar";
import { botOf, type Bot } from "./bots";

const SIDES = { white: "Blancas", black: "Negras" } as const;

export function BotGame({ botId, look }: { botId: string; look: Look }) {
  const bot = botOf(botId)!;
  const [side, setSide] = useState<Color>("white");
  const [round, setRound] = useState(0);
  return <Round key={round} bot={bot} side={side} look={look} onNew={(next) => { setSide(next); setRound((r) => r + 1); }} />;
}

const btn = "inline-flex h-10 items-center justify-center rounded-xl px-3.5 text-sm font-semibold transition disabled:pointer-events-none disabled:opacity-40";
const primary = `${btn} bg-primary text-primary-foreground hover:bg-primary/85`;
const ghost = `${btn} bg-(--card-muted) text-foreground hover:bg-foreground/10`;

function Round({ bot, side, look, onNew }: { bot: Bot; side: Color; look: Look; onNew: (side: Color) => void }) {
  const router = useRouter();
  const engine = useEngine();
  const game = useGame(() => createGame({ premove: side }));
  const live = useStore(game, (s) => s.live);
  const status = useStore(game, (s) => s.status);
  const tree = useStore(game, (s) => s.tree);
  const path = useStore(game, (s) => s.path);
  const [next, setNext] = useState<Color>(side);

  useEffect(() => {
    void engine?.setOptions({ "Skill Level": bot.skill }).catch(() => {});
  }, [engine, bot.skill]);

  // El turno del bot: busca en la posición viva y juega tras su pausa, si la posición sigue siendo la misma
  useEffect(() => {
    if (!engine || status.kind !== "playing" || live.turn === side) return;
    const fen = live.fen;
    const started = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    engine
      .search({ fen, depth: bot.depth })
      .then(({ bestmove }) => {
        timer = setTimeout(() => {
          if (cancelled || !bestmove || game.getSnapshot().live.fen !== fen) return;
          game.move(bestmove);
        }, Math.max(0, bot.thinkMs - (Date.now() - started)));
      })
      .catch(() => {}); // stop() o quit() al salir
    return () => {
      cancelled = true;
      clearTimeout(timer);
      engine.stop();
    };
  }, [engine, game, bot, side, live.fen, live.turn, status.kind]);

  const ended = endText(status, side);
  const playing = status.kind === "playing";
  const analyse = () => router.push(`/analysis?pgn=${encodeURIComponent(game.pgn())}`);

  return (
    <div className="gap-6 grid lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="mx-auto flex w-full max-w-[min(100%,calc(100dvh-290px))] min-w-[280px] flex-col gap-3">
        <Player name={bot.name} detail={playing && live.turn !== side ? "Pensando…" : String(bot.rating)} avatar={<BotAvatar name={bot.name} size={36} />} />
        <ChessBoard look={look} store={game} color={side} orientation={side} />
        <Player name="Tú" detail={side === "white" ? "Blancas" : "Negras"} />
      </div>

      <aside className="flex min-w-0 flex-col gap-4 rounded-[24px] bg-card p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/6 dark:ring-white/10">
        {ended ? (
          <div role="status">
            <p className="text-xl font-extrabold tracking-[-0.02em]">{ended}</p>
            <p className="mt-1 text-sm text-muted-foreground">{status.kind === "ended" && status.result}</p>
          </div>
        ) : (
          <p role="status" className="text-sm font-medium">{live.turn === side ? "Tu turno" : `Turno de ${bot.name}`}</p>
        )}

        <div className="max-h-72 min-h-24 overflow-y-auto">
          <MoveTree root={tree} path={path} onSelect={(p) => game.navigate(p)} />
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" className={ghost} disabled={!playing || live.turn !== side || live.ply < 2} onClick={() => game.takeback(2)}>
            Deshacer
          </button>
          <button type="button" className={ghost} disabled={!playing} onClick={() => game.resign(side)}>
            Rendirse
          </button>
          <button type="button" className={ghost} disabled={live.ply === 0} onClick={analyse}>
            Analizar
          </button>
        </div>

        <div className="mt-auto flex flex-col gap-3 border-t border-(--border) pt-4">
          <p className="text-sm font-medium">Nueva partida</p>
          <Choice value={next} options={SIDES} label="Juegas con" onChange={setNext} />
          <button type="button" className={primary} onClick={() => onNew(next)}>
            Empezar
          </button>
        </div>
      </aside>
    </div>
  );
}

function Player({ name, detail, avatar }: { name: string; detail: string; avatar?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      {avatar ?? <span aria-hidden className="grid size-9 place-items-center rounded-[10px] bg-primary text-sm font-extrabold text-primary-foreground">Tú</span>}
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{name}</p>
        <p className="text-xs text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}
