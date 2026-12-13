import type { Metadata } from "next";
import { Suspense } from "react";
import { AnalysisBoard } from "@/features/analysis/analysis-board";
import { PageShell } from "@/features/shell/page-shell";
import { getLook } from "@/features/themes/look";

export const metadata: Metadata = { title: "Análisis", description: "Analiza cualquier partida o posición con Stockfish 19." };

export default function AnalysisPage({ searchParams }: PageProps<"/analysis">) {
  return (
    <PageShell path="/analysis" title="Análisis" board>
      <Suspense>
        <Board searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

async function Board({ searchParams }: Pick<PageProps<"/analysis">, "searchParams">) {
  const { pgn, fen } = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  // key: otro enlace (Analizar desde una partida o el editor) monta un análisis nuevo
  return <AnalysisBoard key={`${one(pgn)}|${one(fen)}`} look={await getLook()} pgn={one(pgn)} fen={one(fen)} />;
}
