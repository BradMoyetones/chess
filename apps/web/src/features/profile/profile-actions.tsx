"use client";
// Las acciones de un perfil ajeno (propuesta de la Fase 7): Seguir → Siguiendo, o ✓ Amigos si se siguen los dos, y el
// menú ⋯ con Copiar enlace y Bloquear. Quien no ha entrado ve Seguir como enlace a entrar. Retar abre el diálogo del
// reto directo, solo si su «Quién te puede retar» lo permite.
import { Ban, Check, Link2, MoreHorizontal, Swords, UserCheck, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ChallengeDialog } from "@/features/live/challenge-dialog";
import { setBlock, setFollow } from "@/features/social/actions";
import type { PersonCard } from "./people";
import { btn } from "@/features/shell/panel";

/** `challenge`: la persona, si quien mira la puede retar; null si no */
type Props = { target: string; handle: string; following: boolean; followsYou: boolean; blocked: boolean; signedIn: boolean; challenge: PersonCard | null };

export function ProfileActions({ target, handle, following, followsYou, blocked, signedIn, challenge }: Props) {
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const path = `/u/${encodeURIComponent(handle)}`;
  const friends = following && followsYou;
  return (
    <div className="flex gap-2">
      {challenge && !blocked && (
        <ChallengeDialog
          person={challenge}
          trigger={
            <button type="button" className={btn.primary}>
              <Swords className="size-4" aria-hidden /> Retar
            </button>
          }
        />
      )}
      {!signedIn ? (
        <Link href={`/login?next=${encodeURIComponent(path)}`} className={btn.primary}>
          <UserPlus className="size-4" aria-hidden /> Seguir
        </Link>
      ) : blocked ? (
        <button type="button" disabled={pending} className={btn.ghost} onClick={() => start(() => setBlock(target, false, handle))}>
          <Ban className="size-4" aria-hidden /> Desbloquear
        </button>
      ) : (
        <button type="button" disabled={pending} className={following || challenge ? btn.ghost : btn.primary} onClick={() => start(() => setFollow(target, !following, handle))}>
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
