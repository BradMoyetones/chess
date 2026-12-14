"use client";
// Las acciones de un perfil ajeno (propuesta de la Fase 7): Seguir → Siguiendo, o ✓ Amigos si se siguen los dos, y el
// menú ⋯ con Copiar enlace y Bloquear. Quien no ha entrado ve Seguir como enlace a entrar. Retar llega en la 7.4.
import { Ban, Check, Link2, MoreHorizontal, UserCheck, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { setBlock, setFollow } from "@/features/social/actions";
import { btn } from "@/features/shell/panel";

type Props = { target: string; handle: string; following: boolean; followsYou: boolean; blocked: boolean; signedIn: boolean };

export function ProfileActions({ target, handle, following, followsYou, blocked, signedIn }: Props) {
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const path = `/u/${encodeURIComponent(handle)}`;
  const friends = following && followsYou;
  return (
    <div className="flex gap-2">
      {!signedIn ? (
        <Link href={`/login?next=${encodeURIComponent(path)}`} className={btn.primary}>
          <UserPlus className="size-4" aria-hidden /> Seguir
        </Link>
      ) : blocked ? (
        <button type="button" disabled={pending} className={btn.ghost} onClick={() => start(() => setBlock(target, false, handle))}>
          <Ban className="size-4" aria-hidden /> Desbloquear
        </button>
      ) : (
        <button type="button" disabled={pending} className={following ? btn.ghost : btn.primary} onClick={() => start(() => setFollow(target, !following, handle))}>
          {friends ? <Check className="size-4" aria-hidden /> : following ? <UserCheck className="size-4" aria-hidden /> : <UserPlus className="size-4" aria-hidden />}
          {friends ? "Amigos" : following ? "Siguiendo" : followsYou ? "Seguir también" : "Seguir"}
        </button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="Más acciones" className={`${btn.ghost} px-2.5`}>
          <MoreHorizontal className="size-4" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem
            closeOnClick={false}
            onClick={async () => {
              await navigator.clipboard.writeText(new URL(path, location.origin).href);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? <Check aria-hidden /> : <Link2 aria-hidden />}
            {copied ? "Enlace copiado" : "Copiar enlace"}
          </DropdownMenuItem>
          {signedIn && !blocked && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => start(() => setBlock(target, true, handle))}>
                <Ban aria-hidden />
                Bloquear
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
