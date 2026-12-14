"use client";
// El canal personal con `realtime`, abierto mientras se navega (va en el layout raíz: cambiar de página no lo corta).
// Trae los amigos en línea y los avisos al instante: suma al número de la campana y muestra un aviso flotante para los
// retos (con aceptar y rechazar) y los retos aceptados. Sin sesión no se conecta.
import { parseServer, type Notice } from "@chess/contracts";
import { cn } from "cn";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "@/components/ui/sonner";
import { countUnread } from "./actions";
import { ago } from "./format";
import { NoticeToast } from "./notice-toast";

type Inbox = {
  /** Amigos con el sitio abierto ahora */
  readonly online: ReadonlySet<string>;
  readonly unread: number;
  setUnread(fn: (n: number) => number): void;
  /** Avisos que llegaron en vivo desde que se abrió la página (la campana los suma a su lista) */
  readonly live: readonly Notice[];
};

const Ctx = createContext<Inbox>({ online: new Set(), unread: 0, setUnread: () => {}, live: [] });
export const useInbox = () => useContext(Ctx);

/** Cuánto se ve el aviso de un reto: luego sigue en la campana */
export const CHALLENGE_TOAST_MS = 30_000;

export function InboxProvider({ children }: { children: ReactNode }) {
  const [online, setOnline] = useState<ReadonlySet<string>>(new Set());
  const [unread, setUnreadState] = useState(0);
  const [live, setLive] = useState<readonly Notice[]>([]);
  const setUnread = useRef((fn: (n: number) => number) => setUnreadState(fn)).current;

  useEffect(() => {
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
        ws?.send(JSON.stringify({ type: "inbox" }));
        // Los proxys cierran un socket callado: un ping cada 30 s lo mantiene
        ping = setInterval(() => ws?.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ type: "ping", t: performance.now() })), 30_000);
      };
      ws.onmessage = (e) => onMessage(String(e.data));
      ws.onclose = () => {
        clearInterval(ping);
        setOnline(new Set());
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
  }, []);

  return <Ctx.Provider value={{ online, unread, setUnread, live }}>{children}</Ctx.Provider>;
}

/** El punto verde de un amigo en línea, sobre la esquina de su foto (el contenedor va con `relative`) */
export function OnlineDot({ id, className }: { id: string; className?: string }) {
  const { online } = useInbox();
  if (!online.has(id)) return null;
  return <span role="img" aria-label="En línea" className={cn("absolute -end-0.5 -bottom-0.5 size-3 rounded-full bg-emerald-500 ring-2 ring-background", className)} />;
}

/** Para amigos: «En línea» o hace cuánto se le vio por última vez */
export function LastSeen({ id, at }: { id: string; at: number | null }) {
  const { online } = useInbox();
  if (online.has(id)) return <span className="font-semibold text-emerald-600">En línea</span>;
  if (!at) return null;
  return <span className="text-muted-foreground">Visto {ago(at)}</span>;
}
