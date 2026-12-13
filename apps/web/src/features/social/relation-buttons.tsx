"use client";
// Seguir / Bloquear en un perfil ajeno
import { Ban, UserCheck, UserPlus } from "lucide-react";
import { useTransition } from "react";
import { btn } from "@/features/shell/panel";
import { setBlock, setFollow } from "./actions";

export function RelationButtons({ target, handle, following, blocked }: { target: string; handle: string; following: boolean; blocked: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex gap-2">
      {!blocked && (
        <button type="button" disabled={pending} className={following ? btn.ghost : btn.primary} onClick={() => start(() => setFollow(target, !following, handle))}>
          {following ? <UserCheck className="size-4" aria-hidden /> : <UserPlus className="size-4" aria-hidden />} {following ? "Siguiendo" : "Seguir"}
        </button>
      )}
      <button type="button" disabled={pending} className={btn.ghost} onClick={() => start(() => setBlock(target, !blocked, handle))}>
        <Ban className="size-4" aria-hidden /> {blocked ? "Desbloquear" : "Bloquear"}
      </button>
    </div>
  );
}
