"use client";
// Una fila de aviso, en la campana y en /notifications: foto, texto, hace cuánto y el punto si no se ha leído. Un reto
// abierto lleva aceptar y rechazar; uno ya respondido dice cómo quedó. Abrir el aviso lo marca como leído.
import type { Notice } from "@chess/contracts";
import { cn } from "cn";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/features/profile/user-avatar";
import { readNotices } from "./actions";
import { useAnswer } from "./answer";
import { ago, noticeHref, noticeText } from "./format";
import { useInbox } from "./inbox";
import type { NoticeRow } from "./notices";

export type ShownNotice = Notice & Partial<Pick<NoticeRow, "read" | "state">>;

const DONE = { playing: "Aceptado", ended: "Aceptado", declined: "Rechazado", open: null } as const;

export function NoticeItem({ notice, onRead, onOpen }: { notice: ShownNotice; onRead: (id: number) => void; onOpen?: () => void }) {
  const { setUnread } = useInbox();
  const { pending, accept, decline } = useAnswer(() => onRead(notice.id));
  const unread = !notice.read;
  // Un reto que llegó en vivo está abierto; uno de la base dice cómo quedó (sin fila: se canceló)
  const state = notice.state === undefined ? "open" : notice.state;
  const open = () => {
    if (unread) {
      onRead(notice.id);
      setUnread((n) => Math.max(0, n - 1));
      void readNotices(notice.id);
    }
    onOpen?.();
  };
  return (
    <li className={cn("relative flex gap-3 px-4 py-3", unread && "bg-[#779556]/[0.07]")}>
      <UserAvatar person={notice.actor} className="size-9 text-sm" />
      <div className="min-w-0 flex-1 text-sm leading-snug">
        <Link href={noticeHref(notice)} onClick={open} className="after:absolute after:inset-0">
          <b className="font-semibold">{notice.actor.handle}</b> {noticeText(notice)}
        </Link>
        <p className="mt-0.5 text-xs text-muted-foreground">{ago(notice.at)}</p>
        {notice.kind === "challenge" && notice.game && (
          state === "open" ? (
            <div className="relative z-10 mt-2 flex gap-2">
              <Button size="sm" disabled={pending} onClick={() => accept(notice.game!.id)}>Aceptar</Button>
              <Button size="sm" variant="outline" disabled={pending} onClick={() => decline(notice.game!.id)}>Rechazar</Button>
            </div>
          ) : (
            <p className="mt-1 text-xs font-medium text-muted-foreground">{state ? DONE[state] : "Ya no está disponible"}</p>
          )
        )}
      </div>
      {unread && <span aria-label="Sin leer" role="img" className="mt-1.5 size-2 shrink-0 rounded-full bg-[#779556]" />}
    </li>
  );
}
