"use client";
// Una partida en vivo (/game/[id]) con el reparto de chess.com: relojes en las barras de jugador, jugadas en el panel,
// ofertas de tablas y revancha, y al final el resultado con el cambio de rating. Quien no juega la ve como espectador.
import type { Color, Game } from "@chess-fw/core";
import { FIRST_MOVE_SECONDS } from "@chess/contracts";
import { Clock, useStore } from "@chess-fw/react";
import { Flag, Handshake, RotateCcw, Swords, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChessBoard } from "@/features/board/chess-board";
import { endBadges } from "@/features/board/end-badges";
import { MoveList } from "@/features/board/move-list";
import { NavControls } from "@/features/board/nav-controls";
import { PlayerBar } from "@/features/board/player-bar";
import type { PersonCard } from "@/features/profile/people";
import { UserAvatar } from "@/features/profile/user-avatar";
import { endText } from "@/features/board/status";
import { usePreferences } from "@/features/preferences/provider";
import { GameLayout } from "@/features/shell/game-layout";
import { btn, Panel } from "@/features/shell/panel";
import { playSound } from "@/features/sound/sounds";
import { useLiveGame, type LiveEvent, type LiveInfo } from "./use-live-game";

const CLOCK = "flex h-10 min-w-[118px] items-center justify-end rounded-lg bg-foreground/8 px-3 text-[22px] font-semibold tabular-nums text-foreground/60 data-[running]:bg-foreground data-[running]:text-background";
const other = (c: Color): Color => (c === "white" ? "black" : "white");
const tcLabel = ({ base, increment }: { base: number; increment: number }) => (increment ? `${base / 60} | ${increment}` : `${base / 60} min`);

/** `people`: foto y bandera de cada jugador por id (las trae la página; `realtime` solo manda nombre y rating) */
export function LiveGame({ id, people }: { id: string; people: Readonly<Record<string, PersonCard>> }) {
  const { prefs } = usePreferences();
  const router = useRouter();
  const sound = prefs.sound ? prefs.soundSet : null;
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const gameRef = useRef<Game | null>(null);
  const { game, info, error, send } = useLiveGame(id, (e: LiveEvent) => {
    const s = soundRef.current;
    if (!s) return;
    if (e.kind === "offer") playSound(s, "notify");
    // El fin por mate o ahogado ya lo suena el tablero con la jugada
    if (e.kind === "end" && !gameRef.current?.getSnapshot().live.end) playSound(s, "game-end");
  }, prefs.premoves);
  gameRef.current = game;

  useEffect(() => {
    if (info?.next) router.push(`/game/${info.next}`);
  }, [info?.next, router]);

  if (!game || !info) {
    return (
      <main className="grid flex-1 place-items-center p-8 text-center text-muted-foreground">
        {error ?? "Conectando con la partida…"}
        {error && <Link href={`/login?next=/game/${id}`} className={`${btn.primary} mt-4`}>Entrar</Link>}
      </main>
    );
  }
  return <Board key={game.getSnapshot().tree.fen + info.id} game={game} info={info} send={send} sound={sound} people={people} />;
}

