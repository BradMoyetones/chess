"use client";
// Una partida en vivo (/game/[id]) con el reparto de chess.com: relojes en las barras de jugador, jugadas en el panel,
// ofertas de tablas y revancha, y al final el resultado con el cambio de rating. Quien no juega la ve como espectador.
// El chat va en una columna a la izquierda desde 1700 px (como lichess) y, más angosto, como pestaña del panel.
import type { Color, Game } from "@chess-fw/core";
import { categoryOf, FIRST_MOVE_SECONDS } from "@chess/contracts";
import { Clock, useStore } from "@chess-fw/react";
import { Flag, Handshake, Hourglass, Microscope, Plus, RotateCcw, Share2, Swords, Timer, X, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { site } from "@/config/site";
import { ChessBoard } from "@/features/board/chess-board";
import { endBadges } from "@/features/board/end-badges";
import { MoveList } from "@/features/board/move-list";
import { NavControls } from "@/features/board/nav-controls";
import { PlayerBar } from "@/features/board/player-bar";
import type { PersonCard } from "@/features/profile/people";
import { UserAvatar } from "@/features/profile/user-avatar";
import { endText } from "@/features/board/status";
import { ago } from "@/features/notifications/format";
import { usePreferences } from "@/features/preferences/provider";
import { BarIcon, BarNav, BarNotice, BarRow, BarSeparator, usePhoneLayout } from "@/features/shell/game-bar";
import { GameLayout } from "@/features/shell/game-layout";
import { useShare, type ShareSource } from "@/features/share/share-dialog";
import { btn, Panel } from "@/features/shell/panel";
import { playSound } from "@/features/sound/sounds";
import { ChatFeed, ChatMenu, mmss, useNow, WatcherList } from "./game-chat";
import { CATEGORY } from "./time-control-picker";
import { useLiveGame, type LiveEvent, type LiveInfo } from "./use-live-game";

/** Desde aquí el chat va en su columna (el mismo corte que .game[data-left] en globals.css) */
const WIDE = "(min-width: 1700px)";
function useWide() {
  return useSyncExternalStore(
    (fn) => {
      const m = matchMedia(WIDE);
      m.addEventListener("change", fn);
      return () => m.removeEventListener("change", fn);
    },
    () => matchMedia(WIDE).matches,
    () => false,
  );
}
const count = (n: number) => <span className="rounded-full bg-foreground/[0.07] px-1.5 text-xs tabular-nums">{n}</span>;

const CLOCK = "flex h-10 min-w-[118px] items-center justify-end rounded-lg bg-foreground/8 px-3 text-[22px] font-semibold tabular-nums text-foreground/60 data-[running]:bg-foreground data-[running]:text-background";
const other = (c: Color): Color => (c === "white" ? "black" : "white");
const tcLabel = ({ base, increment }: { base: number; increment: number }) => (increment ? `${base / 60} | ${increment}` : `${base / 60} min`);

/** `people`: foto y bandera de cada jugador por id (las trae la página; `realtime` solo manda nombre y rating) */
export function LiveGame({ id, people, startedAt }: { id: string; people: Readonly<Record<string, PersonCard>>; startedAt: number }) {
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
  return <Board key={game.getSnapshot().tree.fen + info.id} game={game} info={info} send={send} sound={sound} people={people} startedAt={startedAt} />;
}

function Board({ game, info, send, sound, people, startedAt }: { game: Game; info: LiveInfo; send: ReturnType<typeof useLiveGame>["send"]; sound: string | null; people: Readonly<Record<string, PersonCard>>; startedAt: number }) {
  const { prefs } = usePreferences();
  const live = useStore(game, (s) => s.live);
  const viewed = useStore(game, (s) => s.viewed);
  const status = useStore(game, (s) => s.status);
  const tree = useStore(game, (s) => s.tree);
  const path = useStore(game, (s) => s.path);
  const livePath = useStore(game, (s) => s.livePath);
  const clock = useStore(game, (s) => s.clock);
  const [resigning, setResigning] = useState(false);
  const wide = useWide();
  const phone = usePhoneLayout();
  const [tab, setTab] = useState<"moves" | "chat" | "watchers">("moves");
  const [side, setSide] = useState<"chat" | "watchers">("chat");
  const [muted, setMuted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  // Tras bloquear, el chat se cierra aquí al momento (el servidor ya lo rechaza)
  const chatInfo: LiveInfo = blocked && info.chat ? { ...info, chat: { ...info.chat, open: false } } : info;
  // Mensajes del rival sin leer: los que llegaron mientras el chat no se veía (en el panel, otra pestaña)
  const theirs = info.chat && info.you ? info.chat.lines.filter((l) => l.by !== info.you).length : 0;
  const [seen, setSeen] = useState(theirs);
  const chatVisible = wide ? side === "chat" : tab === "chat";
  useEffect(() => {
    if (chatVisible && !muted) setSeen(theirs);
  }, [chatVisible, muted, theirs]);
  const unread = !muted && theirs > seen;
  const you = info.you;
  const playing = info.status === "playing";
  const plies = lineLength(livePath);
  // El rival se desconectó en plena partida: la cuenta atrás de la línea «se desconectó» del registro
  const away = you && playing && !info.online[other(you)] ? info.log.filter((l) => l.until).at(-1) : undefined;
  const now = useNow(!!away);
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
        guest={p.guest}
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
  const rival = info[other(you ?? "white")].name;
  // La cuenta del rival se eliminó (7.9): no hay a quién ofrecer la revancha
  const gone = !info[other(you ?? "white")].id;
  const analysis = `/analysis?pgn=${encodeURIComponent(game.pgn())}`;
  const rematch = () => send({ type: "rematch", action: theirRematch ? "accept" : "offer" });
  // Compartir, con la partida terminada: el PGN lo arma el servidor (/game/[id]/pgn), con relojes y apertura
  const source = useMemo<ShareSource>(() => ({
    title: "Compartir partida",
    link: new URL(`/game/${info.id}`, site.url).href,
    pgn: (clocks) => fetch(`/game/${info.id}/pgn${clocks ? "" : "?clocks=0"}`).then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status))))),
    clocks: true,
    fen: viewed.fen,
    pieces: viewed.pieces,
    lastMove: viewed.lastMove,
    orientation,
    name: `chess_${info.id}`,
  }), [info.id, viewed, orientation]);
  const { share, dialog: shareDialog } = useShare(source);
  const shareIcon = <BarIcon label="Compartir" icon={Share2} className="flex-none" onClick={share} />;

  // La barra del teléfono (game-bar.tsx): una línea de aviso cuando hace falta y una fila según el estado
  const notice = info.error ? (
    <BarNotice error>{info.error}</BarNotice>
  ) : !info.connected ? (
    <BarNotice>Reconectando…</BarNotice>
  ) : playing && theirOffer ? (
    <BarNotice actions={<>
      <Button variant="secondary" size="sm" onClick={() => send({ type: "draw", action: "decline" })}>Rechazar</Button>
      <Button size="sm" onClick={() => send({ type: "draw", action: "accept" })}>Aceptar</Button>
    </>}>{rival} ofrece tablas</BarNotice>
  ) : firstLeft !== null ? (
    <BarNotice>{live.turn === you ? `Haz tu primera jugada: quedan ${firstLeft} s` : `${info[live.turn].name} tiene ${firstLeft} s para su primera jugada`}</BarNotice>
  ) : away?.until ? (
    <BarNotice>{rival} se desconectó · <span className="tabular-nums">tiene {mmss(away.until - now)} para volver</span></BarNotice>
  ) : status.kind === "ended" ? (
    <BarNotice>{theirRematch ? `${rival} quiere la revancha` : <>{you ? ended : status.result} {you && status.result !== "*" && <span className="font-normal text-muted-foreground">{status.result}</span>}</>}</BarNotice>
  ) : null;
  const nav = (first?: boolean) => <BarNav onNavigate={(to) => game.navigate(to)} first={first} behind={path !== livePath} />;
  const row = !you ? (
    <>{nav(true)}{status.kind === "ended" && <><BarSeparator />{shareIcon}</>}</>
  ) : playing && resigning ? (
    <>
      <p className="flex-1 ps-1 font-semibold">¿Rendirte?</p>
      <Button variant="secondary" size="lg" onClick={() => setResigning(false)}>Cancelar</Button>
      <Button size="lg" onClick={() => send({ type: "resign" })}><Flag aria-hidden /> Rendirme</Button>
    </>
  ) : playing ? (
    <>
      {plies < 2 ? (
        <BarIcon label="Abortar" icon={X} onClick={() => send({ type: "abort" })} />
      ) : (
        <BarIcon label={info.drawOffer === you ? "Tablas ofrecidas" : "Ofrecer tablas"} disabled={info.drawOffer === you} onClick={() => send({ type: "draw", action: "offer" })}>
          <span className="text-xl leading-none font-bold">½</span>
        </BarIcon>
      )}
      <BarIcon label="Rendirse" icon={Flag} onClick={() => (prefs.confirmResign ? setResigning(true) : send({ type: "resign" }))} />
      <BarSeparator />
      {nav()}
    </>
  ) : (
    <>
      <Button size="lg" className="flex-1" disabled={gone || info.rematchOffer === you} onClick={rematch}>
        <RotateCcw aria-hidden /> {theirRematch ? "Aceptar" : info.rematchOffer === you ? "Ofrecida" : "Revancha"}
      </Button>
      <Link href={analysis} className={buttonVariants({ variant: "secondary", size: "lg", className: "flex-1" })}><Microscope aria-hidden /> Analizar</Link>
      {shareIcon}
      <Link href="/play" aria-label="Nueva partida" title="Nueva partida" className={buttonVariants({ variant: "secondary", size: "icon-lg" })}><Plus className="size-5" aria-hidden /></Link>
    </>
  );

  return (
    <>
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
          title={`${tcLabel(info.timeControl)} · ${info.rated ? "Con rating" : "Sin rating"}`}
          bar={<>{notice}<BarRow>{row}</BarRow></>}
          inline={you && status.kind === "ended" ? <NavControls onNavigate={(to) => game.navigate(to)} /> : undefined}
          footer={
            <>
              <NavControls onNavigate={(to) => game.navigate(to)} />
              {!you ? (
                status.kind === "ended" && <button type="button" className={btn.ghost} onClick={share}><Share2 className="size-4" aria-hidden /> Compartir</button>
              ) : playing && resigning ? (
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
                  <button type="button" className={`${btn.primary} flex-1`} disabled={gone || info.rematchOffer === you} onClick={rematch}>
                    <RotateCcw className="size-4" aria-hidden /> {theirRematch ? "Aceptar revancha" : info.rematchOffer === you ? "Revancha ofrecida" : "Revancha"}
                  </button>
                  <Link href={analysis} className={`${btn.ghost} flex-1`}>Analizar</Link>
                  <button type="button" className={`${btn.ghost} flex-1`} onClick={share}>Compartir</button>
                  <Link href="/play" aria-label="Nueva partida" title="Nueva partida" className={`${btn.ghost} w-10 px-0`}><Plus className="size-4" aria-hidden /></Link>
                </div>
              )}
            </>
          }
        >
          <div className="flex h-full min-h-0 flex-col">
          {!phone && firstLeft !== null && (
            <p role="status" className="border-b border-(--border) bg-primary/8 px-4 py-2.5 text-sm font-medium">
              {live.turn === you ? `Haz tu primera jugada: quedan ${firstLeft} s` : `${info[live.turn].name} tiene ${firstLeft} s para su primera jugada`}
              <span className="block text-xs font-normal text-muted-foreground">El reloj empieza cuando juegan los dos; si no, la partida se anula.</span>
            </p>
          )}
          {!phone && !info.connected && <p role="status" className="border-b border-(--border) bg-foreground/5 px-4 py-2 text-sm text-muted-foreground">Reconectando…</p>}
          {!phone && ended && (
            <div role="status" className="border-b border-(--border) p-4 text-center">
              <p className="text-xl font-extrabold tracking-[-0.02em]">{you ? ended : `${status.kind === "ended" && status.result}`}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{status.kind === "ended" && status.result}</p>
            </div>
          )}
          {you && info[you].guest && status.kind === "ended" && (
            // El invitado guarda la partida creando su cuenta: al volver de Crater ID pasa a ella (7.11)
            <div className="m-3 mb-0 flex flex-col items-start gap-2 rounded-[14px] bg-(--card-muted) p-3.5">
              <p className="text-[15px] font-bold">Guarda esta partida</p>
              <p className="text-sm text-muted-foreground">Crea tu cuenta con Crater ID: esta y tus otras partidas pasan a ella, y empiezas a tener rating.</p>
              <Link href="/signup" className={`${btn.primary} h-8 rounded-lg px-3 text-[13px]`}>Crear cuenta</Link>
            </div>
          )}
          {!phone && playing && theirOffer && (
            <div role="alert" className="flex items-center gap-2 border-b border-(--border) p-3">
              <p className="flex-1 text-sm font-medium">{info[other(you ?? "white")].name} ofrece tablas</p>
              <button type="button" className={btn.ghost} onClick={() => send({ type: "draw", action: "decline" })}>Rechazar</button>
              <button type="button" className={btn.primary} onClick={() => send({ type: "draw", action: "accept" })}>Aceptar</button>
            </div>
          )}
          {!phone && !playing && theirRematch && <p role="alert" className="border-b border-(--border) p-3 text-sm font-medium">{info[other(you ?? "white")].name} quiere la revancha</p>}
          {!phone && info.error && <p role="alert" className="border-b border-(--border) p-3 text-sm text-destructive">{info.error}</p>}
          {wide ? (
            <MoveList root={tree} livePath={livePath} path={path} onSelect={(p) => game.navigate(p)} />
          ) : (
            <Tabs value={tab} onValueChange={(v: typeof tab) => setTab(v)} className="min-h-0 flex-1 gap-0">
              <div className="flex shrink-0 items-center border-b border-(--border) px-2">
                <TabsList variant="line" className="flex-1 justify-start">
                  <TabsTrigger value="moves" className="flex-none px-3 font-semibold">Jugadas</TabsTrigger>
                  <TabsTrigger value="chat" className="flex-none px-3 font-semibold">
                    Chat
                    {unread && <span role="img" aria-label="Mensajes sin leer" className="size-2 rounded-full bg-[rgb(224_40_40)]" />}
                  </TabsTrigger>
                  <TabsTrigger value="watchers" className="flex-none px-3 font-semibold">Espectadores {count(info.watchers.length)}</TabsTrigger>
                </TabsList>
                {tab === "chat" && !(you && info[you].guest) && <ChatMenu info={chatInfo} muted={muted} onMute={setMuted} onBlocked={() => setBlocked(true)} />}
              </div>
              <TabsContent value="moves" className="min-h-0 flex-1 overflow-y-auto text-base">
                <MoveList root={tree} livePath={livePath} path={path} onSelect={(p) => game.navigate(p)} />
              </TabsContent>
              <TabsContent value="chat" className="min-h-0 flex-1 text-base max-lg:h-[26rem]">
                <ChatFeed info={chatInfo} people={people} send={send} muted={muted} />
              </TabsContent>
              <TabsContent value="watchers" className="text-base">
                <WatcherList names={info.watchers} />
              </TabsContent>
            </Tabs>
          )}
          </div>
        </Panel>
      }
      left={
        wide ? (
          <div className="flex h-full flex-col gap-3">
            <GameCard info={info} startedAt={startedAt} />
            <section aria-label="Chat" className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px] bg-card shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/6 dark:ring-white/10">
              <Tabs value={side} onValueChange={(v: typeof side) => setSide(v)} className="min-h-0 flex-1 gap-0">
                <div className="flex shrink-0 items-center border-b border-(--border) px-2">
                  <TabsList variant="line" className="flex-1 justify-start">
                    <TabsTrigger value="chat" className="flex-none px-3 font-semibold">
                      Chat
                      {unread && <span role="img" aria-label="Mensajes sin leer" className="size-2 rounded-full bg-[rgb(224_40_40)]" />}
                    </TabsTrigger>
                    <TabsTrigger value="watchers" className="flex-none px-3 font-semibold">Espectadores {count(info.watchers.length)}</TabsTrigger>
                  </TabsList>
                  {!(you && info[you].guest) && <ChatMenu info={chatInfo} muted={muted} onMute={setMuted} onBlocked={() => setBlocked(true)} />}
                </div>
                <TabsContent value="chat" className="min-h-0 flex-1 text-base">
                  <ChatFeed info={chatInfo} people={people} send={send} muted={muted} />
                </TabsContent>
                <TabsContent value="watchers" className="text-base">
                  <WatcherList names={info.watchers} />
                </TabsContent>
              </Tabs>
            </section>
          </div>
        ) : undefined
      }
    />
    {shareDialog}
    </>
  );
}

