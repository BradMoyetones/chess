"use server";
// Lo que pide la campana desde el navegador: los últimos avisos, cuántos sin leer y marcarlos como leídos.
import { getUser } from "@/features/auth/session";
import { getNotices, markRead, unreadCount, type NoticeRow } from "./notices";

export async function loadNotices(before?: number): Promise<{ notices: NoticeRow[]; unread: number }> {
  const user = await getUser();
  if (!user) return { notices: [], unread: 0 };
  const [notices, unread] = await Promise.all([getNotices(user.id, 20, before), unreadCount(user.id)]);
  return { notices, unread };
}

/** `id` = uno; sin `id`, todos («Marcar todo como leído») */
export async function readNotices(id?: number): Promise<void> {
  const user = await getUser();
  if (user) await markRead(user.id, typeof id === "number" ? id : undefined);
}

export async function countUnread(): Promise<number> {
  const user = await getUser();
  return user ? unreadCount(user.id) : 0;
}