function Board({ game, info, send, sound, people }: { game: Game; info: LiveInfo; send: ReturnType<typeof useLiveGame>["send"]; sound: string | null; people: Readonly<Record<string, PersonCard>> }) {
  const { prefs } = usePreferences();
  const live = useStore(game, (s) => s.live);
  const viewed = useStore(game, (s) => s.viewed);
  const status = useStore(game, (s) => s.status);
  const tree = useStore(game, (s) => s.tree);
  const path = useStore(game, (s) => s.path);
  const livePath = useStore(game, (s) => s.livePath);
  const clock = useStore(game, (s) => s.clock);
  const [resigning, setResigning] = useState(false);
  const you = info.you;
  const playing = info.status === "playing";
  const plies = lineLength(livePath);
  const orientation: Color = prefs.whiteOnBottom || !you ? "white" : you;

  // Sonidos: inicio al entrar a una partida sin jugadas; aviso de poco tiempo una vez, al bajar de 10 s
  const started = useRef(false);
  useEffect(() => {
    if (!started.current && playing && plies === 0 && sound) playSound(sound, "game-start");
    started.current = true;
  }, [playing, plies, sound]);
  const warned = useRef(false);
  useEffect(() => {
    if (!you || !clock || !playing || warned.current) return;
    const left = (you === "white" ? clock.white : clock.black) - (clock.running === you ? Date.now() - clock.since : 0);
    const timer = setTimeout(() => {
      warned.current = true;
      if (sound) playSound(sound, "low-time");
    }, Math.max(0, left - 10_000));
    return () => clearTimeout(timer);
  }, [you, clock, playing, sound]);

  // Cuenta atrás de la primera jugada (el reloj no corre hasta que juegan los dos), como chess.com y lichess
  const [firstLeft, setFirstLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!playing || plies >= 2) return setFirstLeft(null);
    const since = Date.now();
    const tick = () => setFirstLeft(Math.max(0, FIRST_MOVE_SECONDS - Math.floor((Date.now() - since) / 1000)));
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [playing, plies]);

  const bar = (color: Color) => {
    const p = info[color];
    const change = info.ratings?.[color];
    const rating = change ? `${change.after} ${change.after >= change.before ? "+" : ""}${change.after - change.before}` : p.provisional ? `${p.rating}?` : p.rating ?? undefined;
    return (
      <PlayerBar
        name={p.name}
        country={people[p.id]?.country}
        {...(rating !== undefined ? { rating } : {})}
        avatar={<UserAvatar person={people[p.id] ?? { handle: p.name, image: null }} />}
        color={color}
        material={viewed.material}
        pieceSet={prefs.pieceSet}
        {...(!info.online[color] && playing ? { detail: "Desconectado" } : {})}
        clock={<Clock store={game} color={color} className={CLOCK} />}
      />
    );
  };

  const ended = status.kind === "ended" ? endText(status, you ?? "white") : null;
  const theirOffer = info.drawOffer && info.drawOffer !== you;
  const theirRematch = info.rematchOffer && info.rematchOffer !== you;

  return (
    <GameLayout
      outside={prefs.coordinates === "outside"}
      top={bar(other(orientation))}
      board={
        you ? (
          <ChessBoard store={game} color={you} orientation={orientation} clock={info.timeControl} badges={status.kind === "ended" && path === livePath ? endBadges(status, live.pieces) : []} />
        ) : (
          // Quien mira: la posición sin enlazar el tablero al juego, así no hay nada que mover
          <ChessBoard pieces={viewed.pieces} lastMove={viewed.lastMove} check={viewed.check} orientation={orientation} clock={info.timeControl} badges={status.kind === "ended" && path === livePath ? endBadges(status, live.pieces) : []} />
        )
      }
      bottom={bar(orientation)}
      panel={
        <Panel
          icon={Swords}
          title={`${tcLabel(info.timeControl)} · ${info.rated ? "Con rating" : "Amistosa"}`}
          footer={
            <>
              <NavControls onNavigate={(to) => game.navigate(to)} />
              {!you ? null : playing && resigning ? (
                <div role="group" aria-label="¿Rendirte?" className="flex items-center gap-2">
                  <p className="flex-1 text-sm font-medium">¿Rendirte?</p>
                  <button type="button" className={btn.ghost} onClick={() => setResigning(false)}>Cancelar</button>
                  <button type="button" className={btn.primary} onClick={() => send({ type: "resign" })}><Flag className="size-4" aria-hidden /> Sí, rendirme</button>
                </div>
              ) : playing ? (
                <div className="flex gap-2">
                  {plies < 2 ? (
                    <button type="button" className={`${btn.ghost} flex-1`} onClick={() => send({ type: "abort" })}><X className="size-4" aria-hidden /> Abortar</button>
                  ) : (
                    <button type="button" className={`${btn.ghost} flex-1`} disabled={info.drawOffer === you} onClick={() => send({ type: "draw", action: "offer" })}>
                      <Handshake className="size-4" aria-hidden /> {info.drawOffer === you ? "Tablas ofrecidas" : "Tablas"}
                    </button>
                  )}
                  <button type="button" className={`${btn.ghost} flex-1`} onClick={() => (prefs.confirmResign ? setResigning(true) : send({ type: "resign" }))}>
                    <Flag className="size-4" aria-hidden /> Rendirse
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button type="button" className={`${btn.primary} flex-1`} disabled={info.rematchOffer === you} onClick={() => send({ type: "rematch", action: theirRematch ? "accept" : "offer" })}>
                    <RotateCcw className="size-4" aria-hidden /> {theirRematch ? "Aceptar revancha" : info.rematchOffer === you ? "Revancha ofrecida" : "Revancha"}
                  </button>
                  <Link href="/play" className={`${btn.ghost} flex-1`}>Nueva partida</Link>
                  <Link href={`/analysis?pgn=${encodeURIComponent(game.pgn())}`} className={`${btn.ghost} flex-1`}>Analizar</Link>
                </div>
              )}
            </>
          }
        >
          {firstLeft !== null && (
            <p role="status" className="border-b border-(--border) bg-primary/8 px-4 py-2.5 text-sm font-medium">
              {live.turn === you ? `Haz tu primera jugada: quedan ${firstLeft} s` : `${info[live.turn].name} tiene ${firstLeft} s para su primera jugada`}
              <span className="block text-xs font-normal text-muted-foreground">El reloj empieza cuando juegan los dos; si no, la partida se anula.</span>
            </p>
          )}
          {!info.connected && <p role="status" className="border-b border-(--border) bg-foreground/5 px-4 py-2 text-sm text-muted-foreground">Reconectando…</p>}
          {ended && (
            <div role="status" className="border-b border-(--border) p-4 text-center">
              <p className="text-xl font-extrabold tracking-[-0.02em]">{you ? ended : `${status.kind === "ended" && status.result}`}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{status.kind === "ended" && status.result}</p>
            </div>
          )}
          {playing && theirOffer && (
            <div role="alert" className="flex items-center gap-2 border-b border-(--border) p-3">
              <p className="flex-1 text-sm font-medium">{info[other(you ?? "white")].name} ofrece tablas</p>
              <button type="button" className={btn.ghost} onClick={() => send({ type: "draw", action: "decline" })}>Rechazar</button>
              <button type="button" className={btn.primary} onClick={() => send({ type: "draw", action: "accept" })}>Aceptar</button>
            </div>
          )}
          {!playing && theirRematch && <p role="alert" className="border-b border-(--border) p-3 text-sm font-medium">{info[other(you ?? "white")].name} quiere la revancha</p>}
          {info.error && <p role="alert" className="border-b border-(--border) p-3 text-sm text-destructive">{info.error}</p>}
          <MoveList root={tree} livePath={livePath} path={path} onSelect={(p) => game.navigate(p)} />
        </Panel>
      }
    />
  );
}

const lineLength = (path: string) => path.length / 2;
