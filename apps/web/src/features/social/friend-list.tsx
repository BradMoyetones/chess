"use client";
// Los amigos con su estado, como la pestaña Amigos del panel de Jugar de la propuesta: en línea primero (punto verde y
// Retar), luego quien está jugando (Ver) y al final el resto con «visto hace…». Retar abre el diálogo del reto directo.
import Link from "next/link";
import { ChallengeDialog } from "@/features/live/challenge-dialog";
import { ago, tcLabel } from "@/features/notifications/format";
import { OnlineBadge, useInbox } from "@/features/notifications/inbox";
import { Flag } from "@/features/profile/flag";
import { UserAvatar } from "@/features/profile/user-avatar";
import { btn } from "@/features/shell/panel";
import type { FriendInfo } from "./friends";

const small = "h-8 rounded-lg px-3 text-[13px]";

export function FriendList({ friends, empty }: { friends: readonly FriendInfo[]; empty: string }) {
  const { online } = useInbox();
  const rank = (f: FriendInfo) => (online.has(f.id) ? 0 : f.playing ? 1 : 2);
  const sorted = [...friends].sort((a, b) => rank(a) - rank(b) || (b.lastSeen ?? 0) - (a.lastSeen ?? 0));
  if (!friends.length) return <p className="px-4 py-10 text-center text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="flex flex-col">
      {sorted.map((f) => {
        const on = online.has(f.id);
        return (
          <li key={f.id} className="flex items-center gap-3 px-4 py-2.5">
            <Link href={`/u/${encodeURIComponent(f.handle)}`} className="relative shrink-0">
              <UserAvatar person={f} className="size-9 text-sm">
                <OnlineBadge id={f.id} />
              </UserAvatar>
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={`/u/${encodeURIComponent(f.handle)}`} className="flex items-center gap-1.5 text-sm font-semibold hover:underline">
                <span className="truncate">{f.handle}</span>
                <Flag country={f.country} />
              </Link>
              <p className={`truncate text-xs ${f.playing ? "text-foreground" : on ? "font-medium text-emerald-600" : "text-muted-foreground"}`}>
                {f.playing ? `Jugando ${tcLabel(f.playing)}` : on ? "En línea" : f.lastSeen ? `Visto ${ago(f.lastSeen)}` : "Sin conexión"}
              </p>
            </div>
            {f.playing ? (
              <Link href={`/game/${f.playing.id}`} className={`${btn.ghost} ${small}`}>Ver</Link>
            ) : f.challengeable ? (
              <ChallengeDialog person={f} trigger={<button type="button" className={`${on ? btn.primary : `${btn.ghost} text-muted-foreground`} ${small}`}>Retar</button>} />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
