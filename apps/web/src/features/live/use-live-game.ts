"use client";
// La partida en vivo desde el navegador: el socket con `realtime` y un espejo local del juego con el mismo core (para el
// tablero, los premoves y los relojes). El servidor manda: cada evento suyo se aplica aquí; una jugada propia se juega
// al momento en el espejo y se envía; si el servidor la rechaza, el espejo se rehace con su estado. Al caerse la
// conexión, se reconecta pidiendo solo los eventos que faltan.
import { createGame, lineTo, type Color, type Game } from "@chess-fw/core";
import { ABANDON_SECONDS, categoryOf, parseServer, type ChatLine, type ClientMessage, type GameState } from "@chess/contracts";
import { WHY } from "@/features/board/status";
import { answerLog } from "./chat-rules";
import { CATEGORY } from "./time-control-picker";
import { useEffect, useRef, useState } from "react";

export type LiveInfo = Omit<GameState, "moves" | "clock" | "running"> & {
  readonly you: Color | null;
  readonly online: { readonly white: boolean; readonly black: boolean };
  readonly connected: boolean;
  /** La revancha empezó: su id */
  readonly next: string | null;
  readonly error: string | null;
  /** Chat de partida, solo para los jugadores (null para quien mira o hasta que llega): líneas y si está abierto */
  readonly chat: { readonly lines: readonly ChatLine[]; readonly open: boolean } | null;
  /** Un aviso del chat (ritmo, chat cerrado) */
  readonly chatNote: string | null;
  /** Quiénes miran, sin los jugadores */
  readonly watchers: readonly string[];
  /** El registro de lo que pasa, para mezclar con el chat: se unió, se desconectó, tablas, revancha, resultado */
  readonly log: readonly LogLine[];
};
/** `until`: el rival se desconectó en juego y tiene hasta ese momento para volver (se muestra la cuenta atrás) */
export type LogLine = { readonly at: number; readonly text: string; readonly until?: number };

const tcText = (tc: GameState["timeControl"]) => `${CATEGORY[categoryOf(tc)]} ${tc.base / 60}+${tc.increment}`;
function endLine(result: GameState["result"], termination: NonNullable<GameState["termination"]>) {
  if (termination === "abort") return "Partida anulada";
  const head = result === "1-0" ? "Ganan las blancas" : result === "0-1" ? "Ganan las negras" : "Tablas";
  return [head, WHY[termination]].filter(Boolean).join(" ");
}
export type LiveEvent = { readonly kind: "offer"; readonly what: "draw" | "rematch" } | { readonly kind: "end" };

