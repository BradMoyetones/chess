"use client";
// El aviso flotante de un reto entrante (con aceptar, rechazar y la cuenta regresiva) o de un reto aceptado. Si se va
// sin responder, el reto sigue en la campana.
import type { Notice } from "@chess/contracts";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { UserAvatar } from "@/features/profile/user-avatar";
import { useAnswer } from "./answer";
import { noticeText } from "./format";
import { CHALLENGE_TOAST_MS } from "./inbox";

export function NoticeToast({ notice, toastId }: { notice: Notice; toastId: string | number }) {
  const close = () => toast.dismiss(toastId);
  const { pending, accept, decline } = useAnswer(close);
  const [left, setLeft] = useState(CHALLENGE_TOAST_MS / 1000);
  useEffect(() => {
    if (notice.kind !== "challenge") return;
    const timer = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [notice.kind]);
  const game = notice.game;
  return (
    // La tarjeta (vidrio, radio, sombra) la pone el Toaster de la casa; aquí solo el contenido
    <div className="flex w-full gap-3 py-1 text-sm text-foreground">
      <UserAvatar person={notice.actor} className="size-9 text-sm" />
      <div className="min-w-0 flex-1">
        <p className="leading-snug">
          <b className="font-semibold">{notice.actor.handle}</b> {noticeText(notice)}
        </p>
        {game && notice.kind === "challenge" ? (
          <div className="mt-2.5 flex items-center gap-2">
            <Button size="sm" disabled={pending} onClick={() => accept(game.id)}>Aceptar</Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => decline(game.id)}>Rechazar</Button>
            <span className="ms-auto text-xs text-muted-foreground tabular-nums" aria-hidden>
              0:{String(left).padStart(2, "0")}
            </span>
          </div>
        ) : game ? (
          <Link href={`/game/${game.id}`} onClick={close} className="mt-1.5 inline-block text-sm font-semibold hover:underline">Ir a la partida</Link>
        ) : null}
      </div>
    </div>
  );
}
