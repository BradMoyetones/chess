"use client";
// Jugar contra un bot, en una sola vista (como chess.com): antes de empezar, el panel elige bot y color con el tablero a
// la vista; durante la partida, jugadas, navegación y acciones; al terminar, resultado, revancha y análisis.
import { createGame, positionOf, START_FEN, type Color } from "@chess-fw/core";
import { useGame, useStore } from "@chess-fw/react";
import { Bot as BotIcon, Flag, RotateCcw, Swords, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChessBoard } from "@/features/board/chess-board";
import { MoveList } from "@/features/board/move-list";
import { NavControls } from "@/features/board/nav-controls";
import { InitialAvatar, PlayerBar } from "@/features/board/player-bar";
import { endText } from "@/features/board/status";
import { useEngine } from "@/features/engine/use-engine";
import type { Preferences } from "@/features/preferences/preferences";
import { Choice } from "@/features/settings/ui";
import { GameLayout } from "@/features/shell/game-layout";
import { btn, Panel } from "@/features/shell/panel";
import { BotAvatar } from "./bot-avatar";
import { BOTS, botOf, type Bot } from "./bots";

const SIDES = { white: "Blancas", random: "Al azar", black: "Negras" } as const;
type Side = keyof typeof SIDES;
const START = positionOf(START_FEN);

