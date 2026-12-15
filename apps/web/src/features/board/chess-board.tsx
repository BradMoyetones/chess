"use client";

import type { Playable } from "@chess-fw/board";
import { Board, type BoardProps } from "@chess-fw/react";
import { useEffect } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePreferences } from "@/features/preferences/provider";
import { animationFor, type TimeControl } from "@/features/preferences/preferences";
import { playSound, soundForMove } from "@/features/sound/sounds";
import { boardThemeOf, pieceSetOf } from "@/features/themes/catalog";

type Snapshot = { readonly path?: string; readonly premoves?: readonly unknown[]; readonly viewed: { readonly san: string | null; readonly end: unknown } };

/** El tablero de @chess-fw con los ajustes de quien visita (piezas, tablero, coordenadas, animación, cómo mover,
 *  sonidos…). Lo que llegue en props manda: el editor, por ejemplo, apaga los puntos de destino. Con `clock` (el ritmo
 *  de una partida en vivo) la animación se acorta y en bala desaparece. */
export function ChessBoard({ className, clock, ...props }: Omit<BoardProps, "pieceSet"> & { clock?: TimeControl | null }) {
  const { prefs } = usePreferences();
  // Debajo de lg, «Fuera» se dibuja dentro: el tablero va de borde a borde y el margen de las letras le quitaría sitio
  const mobile = useIsMobile();
  useMoveSounds(props.store, prefs.sound ? prefs.soundSet : null);
  return (
    <Board
      pieceSet={pieceSetOf(prefs.pieceSet)}
      theme={boardThemeOf(prefs.boardTheme)}
      coordinates={prefs.coordinates === "none" ? false : mobile ? "inside" : prefs.coordinates}
      animation={animationFor(prefs.animation, clock)}
      moveMethod={prefs.moveMethod}
      showDests={prefs.showDests}
      showLastMove={prefs.highlightLastMove}
      autoQueen={prefs.autoQueen}
      // Soltar una pieza donde no puede ir (también la tuya fuera de turno sin premoves) suena a jugada ilegal
      onIllegal={() => prefs.sound && playSound(prefs.soundSet, "illegal")}
      className={className ?? "w-full"}
      {...props}
    />
  );
}

// Suena cada vez que la posición avanza (jugada propia, del rival o navegando hacia delante); al retroceder, nada. Si la
// posición termina la partida (mate, ahogado…), suena también el fin, como en chess.com. Dejar un premove tiene el suyo.
function useMoveSounds(store: Playable | undefined, set: string | null) {
  useEffect(() => {
    if (!store || !set) return;
    let path: string | null = null; // la primera llamada (al suscribirse) solo anota dónde está
    let premoves = 0;
    return store.subscribe((s) => {
      const snap = s as Snapshot;
      const queued = snap.premoves?.length ?? 0;
      if (path !== null && queued > premoves) playSound(set, "premove");
      premoves = queued;
      const next = snap.path ?? "";
      const forward = path !== null && next.length > path.length && next.startsWith(path);
      path = next;
      if (!forward || !snap.viewed.san) return;
      playSound(set, soundForMove(snap.viewed.san));
      if (snap.viewed.end) playSound(set, "game-end");
    });
  }, [store, set]);
}
