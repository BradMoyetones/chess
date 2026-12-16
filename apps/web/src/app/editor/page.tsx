import type { Metadata } from "next";
import { pageMetadata, positionImage } from "@/features/seo/metadata";
import { PAGES } from "@/features/seo/pages";
import { Suspense } from "react";
import { PositionEditor } from "@/features/editor/position-editor";
import { getPreferences } from "@/features/preferences/get";
import { PreferencesProvider } from "@/features/preferences/provider";
import { AppShell } from "@/features/shell/app-shell";

export async function generateMetadata({ searchParams }: PageProps<"/editor">): Promise<Metadata> {
  const { fen } = await searchParams;
  return pageMetadata({ ...PAGES.editor, image: positionImage("editor", typeof fen === "string" ? fen : undefined) });
}

export default function EditorPage() {
  return (
    <AppShell path="/editor">
      <Suspense>
        <Editor />
      </Suspense>
    </AppShell>
  );
}

async function Editor() {
  return (
    <PreferencesProvider initial={await getPreferences()}>
      <PositionEditor />
    </PreferencesProvider>
  );
}
