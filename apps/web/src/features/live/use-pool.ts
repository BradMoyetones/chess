"use client";
// Emparejamiento rápido desde /play: abre el socket con `realtime`, entra a la cola del ritmo elegido y, al emparejar,
// lleva a la partida. Salir de la página o cancelar cierra el socket, y el servidor saca a la persona de la cola.
import { parseServer, type TimeControl } from "@chess/contracts";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function usePool() {
  const router = useRouter();
  const ws = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState<"idle" | "connecting" | "waiting">("idle");
  const [since, setSince] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const stop = () => {
    ws.current?.close();
    ws.current = null;
    setStatus("idle");
  };
  useEffect(() => () => ws.current?.close(), []);

  const join = async (timeControl: TimeControl, rated: boolean) => {
    setError(null);
    setStatus("connecting");
    const res = await fetch("/api/realtime/ticket", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) {
      setStatus("idle");
      return setError(res?.status === 401 ? "Entra para jugar." : "No se pudo conectar. Inténtalo de nuevo.");
    }
    const { ticket, url } = (await res.json()) as { ticket: string; url: string };
    const socket = new WebSocket(`${url}?ticket=${encodeURIComponent(ticket)}`);
    ws.current = socket;
    socket.onopen = () => socket.send(JSON.stringify({ type: "pool", action: "join", timeControl, rated }));
    socket.onmessage = (e) => {
      const m = parseServer(String(e.data));
      if (m?.type === "pool" && m.status === "left") stop(); // la búsqueda pasó a otra pestaña
      if (m?.type === "pool" && m.status === "waiting") {
        setStatus("waiting");
        setSince(Date.now());
      }
      // Ya juegas otra (o empezó mientras esperabas): de vuelta a esa, nunca dos a la vez
      if (m?.type === "pool" && (m.status === "paired" || m.status === "busy") && m.game) {
        ws.current = null;
        socket.close();
        router.push(`/game/${m.game}`);
      }
      if (m?.type === "error") {
        setError(m.message);
        stop();
      }
    };
    socket.onclose = () => ws.current === socket && stop();
  };

  return { status, since, error, join, stop };
}
