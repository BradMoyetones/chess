import type { Metadata } from "next";
import { Suspense } from "react";
import { PositionEditor } from "@/features/editor/position-editor";
import { getPreferences } from "@/features/preferences/get";
import { PreferencesProvider } from "@/features/preferences/provider";
import { AppShell } from "@/features/shell/app-shell";

export const metadata: Metadata = { title: "Editor", description: "Arma cualquier posición y analízala con Stockfish." };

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
