import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUser } from "@/features/auth/session";
import { NoticeList } from "@/features/notifications/notice-list";
import { getNotices } from "@/features/notifications/notices";
import { AppShell } from "@/features/shell/app-shell";

export const metadata: Metadata = { title: "Notificaciones", robots: { index: false, follow: false } };

export default function NotificationsPage() {
  return (
    <AppShell path="/notifications">
      <main className="mx-auto w-full max-w-[720px] px-4 py-10 sm:px-8">
        <h1 className="mb-6 text-[36px] leading-[1.1] font-[750] tracking-[-0.035em] [font-stretch:108%]">Notificaciones</h1>
        <Suspense>
          <Notices />
        </Suspense>
      </main>
    </AppShell>
  );
}

const PAGE = 30;

async function Notices() {
  const user = await requireUser("/notifications");
  return <NoticeList initial={await getNotices(user.id, PAGE)} page={PAGE} />;
}