const CATEGORY_ICON = { bullet: Zap, blitz: Zap, rapid: Timer, classical: Hourglass } as const;

/** La tarjeta de la partida sobre el chat: ritmo, si cuenta para el rating, en juego o terminada y quién mira */
function GameCard({ info, startedAt }: { info: LiveInfo; startedAt: number }) {
  const category = categoryOf(info.timeControl);
  const Icon = CATEGORY_ICON[category];
  const watching = info.watchers.length;
  return (
    <section aria-label="La partida" className="shrink-0 rounded-[20px] bg-card p-4 shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/6 dark:ring-white/10">
      <p className="flex items-center gap-2 font-bold">
        <Icon className="size-[18px] text-muted-foreground" aria-hidden />
        {CATEGORY[category]} {info.timeControl.base / 60}+{info.timeControl.increment}
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${info.rated ? "bg-[#779556]/15 text-[#4f6a37] dark:text-[#a9c98d]" : "bg-foreground/[0.07] text-muted-foreground"}`}>
          {info.rated ? "Con rating" : "Sin rating"}
        </span>
      </p>
      <p className="mt-1.5 text-sm text-muted-foreground">
        {info.status === "playing" ? `Empezó ${ago(startedAt)}` : "Terminada"} · {watching ? `${watching} mirando` : "Nadie más mirando"}
      </p>
    </section>
  );
}

const lineLength = (path: string) => path.length / 2;
