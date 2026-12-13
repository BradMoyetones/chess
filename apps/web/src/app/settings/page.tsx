import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/features/auth/session";
import { getProfile } from "@/features/profile/profiles";
import { LookSection } from "@/features/settings/look-section";
import { PageShell } from "@/features/shell/page-shell";
import { getLook } from "@/features/themes/look";

export const metadata: Metadata = { title: "Ajustes", robots: { index: false, follow: false } };

export default function SettingsPage() {
  return (
    <PageShell path="/settings" title="Ajustes" description="Tu cuenta de Chess.">
      <Suspense>
        <Settings />
      </Suspense>
    </PageShell>
  );
}

async function Settings() {
  const user = await requireUser("/settings");
  if (!(await getProfile(user.id))) redirect("/signup");
  return <LookSection initial={await getLook()} />;
}