/** `premoves`: el ajuste «Permitir premoves» (se aplica al montar el espejo, como en las partidas contra el bot) */
export function useLiveGame(id: string, onEvent?: (e: LiveEvent) => void, premoves = false) {
  const premovesRef = useRef(premoves);
  premovesRef.current = premoves;
  const [live, setLive] = useState<{ game: Game; info: LiveInfo } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [send, setSend] = useState<(m: ClientMessage) => void>(() => () => {});

  useEffect(() => {
    let ws: WebSocket | null = null;
    let closed = false, retry = 0, v = 0, rtt = 150, applying = false;
    let game: Game | null = null;
    let info: LiveInfo | null = null;
    let ping: ReturnType<typeof setInterval> | undefined;
    let reconnect: ReturnType<typeof setTimeout> | undefined;
    const publish = () => game && info && setLive({ game, info });
    const update = (changes: Partial<LiveInfo>) => {
      if (!info) return;
      info = { ...info, ...changes };
      publish();
    };
    const out = (m: ClientMessage) => {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
    };
    const plies = (g: Game) => {
      const s = g.getSnapshot();
      return lineTo(s.tree, s.livePath).length - 1;
    };
    // Aplicar algo del servidor sin que el espejo lo reenvíe como jugada propia
    const apply = (fn: () => void) => {
      applying = true;
      try {
        fn();
      } finally {
        applying = false;
      }
    };
    const syncClock = (g: Game, clock: GameState["clock"], running: Color | null) => {
      const c = g.getSnapshot().clock;
      // El reloj que corre arrancó hace medio ping (lo que tardó en llegar el mensaje)
      if (c) apply(() => g.setClock({ ...c, white: clock.white, black: clock.black, running: g.getSnapshot().status.kind === "playing" ? running : null, since: Date.now() - rtt / 2 }));
    };

    const rebuild = (state: GameState, you: Color | null) => {
      game?.dispose();
      const g = createGame({ clock: { initial: state.timeControl.base * 1000, increment: state.timeControl.increment * 1000 }, ...(you && premovesRef.current ? { premove: you } : {}) });
      apply(() => {
        for (const uci of state.moves) g.move(uci);
      });
      syncClock(g, state.clock, state.running);
      if (state.status === "ended") apply(() => g.end(state.result, state.termination ?? "other"));
      g.on("move", ({ move }) => {
        if (applying || move.color !== you) return;
        out({ type: "move", uci: move.uci, ply: plies(g) - 1, lag: Math.round(rtt / 2) });
      });
      game = g;
      const { moves: _moves, clock: _clock, running: _running, ...rest } = state;
      // El inicio va primero (at 0); el resto del registro y el chat siguen igual tras reconectar
      const start = { at: 0, text: `Partida ${state.status === "playing" ? "iniciada" : "terminada"} · ${tcText(state.timeControl)} · ${state.rated ? "con rating" : "sin rating"}` };
      info = {
        ...rest,
        you,
        online: info?.online ?? { white: true, black: true },
        connected: true,
        next: info?.next ?? null,
        error: null,
        chat: info?.chat ?? null,
        chatNote: null,
        watchers: info?.watchers ?? [],
        log: info?.log ?? [start],
      };
      publish();
    };

    // Una línea del registro, con nombres para los dos (como en la maqueta: «Bradfield ofreció tablas»)
    const say = (text: string, until?: number) => info && update({ log: [...info.log, { at: Date.now(), text, ...(until ? { until } : {}) }] });
    const answer = (offer: string, suffix: string, alone: string) => info && update({ log: answerLog(info.log, offer, suffix, alone, Date.now()) });
    const name = (c: Color) => info?.[c].name ?? "";
    const rival = (c: Color): Color => (c === "white" ? "black" : "white");

    const onMessage = (raw: string) => {
      const m = parseServer(raw);
      if (!m) return;
      if ("v" in m) v = m.v;
      switch (m.type) {
        case "state":
          return rebuild(m.game, m.you);
        case "move": {
          if (!game) return;
          const g = game;
          const s = g.getSnapshot();
          // La propia ya está en el espejo (se jugó al soltarla): solo se ajusta el reloj
          const mine = lineTo(s.tree, s.livePath).at(-1)?.uci === m.uci && s.live.turn !== info?.you;
          if (!mine) apply(() => void g.move(m.uci));
          syncClock(g, m.clock, m.running);
          return update({ drawOffer: null });
        }
        case "end":
          if (game) {
            const g = game;
            apply(() => g.end(m.result, m.termination));
          }
          update({ status: "ended", result: m.result, termination: m.termination, ratings: m.ratings, drawOffer: null });
          say(endLine(m.result, m.termination));
          return onEvent?.({ kind: "end" });
        case "draw":
          update({ drawOffer: m.action === "offer" ? m.by : null });
          if (m.action === "offer") say(`${name(m.by)} ofreció tablas`);
          else answer(`${name(rival(m.by))} ofreció tablas`, " · rechazadas", `${name(m.by)} rechazó las tablas`);
          if (m.action === "offer" && m.by !== info?.you) onEvent?.({ kind: "offer", what: "draw" });
          return;
        case "rematch":
          update({ rematchOffer: m.action === "offer" ? m.by : null });
          if (m.action === "offer") say(`${name(m.by)} pidió la revancha`);
          else answer(`${name(rival(m.by))} pidió la revancha`, " · rechazada", `${name(m.by)} rechazó la revancha`);
          if (m.action === "offer" && m.by !== info?.you) onEvent?.({ kind: "offer", what: "rematch" });
          return;
        case "next":
          return update({ next: m.game });
        case "presence":
          if (!info) return;
          // Del rival: se unió (la primera vez), se desconectó y volvió. De uno mismo no hace falta decir nada
          if (m.color !== info.you) {
            if (!m.online) say(`${name(m.color)} se desconectó`, info.status === "playing" ? Date.now() + ABANDON_SECONDS * 1000 : undefined);
            else say(`${name(m.color)} ${info.online[m.color] ? "se unió" : "volvió"}`);
          }
          return update({ online: { ...info.online, [m.color]: m.online } });
        case "chats":
          return update({ chat: { lines: m.lines, open: m.open } });
        case "chat":
          return info?.chat ? update({ chat: { ...info.chat, lines: [...info.chat.lines, m.line] }, chatNote: null }) : undefined;
        case "watchers":
          return update({ watchers: m.names });
        case "pong":
          rtt = rtt * 0.7 + (performance.now() - m.t) * 0.3;
          return;
        case "error":
          // Una jugada que el servidor no aceptó: el espejo se rehace con su estado
          if (m.code === "illegal" || m.code === "not-your-turn") return out({ type: "hello", game: id });
          if (m.code === "chat-closed") return update({ chat: info?.chat ? { ...info.chat, open: false } : null, chatNote: m.message });
          if (m.code === "chat-rate") return update({ chatNote: m.message });
          return info ? update({ error: m.message }) : setError(m.message);
      }
    };

    const connect = async () => {
      const res = await fetch("/api/realtime/ticket", { cache: "no-store" }).catch(() => null);
      if (closed) return;
      if (!res?.ok) {
        if (res?.status === 401) return setError("Entra para jugar.");
        reconnect = setTimeout(connect, Math.min(5000, 500 * ++retry));
        return;
      }
      const { ticket, url } = (await res.json()) as { ticket: string; url: string };
      ws = new WebSocket(`${url}?ticket=${encodeURIComponent(ticket)}`);
      ws.onopen = () => {
        retry = 0;
        out({ type: "hello", game: id, ...(v ? { since: v } : {}) });
        update({ connected: true });
        out({ type: "ping", t: performance.now() });
        ping = setInterval(() => out({ type: "ping", t: performance.now() }), 5000);
      };
      ws.onmessage = (e) => onMessage(String(e.data));
      ws.onclose = () => {
        clearInterval(ping);
        if (closed) return;
        update({ connected: false });
        reconnect = setTimeout(connect, Math.min(5000, 500 * ++retry));
      };
    };
    void connect();
    setSend(() => out);
    return () => {
      closed = true;
      clearInterval(ping);
      clearTimeout(reconnect);
      ws?.close();
      game?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- una conexión por partida
  }, [id]);

  return { game: live?.game ?? null, info: live?.info ?? null, error, send };
}
