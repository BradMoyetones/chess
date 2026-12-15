"use client";
// Ajustes → Tablero, Jugar o Análisis: los mismos controles del engranaje del tablero (sumar un tema o un ajuste no toca
// esta pantalla). Tablero lleva la vista previa en vivo al lado.
import { positionOf, START_FEN } from "@chess-fw/core";
import { ChessBoard } from "@/features/board/chess-board";
import { SettingsFields } from "@/features/preferences/fields";
import { ACCOUNT_TABS, TABS, type Tab } from "@/features/preferences/preferences";
import { usePreferences } from "@/features/preferences/provider";
import { SectionHeader } from "./ui";

const START = positionOf(START_FEN);
const DESCRIPTIONS: Record<Tab, string> = {
  board: "Así se ven tus partidas, los puzzles y el análisis. Se guarda al elegir.",
  play: "Cómo mueves y qué se te pregunta durante una partida.",
  analysis: "Cuánto piensa el motor en el análisis.",
  privacy: "Quién puede retarte.",
  notifications: "Qué avisos ves en la campana. Solo en el sitio: no mandamos correos.",
};

export function PreferencesSection({ tab }: { tab: Tab }) {
  const { prefs } = usePreferences();
  const fields = (
    <section className="min-w-0">
      <SectionHeader title={{ ...TABS, ...ACCOUNT_TABS }[tab]} description={DESCRIPTIONS[tab]} />
      <SettingsFields tab={tab} />
    </section>
  );
  if (tab !== "board") return <div className="max-w-2xl">{fields}</div>;
  return (
    <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_360px]">
      {fields}
      <aside className="xl:sticky xl:top-10 xl:self-start" aria-label="Vista previa">
        <p className="mb-3 text-sm font-medium text-muted-foreground">Vista previa</p>
        <div className={prefs.coordinates === "outside" ? "lg:ps-[4.2%] lg:pb-[4.2%]" : ""}>
          <ChessBoard pieces={START.pieces} lastMove={{ from: "e2", to: "e4" }} shapes={[{ orig: "g1", dest: "f3", brush: "Y" }, { orig: "d7", brush: "R" }]} />
        </div>
      </aside>
    </div>
  );
}
