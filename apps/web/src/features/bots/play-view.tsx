"use client";
// Jugar contra un bot, en una sola vista (como chess.com): antes de empezar, el panel elige bot y color con el tablero a
// la vista; durante la partida, jugadas, navegación y acciones; al terminar, resultado, revancha y análisis.
import { createGame, positionOf, START_FEN, type Color } from "@chess-fw/core";
import { useGame, useStore } from "@chess-fw/react";
import { categoryOf, TIME_CONTROLS } from "@chess/contracts";
import { Bot as BotIcon, Flag, Microscope, RotateCcw, Search, Share2, Swords, Undo2, Users, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { site } from "@/config/site";
import { ChessBoard } from "@/features/board/chess-board";
import { endBadges } from "@/features/board/end-badges";
import { MoveList } from "@/features/board/move-list";
import { NavControls } from "@/features/board/nav-controls";
import { InitialAvatar, PlayerBar } from "@/features/board/player-bar";
import { endText } from "@/features/board/status";
import { useEngine } from "@/features/engine/use-engine";
import { usePreferences } from "@/features/preferences/provider";
import { playSound } from "@/features/sound/sounds";
import { createChallenge } from "@/features/live/actions";
import { CATEGORY, TimeControlPicker } from "@/features/live/time-control-picker";
import { usePool } from "@/features/live/use-pool";
import { OngoingList } from "@/features/live/ongoing-list";
import { pgnOf } from "@/features/live/pgn";
import { loadOpenings } from "@/features/openings/opening";
import { useShare, type ShareSource } from "@/features/share/share-dialog";
import type { Ongoing } from "@/features/live/ongoing";
import { FriendList } from "@/features/social/friend-list";
import type { FriendInfo } from "@/features/social/friends";
import { Choice, Note, Switch } from "@/features/settings/ui";
import { BarIcon, BarNav, BarNotice, BarRow, BarSeparator, inBar, usePhoneLayout } from "@/features/shell/game-bar";
import { GameLayout } from "@/features/shell/game-layout";
import { btn, Panel } from "@/features/shell/panel";
import { BotAvatar } from "./bot-avatar";
import { BOTS, botOf, type Bot } from "./bots";
import { authClient } from "@/features/auth/auth-client";

const SIDES = { white: "Blancas", random: "Al azar", black: "Negras" } as const;
const MODES = { quick: "Partida rápida", bots: "Bots", friend: "Con un amigo" } as const;
type Side = keyof typeof SIDES;
const START = positionOf(START_FEN);

type Pane = "new" | "friends" | "ongoing";
const PANES = [["new", "Nueva partida"], ["friends", "Amigos"], ["ongoing", "En curso"]] as const;

/** `initialMode`: el de ?mode= en la URL, si es uno de MODES. `friends` y `ongoing`: para las pestañas Amigos y En curso
 *  (null sin sesión). `guest`: la sesión es de un invitado (7.11): juega en línea, solo sin rating. `needsHandle`: una
 *  cuenta que aún no eligió nombre */
export function PlayView({ me, signedIn, guest = false, needsHandle = false, initialMode, friends, ongoing }: { me: string; signedIn: boolean; guest?: boolean; needsHandle?: boolean; initialMode?: string; friends: readonly FriendInfo[] | null; ongoing: readonly Ongoing[] | null }) {
  const [pane, setPane] = useState<Pane>("new");
  const { prefs } = usePreferences();
  const router = useRouter();
  const [mode, setMode] = useState<keyof typeof MODES>(initialMode && Object.hasOwn(MODES, initialMode) ? (initialMode as keyof typeof MODES) : signedIn || guest ? "quick" : "bots");
  const pool = usePool();
  const [, setTick] = useState(0);
  useEffect(() => {
    if (pool.status !== "waiting") return;
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [pool.status]);
  const waited = pool.status === "waiting" ? Math.floor((Date.now() - pool.since) / 1000) : 0;
  const [tc, setTc] = useState(4); // 10 min, el de por defecto de chess.com
  const [ratedChoice, setRated] = useState(true);
  const rated = signedIn && ratedChoice; // sin cuenta, nunca con rating
  const [creating, startCreating] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);
  /** Sin sesión: primero entra como invitado (crea su sesión) y después sigue con lo que pidió */
  const asGuest = (then: () => unknown) =>
    startCreating(async () => {
      setProblem(null);
      const { error } = await authClient.signIn.anonymous();
      if (error) return setProblem("No pudimos entrar como invitado. Prueba de nuevo en unos segundos.");
      router.refresh(); // la barra lateral pasa a mostrar al invitado
      await then();
    });
  const challenge = () =>
    startCreating(async () => {
      const r = await createChallenge({ ...TIME_CONTROLS[tc]!, color: side, rated });
      if ("error" in r) setProblem(r.error);
      else router.push(`/game/${r.id}`);
    });
  const [botId, setBotId] = useState(BOTS[0]!.id);
  const [side, setSide] = useState<Side>("white");
  const [round, setRound] = useState<{ n: number; color: Color } | null>(null);
  const bot = botOf(botId)!;
  const start = (s: Side = side) => setRound((r) => ({ n: (r?.n ?? 0) + 1, color: s === "random" ? (Math.random() < 0.5 ? "white" : "black") : s }));

  if (round) return <Round key={round.n} bot={bot} color={round.color} me={me} onRematch={() => start(round.color)} onSetup={() => setRound(null)} />;

  const mine: Color = side === "black" ? "black" : "white";
  const orientation: Color = prefs.whiteOnBottom ? "white" : mine;
  const botBar =
    mode === "bots" ? (
      <PlayerBar name={bot.name} rating={bot.rating} avatar={<BotAvatar name={bot.name} />} color={mine === "white" ? "black" : "white"} pieceSet={prefs.pieceSet} />
    ) : (
      <PlayerBar name="Rival" avatar={<InitialAvatar name="?" />} color={mine === "white" ? "black" : "white"} pieceSet={prefs.pieceSet} />
    );
  const meBar = <PlayerBar name={me} avatar={<InitialAvatar name={me} />} color={mine} pieceSet={prefs.pieceSet} />;
  return (
    <GameLayout
      outside={prefs.coordinates === "outside"}
      top={orientation === mine ? botBar : meBar}
      board={<ChessBoard pieces={START.pieces} orientation={orientation} />}
      bottom={orientation === mine ? meBar : botBar}
      panel={
        <Panel
          icon={mode === "bots" ? BotIcon : mode === "quick" ? Zap : Users}
          title={mode === "bots" ? "Jugar contra bots" : mode === "quick" ? "Partida rápida" : "Jugar con un amigo"}
          {...inBar(
            pane !== "new" ? null : mode === "bots" ? (
              <button type="button" className={btn.big} onClick={() => start()}>Jugar</button>
            ) : needsHandle ? (
              <Link href="/signup" className={btn.big}>Elige tu nombre para jugar</Link>
            ) : !signedIn && !guest ? (
              <div className="flex flex-col gap-2">
                <button type="button" className={btn.big} disabled={creating}
                  onClick={() => asGuest(() => (mode === "quick" ? pool.join(TIME_CONTROLS[tc]!, false) : createChallenge({ ...TIME_CONTROLS[tc]!, color: side, rated: false }).then((r) => ("error" in r ? setProblem(r.error) : router.push(`/game/${r.id}`)))))}>
                  {mode === "quick" ? "Jugar como invitado" : "Crear reto como invitado"}
                </button>
                <Link href="/login?next=/play" className={btn.outline}>Entrar con Crater ID</Link>
              </div>
            ) : mode === "quick" ? (
              pool.status === "idle" ? (
                <button type="button" className={btn.big} onClick={() => void pool.join(TIME_CONTROLS[tc]!, rated)}>Buscar partida</button>
              ) : (
                <button type="button" className={`${btn.ghost} h-12`} onClick={pool.stop}>Cancelar búsqueda</button>
              )
            ) : (
              <button type="button" className={btn.big} disabled={creating} onClick={challenge}>Crear reto</button>
            ),
          )}
        >
          <Tabs value={pane} onValueChange={(v: Pane) => setPane(v)} className="gap-0">
          {friends && ongoing && (
            <TabsList variant="line" className="w-full justify-start border-b border-(--border) px-3">
              {PANES.map(([p, label]) => (
                <TabsTrigger key={p} value={p} className="flex-none px-3 font-semibold">
                  {label}
                  {p !== "new" && <span className="rounded-full bg-foreground/[0.07] px-1.5 text-xs tabular-nums">{(p === "friends" ? friends : ongoing).length}</span>}
                </TabsTrigger>
              ))}
            </TabsList>
          )}
          {friends && (
            <TabsContent value="friends" className="text-base">
              <Link href="/friends?tab=search" className="mx-4 mt-3 flex h-10 items-center gap-2 rounded-xl px-3 text-sm text-muted-foreground ring-1 ring-(--border) transition-colors hover:text-foreground">
                <Search className="size-4" aria-hidden /> Buscar personas
              </Link>
              <div className="py-1.5">
                <FriendList friends={friends} empty="Aún no tienes amigos: son las personas que se siguen contigo. Búscalas y síguelas." />
              </div>
            </TabsContent>
          )}
          {ongoing && (
            <TabsContent value="ongoing" className="text-base">
              <OngoingList games={ongoing} />
            </TabsContent>
          )}
          <TabsContent value="new" className="text-base">
          <div className="border-b border-(--border) p-3">
            <Choice value={mode} options={MODES} label="Modo" onChange={(m) => { pool.stop(); setMode(m); }} />
          </div>
          {mode !== "bots" ? (
            <div className="flex flex-col gap-5 p-4">
              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium">Ritmo</p>
                <TimeControlPicker value={tc} onChange={setTc} />
              </div>
              {mode === "friend" && (
                <div className="flex flex-col gap-2">
                  <p className="text-sm font-medium">Juegas con</p>
                  <Choice value={side} options={SIDES} label="Juegas con" onChange={setSide} />
                </div>
              )}
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className={`text-sm font-medium ${signedIn ? "" : "text-muted-foreground"}`}>Con rating</p>
                  <p className="text-sm text-muted-foreground">
                    {signedIn ? `Cuenta para tu rating de ${CATEGORY[categoryOf(TIME_CONTROLS[tc]!)].toLowerCase()}.` : "Las partidas como invitado no cuentan para el rating. Entra con Crater ID para tener el tuyo."}
                  </p>
                </div>
                <Switch checked={rated} onChange={setRated} label="Con rating" disabled={!signedIn} />
              </div>
              {!signedIn && (
                <p className="text-sm text-muted-foreground">
                  Juegas como {guest ? <b className="font-semibold text-foreground">{me}</b> : "invitado"}, sin registrarte. Si después creas tu cuenta, tus partidas pasan a ella.
                </p>
              )}
              {mode === "friend" ? (
                <p className="text-sm text-muted-foreground">Te damos un enlace para compartir; la partida empieza cuando lo acepten.</p>
              ) : pool.status !== "idle" ? (
                <p role="status" className="rounded-xl bg-primary/8 px-4 py-3 text-sm font-medium">
                  {pool.status === "connecting" ? "Conectando…" : `Buscando rival · ${Math.floor(waited / 60)}:${String(waited % 60).padStart(2, "0")}`}
                  <span className="block text-xs font-normal text-muted-foreground">Te emparejamos con alguien de rating parecido; si tarda, ampliamos el rango.</span>
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">Te emparejamos con alguien de tu nivel en este ritmo. Los colores se sortean.</p>
              )}
              {(problem || pool.error) && <Note tone="error">{problem ?? pool.error}</Note>}
            </div>
          ) : (
          <>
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
          </>
          )}
          </TabsContent>
          </Tabs>
        </Panel>
      }
    />
  );
}

function Round({ bot, color, me, onRematch, onSetup }: { bot: Bot; color: Color; me: string; onRematch: () => void; onSetup: () => void }) {
  const router = useRouter();
  const engine = useEngine();
  const { prefs } = usePreferences();
  const game = useGame(() => createGame(prefs.premoves ? { premove: color } : {}));
  const [resigning, setResigning] = useState(false);
  const phone = usePhoneLayout();
  const live = useStore(game, (s) => s.live);
  const viewed = useStore(game, (s) => s.viewed);
  const status = useStore(game, (s) => s.status);
  const tree = useStore(game, (s) => s.tree);
  const path = useStore(game, (s) => s.path);
  const livePath = useStore(game, (s) => s.livePath);

  // Inicio y fin suenan como en chess.com; el fin por mate o ahogado ya lo suena el tablero con la jugada
  const sound = prefs.sound ? prefs.soundSet : null;
  useEffect(() => {
    if (sound) playSound(sound, "game-start");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al empezar la partida
  }, []);
  const endedWithoutMove = status.kind === "ended" && !live.end;
  useEffect(() => {
    if (endedWithoutMove && sound) playSound(sound, "game-end");
  }, [endedWithoutMove, sound]);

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
  const orientation: Color = prefs.whiteOnBottom ? "white" : color;
  const botBar = <PlayerBar name={bot.name} rating={bot.rating} avatar={<BotAvatar name={bot.name} />} color={theirs} material={viewed.material} pieceSet={prefs.pieceSet} detail={playing && live.turn === theirs ? "Pensando…" : undefined} />;
  const meBar = <PlayerBar name={me} avatar={<InitialAvatar name={me} />} color={color} material={viewed.material} pieceSet={prefs.pieceSet} active={playing && live.turn === color} />;
  // Compartir: sin página propia, el PGN se arma aquí (sin relojes: contra un bot no hay reloj)
  const [startedAt] = useState(() => new Date());
  const source = useMemo<ShareSource>(() => ({
    title: "Compartir partida",
    link: null,
    pgn: async () =>
      pgnOf(tree, {
        event: `Contra ${bot.name}`,
        site: site.url,
        startedAt,
        white: color === "white" ? me : bot.name,
        black: color === "white" ? bot.name : me,
        result: status.kind === "ended" ? status.result : "*",
        termination: status.kind === "ended" ? status.termination : null,
      }, await loadOpenings()),
    clocks: false,
    fen: viewed.fen,
    pieces: viewed.pieces,
    lastMove: viewed.lastMove,
    orientation,
    name: "chess_bot",
  }), [tree, status, viewed, orientation, bot.name, color, me, startedAt]);
  const { share, dialog: shareDialog } = useShare(source);

  return (
    <>
    <GameLayout
      outside={prefs.coordinates === "outside"}
      top={orientation === color ? botBar : meBar}
      board={<ChessBoard store={game} color={color} orientation={orientation} badges={status.kind === "ended" && path === livePath ? endBadges(status, live.pieces) : []} />}
      bottom={orientation === color ? meBar : botBar}
      panel={
        <Panel
          icon={Swords}
          title={`Contra ${bot.name}`}
          bar={
            <>
              {ended && <BarNotice>{ended} <span className="font-normal text-muted-foreground">{status.kind === "ended" && status.result}</span></BarNotice>}
              <BarRow>
                {playing && resigning ? (
                  <>
                    <p className="flex-1 ps-1 font-semibold">¿Rendirte?</p>
                    <Button variant="secondary" size="lg" onClick={() => setResigning(false)}>Cancelar</Button>
                    <Button size="lg" onClick={() => game.resign(color)}><Flag aria-hidden /> Rendirme</Button>
                  </>
                ) : playing ? (
                  <>
                    <BarIcon label="Deshacer" icon={Undo2} disabled={live.turn !== color || live.ply < 2} onClick={() => game.takeback(2)} />
                    <BarIcon label="Rendirse" icon={Flag} onClick={() => (prefs.confirmResign ? setResigning(true) : game.resign(color))} />
                    <BarSeparator />
                    <BarNav onNavigate={(to) => game.navigate(to)} behind={path !== livePath} />
                  </>
                ) : (
                  <>
                    <Button size="lg" className="flex-1" onClick={onRematch}><RotateCcw aria-hidden /> Revancha</Button>
                    <Button variant="secondary" size="lg" className="flex-1" onClick={() => router.push(`/analysis?pgn=${encodeURIComponent(game.pgn())}`)}><Microscope aria-hidden /> Analizar</Button>
                    <BarIcon label="Compartir" icon={Share2} className="flex-none" onClick={share} />
                    <BarIcon label="Otro bot" icon={BotIcon} className="flex-none" onClick={onSetup} />
                  </>
                )}
              </BarRow>
            </>
          }
          inline={playing ? undefined : <NavControls onNavigate={(to) => game.navigate(to)} />}
          footer={
            <>
              <NavControls onNavigate={(to) => game.navigate(to)} />
              {playing && resigning ? (
                <div role="group" aria-label="¿Rendirte?" className="flex items-center gap-2">
                  <p className="flex-1 text-sm font-medium">¿Rendirte?</p>
                  <button type="button" className={btn.ghost} onClick={() => setResigning(false)}>Cancelar</button>
                  <button type="button" className={btn.primary} onClick={() => game.resign(color)}>
                    <Flag className="size-4" aria-hidden /> Sí, rendirme
                  </button>
                </div>
              ) : playing ? (
                <div className="flex gap-2">
                  <button type="button" className={`${btn.ghost} flex-1`} disabled={live.turn !== color || live.ply < 2} onClick={() => game.takeback(2)}>
                    <Undo2 className="size-4" aria-hidden /> Deshacer
                  </button>
                  <button type="button" className={`${btn.ghost} flex-1`} onClick={() => (prefs.confirmResign ? setResigning(true) : game.resign(color))}>
                    <Flag className="size-4" aria-hidden /> Rendirse
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button type="button" className={`${btn.primary} flex-1`} onClick={onRematch}><RotateCcw className="size-4" aria-hidden /> Revancha</button>
                  <button type="button" className={`${btn.ghost} flex-1`} onClick={() => router.push(`/analysis?pgn=${encodeURIComponent(game.pgn())}`)}>Analizar</button>
                  <button type="button" className={`${btn.ghost} flex-1`} onClick={share}>Compartir</button>
                  <button type="button" aria-label="Otro bot" title="Otro bot" className={`${btn.ghost} w-10 px-0`} onClick={onSetup}><BotIcon className="size-4" aria-hidden /></button>
                </div>
              )}
            </>
          }
        >
          {!phone && ended && (
            <div role="status" className="border-b border-(--border) p-4 text-center">
              <p className="text-xl font-extrabold tracking-[-0.02em]">{ended}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{status.kind === "ended" && status.result}</p>
            </div>
          )}
          <MoveList root={tree} livePath={livePath} path={path} onSelect={(p) => game.navigate(p)} />
        </Panel>
      }
    />
    {shareDialog}
    </>
  );
}
