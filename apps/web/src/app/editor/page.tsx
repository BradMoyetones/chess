import type { Metadata } from "next";
import { Suspense } from "react";
import { PositionEditor } from "@/features/editor/position-editor";
import { PageShell } from "@/features/shell/page-shell";
import { getLook } from "@/features/themes/look";

export const metadata: Metadata = { title: "Editor", description: "Arma cualquier posición y analízala con Stockfish." };

export default function EditorPage() {
  return (
    <PageShell path="/editor" title="Editor" board>
      <Suspense>
        <Editor />
      </Suspense>
    </PageShell>
  );
}

async function Editor() {
  return <PositionEditor look={await getLook()} />;
}
