"use client";
// Aceptar o rechazar un reto desde un aviso (el flotante, la campana o /notifications): al aceptar, a la partida.
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "@/components/ui/sonner";
import { acceptChallenge, declineChallenge } from "@/features/live/actions";
import { useInbox } from "./inbox";

export function useAnswer(onDone?: () => void) {
  const router = useRouter();
  const { setUnread } = useInbox();
  const [pending, start] = useTransition();
  const accept = (gameId: string) =>
    start(async () => {
      const r = await acceptChallenge(gameId);
      if ("error" in r) return void toast.error(r.error);
      setUnread((n) => Math.max(0, n - 1));
      onDone?.();
      router.push(`/game/${gameId}`);
    });
  const decline = (gameId: string) =>
    start(async () => {
      await declineChallenge(gameId);
      setUnread((n) => Math.max(0, n - 1));
      onDone?.();
      router.refresh();
    });
  return { pending, accept, decline };
}
