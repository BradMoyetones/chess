import type { Metadata } from "next";
import { pageMetadata, positionImage } from "@/features/seo/metadata";
import { PAGES } from "@/features/seo/pages";
import { Suspense } from "react";
import { AnalysisBoard } from "@/features/analysis/analysis-board";
import { getPreferences } from "@/features/preferences/get";
import { PreferencesProvider } from "@/features/preferences/provider";
import { AppShell } from "@/features/shell/app-shell";

// La imagen para compartir lleva la posición del enlace (?fen=); con ?pgn= o sin nada, la de la página
export async function generateMetadata({ searchParams }: PageProps<"/analysis">): Promise<Metadata> {
  const { fen } = await searchParams;
  return pageMetadata({ ...PAGES.analysis, image: positionImage("analysis", typeof fen === "string" ? fen : undefined) });
}

export default function AnalysisPage({ searchParams }: PageProps<"/analysis">) {
  return (
    <AppShell path="/analysis">
      <Suspense>
        <Board searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

async function Board({ searchParams }: Pick<PageProps<"/analysis">, "searchParams">) {
  const { pgn, fen } = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  // key: otro enlace (Analizar desde una partida o el editor) monta un análisis nuevo
  return (
    <PreferencesProvider initial={await getPreferences()}>
      <AnalysisBoard key={`${one(pgn)}|${one(fen)}`} pgn={one(pgn)} fen={one(fen)} />
    </PreferencesProvider>
  );
}
