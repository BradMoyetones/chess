import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/features/auth/session";
import { getPreferences } from "@/features/preferences/get";
import { PreferencesProvider } from "@/features/preferences/provider";
import { getProfile } from "@/features/profile/profiles";
import { PreferencesSection } from "@/features/settings/preferences-section";
import { AppShell } from "@/features/shell/app-shell";

export const metadata: Metadata = { title: "Ajustes", robots: { index: false, follow: false } };

export default function SettingsPage() {
  return (
    <AppShell path="/settings">
      <main className="mx-auto w-full max-w-[1120px] px-4 py-10 sm:px-8">
        <h1 className="mb-8 text-[36px] leading-[1.1] font-[750] tracking-[-0.035em] [font-stretch:108%]">Ajustes</h1>
        <Suspense>
          <Settings />
        </Suspense>
      </main>
    </AppShell>
  );
}

async function Settings() {
  const user = await requireUser("/settings");
  if (!(await getProfile(user.id))) redirect("/signup");
  return (
    <PreferencesProvider initial={await getPreferences()}>
      <PreferencesSection />
    </PreferencesProvider>
  );
}