export function PlayView({ prefs, me }: { prefs: Preferences; me: string }) {
  const [botId, setBotId] = useState(BOTS[0]!.id);
  const [side, setSide] = useState<Side>("white");
  const [round, setRound] = useState<{ n: number; color: Color } | null>(null);
  const bot = botOf(botId)!;
  const start = (s: Side = side) => setRound((r) => ({ n: (r?.n ?? 0) + 1, color: s === "random" ? (Math.random() < 0.5 ? "white" : "black") : s }));

  if (round) return <Round key={round.n} bot={bot} color={round.color} prefs={prefs} me={me} onRematch={() => start(round.color)} onSetup={() => setRound(null)} />;

  const orientation: Color = side === "black" ? "black" : "white";
  return (
    <GameLayout
      outside={prefs.coordinates === "outside"}
      top={<PlayerBar name={bot.name} rating={bot.rating} avatar={<BotAvatar name={bot.name} />} color={orientation === "white" ? "black" : "white"} pieceSet={prefs.pieceSet} />}
      board={<ChessBoard prefs={prefs} pieces={START.pieces} orientation={orientation} />}
      bottom={<PlayerBar name={me} avatar={<InitialAvatar name={me} />} color={orientation} pieceSet={prefs.pieceSet} />}
      panel={
        <Panel icon={BotIcon} title="Jugar contra bots" footer={<button type="button" className={btn.big} onClick={() => start()}>Jugar</button>}>
          <div className="flex gap-4 border-b border-(--border) p-4">
            <BotAvatar name={bot.name} size={64} />
            <div className="min-w-0">
              <p className="text-lg font-extrabold tracking-[-0.02em]">
                {bot.name} <span className="font-medium text-muted-foreground">{bot.rating}</span>
              </p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{bot.description}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 p-4" role="radiogroup" aria-label="Oponente">
            {BOTS.map((b) => (
              <button key={b.id} type="button" role="radio" aria-checked={b.id === botId} onClick={() => setBotId(b.id)}
                className="flex items-center gap-3 rounded-xl p-2.5 text-start ring-1 ring-(--border) transition hover:bg-foreground/5 aria-checked:bg-foreground/[0.06] aria-checked:ring-2 aria-checked:ring-primary">
                <BotAvatar name={b.name} size={36} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{b.name}</span>
                  <span className="block text-xs text-muted-foreground">{b.rating}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2 px-4 pb-4">
            <p className="text-sm font-medium">Juegas con</p>
            <Choice value={side} options={SIDES} label="Juegas con" onChange={setSide} />
          </div>
        </Panel>
      }
    />
  );
}

function Round({ bot, color, prefs, me, onRematch, onSetup }: { bot: Bot; color: Color; prefs: Preferences; me: string; onRematch: () => void; onSetup: () => void }) {
  const router = useRouter();
  const engine = useEngine();
  const game = useGame(() => createGame({ premove: color }));
  const live = useStore(game, (s) => s.live);
  const viewed = useStore(game, (s) => s.viewed);
  const status = useStore(game, (s) => s.status);
  const tree = useStore(game, (s) => s.tree);
  const path = useStore(game, (s) => s.path);
  const livePath = useStore(game, (s) => s.livePath);

  useEffect(() => {
    void engine?.setOptions({ "Skill Level": bot.skill }).catch(() => {});
  }, [engine, bot.skill]);

  // El turno del bot: busca en la posición viva y juega tras su pausa, si la posición sigue siendo la misma
  useEffect(() => {
    if (!engine || status.kind !== "playing" || live.turn === color) return;
    const fen = live.fen;
    const started = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    engine
      .search({ fen, depth: bot.depth })
      .then(({ bestmove }) => {
        timer = setTimeout(() => {
          if (!cancelled && bestmove && game.getSnapshot().live.fen === fen) game.move(bestmove);
        }, Math.max(0, bot.thinkMs - (Date.now() - started)));
      })
      .catch(() => {}); // stop() o quit() al salir
    return () => {
      cancelled = true;
      clearTimeout(timer);
      engine.stop();
    };
  }, [engine, game, bot, color, live.fen, live.turn, status.kind]);

  const playing = status.kind === "playing";
  const ended = endText(status, color);
  const theirs: Color = color === "white" ? "black" : "white";

  return (
    <GameLayout
      outside={prefs.coordinates === "outside"}
      top={<PlayerBar name={bot.name} rating={bot.rating} avatar={<BotAvatar name={bot.name} />} color={theirs} material={viewed.material} pieceSet={prefs.pieceSet} detail={playing && live.turn === theirs ? "Pensando…" : undefined} />}
      board={<ChessBoard prefs={prefs} store={game} color={color} orientation={color} />}
      bottom={<PlayerBar name={me} avatar={<InitialAvatar name={me} />} color={color} material={viewed.material} pieceSet={prefs.pieceSet} active={playing && live.turn === color} />}
      panel={
        <Panel
          icon={Swords}
          title={`Contra ${bot.name}`}
          footer={
            <>
              <NavControls onNavigate={(to) => game.navigate(to)} />
              {playing ? (
                <div className="flex gap-2">
                  <button type="button" className={`${btn.ghost} flex-1`} disabled={live.turn !== color || live.ply < 2} onClick={() => game.takeback(2)}>
                    <Undo2 className="size-4" aria-hidden /> Deshacer
                  </button>
                  <button type="button" className={`${btn.ghost} flex-1`} onClick={() => game.resign(color)}>
                    <Flag className="size-4" aria-hidden /> Rendirse
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button type="button" className={`${btn.primary} flex-1`} onClick={onRematch}><RotateCcw className="size-4" aria-hidden /> Revancha</button>
                  <button type="button" className={`${btn.ghost} flex-1`} onClick={onSetup}>Otro bot</button>
                  <button type="button" className={`${btn.ghost} flex-1`} onClick={() => router.push(`/analysis?pgn=${encodeURIComponent(game.pgn())}`)}>Analizar</button>
                </div>
              )}
            </>
          }
        >
          {ended && (
            <div role="status" className="border-b border-(--border) p-4 text-center">
              <p className="text-xl font-extrabold tracking-[-0.02em]">{ended}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{status.kind === "ended" && status.result}</p>
            </div>
          )}
          <MoveList root={tree} livePath={livePath} path={path} onSelect={(p) => game.navigate(p)} />
        </Panel>
      }
    />
  );
}
