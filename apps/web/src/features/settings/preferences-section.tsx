"use client";
// Ajustes → Tablero: piezas, tablero y coordenadas, con vista previa en vivo. Todo sale del catálogo
// (public/themes/catalog.json) y de preferences.ts: sumar un tema o un ajuste no toca esta pantalla.
import { positionOf, START_FEN } from "@chess-fw/core";
import Link from "next/link";
import { useState, useTransition } from "react";
import { ChessBoard } from "@/features/board/chess-board";
import { savePreferences } from "@/features/preferences/actions";
import { COORDINATES, type Preferences } from "@/features/preferences/preferences";
import { BOARD_THEMES, PIECE_SETS, pieceSrc } from "@/features/themes/catalog";
import { Choice, Group, Note, Row, SectionHeader } from "./ui";

const START = positionOf(START_FEN);
const tile = "flex flex-col items-center gap-2 rounded-xl p-2.5 ring-1 ring-(--border) transition hover:bg-foreground/5 aria-pressed:bg-foreground/[0.06] aria-pressed:ring-2 aria-pressed:ring-primary";

export function PreferencesSection({ initial }: { initial: Preferences }) {
  const [prefs, setPrefs] = useState(initial);
  const [error, setError] = useState(false);
  const [, startTransition] = useTransition();

  const change = (changes: Partial<Preferences>) => {
    const before = prefs;
    setPrefs({ ...prefs, ...changes });
    setError(false);
    startTransition(async () => {
      if ((await savePreferences(changes)).ok) return;
      setPrefs(before);
      setError(true);
    });
  };

  return (
    <div className="gap-10 grid xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0">
        <SectionHeader title="Tablero" description="Así se ven tus partidas, los puzzles y el análisis. Se guarda al elegir." />
        {error && <Note tone="error">No se pudo guardar. Inténtalo de nuevo.</Note>}
        <Group>
          <Row title="Piezas" description={<>Autores y licencias en <Link href="/credits" className="underline underline-offset-2 hover:text-foreground">Créditos</Link>.</>} stack>
            <div role="group" aria-label="Piezas" className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-2">
              {PIECE_SETS.map((set) => (
                <button key={set.id} type="button" aria-pressed={prefs.pieceSet === set.id} onClick={() => change({ pieceSet: set.id })} className={tile}>
                  <span className="flex">
                    {["wK", "bQ", "wN"].map((p) => (
                      <img key={p} src={pieceSrc(set.id, p[0] as "w" | "b", p[1]!)} alt="" className="size-8" />
                    ))}
                  </span>
                  <span className="w-full truncate text-center text-xs font-medium">{set.name}</span>
                </button>
              ))}
            </div>
          </Row>
          <Row title="Tablero" stack>
            <div role="group" aria-label="Tablero" className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-2">
              {BOARD_THEMES.map((t) => (
                <button key={t.id} type="button" aria-pressed={prefs.boardTheme === t.id} onClick={() => change({ boardTheme: t.id })} className={tile}>
                  <span
                    aria-hidden
                    className="size-14 rounded-md bg-cover"
                    style={
                      t.surface.kind === "colors"
                        ? { background: `repeating-conic-gradient(${t.surface.dark} 0 25%, ${t.surface.light} 0 50%) 0 0 / 50% 50%` }
                        : { backgroundImage: `url(${t.surface.kind === "image" ? t.surface.src : t.surface.light})` }
                    }
                  />
                  <span className="w-full truncate text-center text-xs font-medium">{t.name}</span>
                </button>
              ))}
            </div>
          </Row>
          <Row title="Coordenadas" description="Letras y números en dos bordes del tablero.">
            <Choice value={prefs.coordinates} options={COORDINATES} label="Coordenadas" onChange={(coordinates) => change({ coordinates })} />
          </Row>
        </Group>
      </div>
      <aside className="xl:sticky xl:top-10 xl:self-start" aria-label="Vista previa">
        <p className="mb-3 text-sm font-medium text-muted-foreground">Vista previa</p>
        <div className={prefs.coordinates === "outside" ? "ps-[4.2%] pb-[4.2%]" : ""}>
          <ChessBoard prefs={prefs} pieces={START.pieces} lastMove={{ from: "e2", to: "e4" }} shapes={[{ orig: "g1", dest: "f3", brush: "Y" }, { orig: "d7", brush: "R" }]} />
        </div>
      </aside>
    </div>
  );
}
