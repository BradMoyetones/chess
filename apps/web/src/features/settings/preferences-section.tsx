"use client";
// Ajustes: una sección por pestaña de SETTINGS (Tablero, Jugar, Análisis), con vista previa en vivo. Son los mismos
// controles del engranaje del tablero: sumar un tema o un ajuste no toca esta pantalla.
import { positionOf, START_FEN } from "@chess-fw/core";
import { ChessBoard } from "@/features/board/chess-board";
import { SettingsFields } from "@/features/preferences/fields";
import { TABS, type Tab } from "@/features/preferences/preferences";
import { usePreferences } from "@/features/preferences/provider";
import { SectionHeader } from "./ui";

const START = positionOf(START_FEN);
const DESCRIPTIONS: Record<Tab, string> = {
  board: "Así se ven tus partidas, los puzzles y el análisis. Se guarda al elegir.",
  play: "Cómo mueves y qué se te pregunta durante una partida.",
  analysis: "Cuánto piensa el motor en el análisis.",
};

export function PreferencesSection() {
  const { prefs } = usePreferences();
  return (
    <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex min-w-0 flex-col gap-12">
        {(Object.keys(TABS) as Tab[]).map((tab) => (
          <section key={tab}>
            <SectionHeader title={TABS[tab]} description={DESCRIPTIONS[tab]} />
            <SettingsFields tab={tab} />
          </section>
        ))}
      </div>
      <aside className="xl:sticky xl:top-10 xl:self-start" aria-label="Vista previa">
        <p className="mb-3 text-sm font-medium text-muted-foreground">Vista previa</p>
        <div className={prefs.coordinates === "outside" ? "ps-[4.2%] pb-[4.2%]" : ""}>
          <ChessBoard pieces={START.pieces} lastMove={{ from: "e2", to: "e4" }} shapes={[{ orig: "g1", dest: "f3", brush: "Y" }, { orig: "d7", brush: "R" }]} />
        </div>
      </aside>
    </div>
  );
}
