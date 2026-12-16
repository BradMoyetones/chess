"use client";
// La campana: el número sin leer y, al abrirla, los últimos avisos con «Marcar todo como leído» y «Ver todas»
// (/notifications), como el inbox de GitHub. En la cabecera es un botón de ícono; en la barra lateral, una fila más.
import { Bell as BellIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SidebarMenuBadge, SidebarMenuButton } from "@/components/ui/sidebar";
import { loadNotices, readNotices } from "./actions";
import { useInbox } from "./inbox";
import { NoticeItem, type ShownNotice } from "./notice-item";

const label = (n: number) => (n ? `Notificaciones, ${n} sin leer` : "Notificaciones");

function Count({ n, className }: { n: number; className: string }) {
  if (!n) return null;
  return (
    <span aria-hidden className={`grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[rgb(224_40_40)] px-1 text-[11px] leading-none font-bold text-white tabular-nums ${className}`}>
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function Bell({ place }: { place: "header" | "sidebar" }) {
  const { unread, setUnread, live, start } = useInbox();
  useEffect(start, [start]);
  const [list, setList] = useState<ShownNotice[] | null>(null);
  const load = () =>
    void loadNotices().then(({ notices, unread: n }) => {
      setList(notices);
      setUnread(() => n);
    });
  // Lo que llegó en vivo después de cargar la lista va arriba
  const shown = list && [...live.filter((l) => !list.some((x) => x.id === l.id)), ...list].slice(0, 20);
  const markOne = (id: number) => setList((l) => l?.map((x) => (x.id === id ? { ...x, read: true } : x)) ?? l);
  const markAll = () => {
    setList((l) => l?.map((x) => ({ ...x, read: true })) ?? l);
    setUnread(() => 0);
    void readNotices();
  };
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) load(); }}>
      {place === "header" ? (
        <PopoverTrigger
          aria-label={label(unread)}
          className="relative inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground data-popup-open:bg-foreground/5"
        >
          <BellIcon className="size-[18px]" aria-hidden />
          <Count n={unread} className="absolute -end-0.5 -top-0.5" />
        </PopoverTrigger>
      ) : (
        <PopoverTrigger
          render={<SidebarMenuButton tooltip="Notificaciones" aria-label={label(unread)} className="relative font-semibold text-muted-foreground data-popup-open:bg-sidebar-accent" />}
        >
          <BellIcon aria-hidden />
          {/* «Notificaciones» no cabe junto al número en los 170 px de la barra */}
          <span>Avisos</span>
        </PopoverTrigger>
      )}
      {/* En la barra el número va fuera del botón (que recorta lo que sobresale): SidebarMenuBadge abierta y, contraída
          (shadcn esconde la insignia), un punto sobre el ícono */}
      {place === "sidebar" && unread > 0 && (
        <>
          <SidebarMenuBadge aria-hidden className="rounded-full bg-[rgb(224_40_40)] font-bold text-white!">{unread > 99 ? "99+" : unread}</SidebarMenuBadge>
          <span aria-hidden className="pointer-events-none absolute end-1 top-1 hidden size-2 rounded-full bg-[rgb(224_40_40)] ring-2 ring-sidebar group-data-[collapsible=icon]:block" />
        </>
      )}
      <PopoverContent
        side={place === "header" ? "bottom" : "right"}
        align={place === "header" ? "end" : "end"}
        sideOffset={place === "header" ? 10 : 19}
        className="w-[min(380px,calc(100vw-1.5rem))] gap-0 overflow-hidden rounded-2xl p-0"
      >
        <div className="flex items-center gap-3 border-b border-(--border) px-4 py-3">
          <p className="font-semibold">Notificaciones</p>
          {unread > 0 && (
            <button type="button" onClick={markAll} className="ms-auto text-xs font-medium text-muted-foreground hover:text-foreground">
              Marcar todo como leído
            </button>
          )}
        </div>
        <div className="max-h-[min(420px,60vh)] overflow-y-auto">
          {shown === null ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">Cargando…</p>
          ) : shown.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">No tienes avisos. Aquí llegan los seguidores nuevos, los amigos y los retos.</p>
          ) : (
            <ul className="divide-y divide-(--border)">
              {shown.map((n) => <NoticeItem key={n.id} notice={n} onRead={markOne} onOpen={() => setOpen(false)} />)}
            </ul>
          )}
        </div>
        <Link href="/notifications" onClick={() => setOpen(false)} className="block border-t border-(--border) py-2.5 text-center text-sm font-semibold hover:bg-foreground/5">
          Ver todas
        </Link>
      </PopoverContent>
    </Popover>
  );
}
