"use client";
// /notifications: todos los avisos, del más nuevo al más viejo, con «Marcar todo como leído» y «Cargar más».
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { loadNotices, readNotices } from "./actions";
import { useInbox } from "./inbox";
import { NoticeItem, type ShownNotice } from "./notice-item";

export function NoticeList({ initial, page }: { initial: ShownNotice[]; page: number }) {
  const { live, setUnread } = useInbox();
  const [list, setList] = useState(initial);
  const [more, setMore] = useState(initial.length === page);
  const [pending, start] = useTransition();
  const shown: ShownNotice[] = [...live.filter((l) => !list.some((x) => x.id === l.id) && l.id > (list[0]?.id ?? 0)), ...list];
  const markOne = (id: number) => setList((l) => l.map((x) => (x.id === id ? { ...x, read: true } : x)));
  const anyUnread = shown.some((n) => !n.read);
  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Seguidores nuevos, amigos y retos. Solo en el sitio: no mandamos correos.</p>
        {anyUnread && (
          <Button variant="outline" size="sm" onClick={() => { setList((l) => l.map((x) => ({ ...x, read: true }))); setUnread(() => 0); void readNotices(); }}>
            Marcar todo como leído
          </Button>
        )}
      </div>
      {shown.length === 0 ? (
        <p className="rounded-2xl px-4 py-12 text-center text-sm text-muted-foreground ring-1 ring-(--border)">No tienes avisos todavía.</p>
      ) : (
        <ul className="divide-y divide-(--border) overflow-hidden rounded-2xl ring-1 ring-(--border)">
          {shown.map((n) => <NoticeItem key={n.id} notice={n} onRead={markOne} />)}
        </ul>
      )}
      {more && (
        <div className="mt-4 text-center">
          <Button variant="outline" disabled={pending} onClick={() => start(async () => {
            const { notices } = await loadNotices(list.at(-1)?.id);
            setList((l) => [...l, ...notices]);
            setMore(notices.length === 20);
          })}>
            Cargar más
          </Button>
        </div>
      )}
    </>
  );
}
