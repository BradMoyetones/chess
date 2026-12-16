"use client";
// El canal personal con `realtime`, abierto mientras se navega (va en el layout raíz: cambiar de página no lo corta).
// Trae los amigos en línea y los avisos al instante: suma al número de la campana y muestra un aviso flotante para los
// retos (con aceptar y rechazar) y los retos aceptados. Solo se conecta cuando la campana lo pide: la campana sale solo con
// sesión y nombre elegido, así quien no ha entrado no pide un ticket que le respondería 401.
import { parseServer, type Notice } from "@chess/contracts";
import { cn } from "cn";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AvatarBadge } from "@/components/ui/avatar";
import { toast } from "@/components/ui/sonner";
import { countUnread } from "./actions";
import { ago } from "./format";
import { NoticeToast } from "./notice-toast";

type Inbox = {
  /** Amigos con el sitio abierto ahora */
  readonly online: ReadonlySet<string>;
  /** El canal está abierto: tu propia presencia */
  readonly connected: boolean;
  readonly unread: number;
  setUnread(fn: (n: number) => number): void;
  /** Avisos que llegaron en vivo desde que se abrió la página (la campana los suma a su lista) */
  readonly live: readonly Notice[];
  /** Abre el canal (lo llama la campana) */
  start(): void;
};

const Ctx = createContext<Inbox>({ online: new Set(), connected: false, unread: 0, setUnread: () => {}, live: [], start: () => {} });
export const useInbox = () => useContext(Ctx);

/** Cuánto se ve el aviso de un reto: luego sigue en la campana */
export const CHALLENGE_TOAST_MS = 30_000;

export function InboxProvider({ children }: { children: ReactNode }) {
  const [online, setOnline] = useState<ReadonlySet<string>>(new Set());
  const [connected, setConnected] = useState(false);
  const [unread, setUnreadState] = useState(0);
  const [live, setLive] = useState<readonly Notice[]>([]);
  const setUnread = useRef((fn: (n: number) => number) => setUnreadState(fn)).current;
  const [wanted, setWanted] = useState(false);
  const start = useRef(() => setWanted(true)).current;

  useEffect(() => {
    if (!wanted) return;
    let ws: WebSocket | null = null;
    let closed = false, retry = 0;
    let reconnect: ReturnType<typeof setTimeout> | undefined;
    let ping: ReturnType<typeof setInterval> | undefined;

    const onMessage = (raw: string) => {
      const m = parseServer(raw);
      if (!m) return;
      if (m.type === "friends") setOnline(new Set(m.online));
      else if (m.type === "friend")
        setOnline((s) => {
          const next = new Set(s);
          if (m.online) next.add(m.id);
          else next.delete(m.id);
          return next;
        });
      else if (m.type === "notice") {
        setUnreadState((n) => n + 1);
        setLive((l) => [m.notice, ...l.filter((x) => x.id !== m.notice.id)]);
        if (m.notice.kind === "challenge" || m.notice.kind === "accepted")
          toast.custom((t) => <NoticeToast notice={m.notice} toastId={t} />, { id: `notice-${m.notice.id}`, duration: m.notice.kind === "challenge" ? CHALLENGE_TOAST_MS : 8000 });
      }
    };

    const connect = async () => {
      const res = await fetch("/api/realtime/ticket", { cache: "no-store" }).catch(() => null);
      if (closed) return;
      // Sin sesión (o sin realtime configurado) no hay canal
      if (res?.status === 401 || res?.status === 503) return;
      if (!res?.ok) {
        reconnect = setTimeout(connect, Math.min(30_000, 1000 * 2 ** retry++));
        return;
      }
      // Lo que llegó mientras no había canal: el número vuelve a salir de la base
      void countUnread().then((n) => !closed && setUnreadState(n));
      const { ticket, url } = (await res.json()) as { ticket: string; url: string };
      ws = new WebSocket(`${url}?ticket=${encodeURIComponent(ticket)}`);
      ws.onopen = () => {
        retry = 0;
        setConnected(true);
        ws?.send(JSON.stringify({ type: "inbox" }));
        // Los proxys cierran un socket callado: un ping cada 30 s lo mantiene
        ping = setInterval(() => ws?.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ type: "ping", t: performance.now() })), 30_000);
      };
      ws.onmessage = (e) => onMessage(String(e.data));
      ws.onclose = () => {
        clearInterval(ping);
        setOnline(new Set());
        setConnected(false);
        if (!closed) reconnect = setTimeout(connect, Math.min(30_000, 1000 * 2 ** retry++));
      };
    };
    void connect();
    return () => {
      closed = true;
      clearTimeout(reconnect);
      clearInterval(ping);
      ws?.close();
    };
  }, [wanted]);

  return <Ctx.Provider value={{ online, connected, unread, setUnread, live, start }}>{children}</Ctx.Provider>;
}

/** El punto verde de en línea, con el AvatarBadge de shadcn: va como hijo de `UserAvatar`. `id` = un amigo (solo los
 *  amigos traen presencia); `self` = tu propio avatar, en línea mientras el canal está abierto */
export function OnlineBadge({ id, self, className }: { id?: string; self?: boolean; className?: string }) {
  const { online, connected } = useInbox();
  if (!(self ? connected : id !== undefined && online.has(id))) return null;
  return <AvatarBadge role="img" aria-label="En línea" className={cn("bg-emerald-500", className)} />;
}

/** Para amigos: «En línea» o hace cuánto se le vio por última vez */
export function LastSeen({ id, at }: { id: string; at: number | null }) {
  const { online } = useInbox();
  if (online.has(id)) return <span className="font-semibold text-emerald-600">En línea</span>;
  if (!at) return null;
  return <span className="text-muted-foreground">Visto {ago(at)}</span>;
}
