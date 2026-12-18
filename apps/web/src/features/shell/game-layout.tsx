"use client";
// El reparto de una vista de juego (medidas de chess.com): columna del tablero con barras de jugador arriba y abajo y,
// a la derecha, el panel del mismo alto. Los tamaños salen de las variables .game de globals.css.
import { useState, type ReactNode } from "react";
import { BoardSettings } from "@/features/preferences/board-settings";
import { BarSlot, usePhoneLayout } from "./game-bar";

export function GameLayout({ board, top, bottom, aside, panel, outside, left }: {
  board: ReactNode;
  /** Barras de jugador; sin ellas el tablero crece hasta casi todo el alto (puzzles, editor) */
  top?: ReactNode;
  bottom?: ReactNode;
  /** A la izquierda del tablero, 22 px: la barra de evaluación */
  aside?: ReactNode;
  panel: ReactNode;
  /** Coordenadas por fuera: se les deja sitio a la izquierda y abajo */
  outside?: boolean;
  /** Columna a la izquierda del tablero, del alto del panel (el chat de partida, como lichess). Solo desde 1700 px: más
   *  angosto, achicaría el tablero (--left en globals.css) */
  left?: ReactNode;
}) {
  const bars = !!(top || bottom);
  const phone = usePhoneLayout();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <BarSlot.Provider value={phone ? slot : null}>
      <main data-bars={bars} data-eval={!!aside} data-left={!!left} className="game flex flex-1 flex-col items-center gap-4 pt-1 pb-4 has-[>[data-bar]:not(:empty)]:pb-0 lg:h-dvh lg:flex-row lg:items-start lg:justify-center lg:gap-8 lg:overflow-hidden lg:p-4 land:h-[calc(100dvh-56px)] land:flex-row land:items-start land:justify-center land:gap-6 land:overflow-hidden land:p-4">
        {left && <div className="hidden h-[calc(100dvh-32px)] w-(--left) shrink-0 min-[1700px]:block">{left}</div>}
        <section aria-label="Tablero" className={`relative flex w-[calc(var(--board)+var(--aside))] shrink-0 flex-col gap-2.5 ${bars ? "" : "max-lg:pt-7"}`}>
          {/* El engranaje fuera de la esquina de arriba a la derecha, en el hueco hacia el panel (como chess.com); en móvil,
              al final de la barra del rival (que le deja sitio, para no tapar el reloj) o, sin barras, en su propia línea.
              En el teléfono el tablero va de borde a borde: las barras llevan su propio margen */}
          <BoardSettings className={`absolute top-0 -end-7 max-lg:end-2 max-lg:z-10 ${bars ? "max-lg:top-2" : "max-lg:-top-0.5"}`} />
          {top && <div className="ms-(--aside) h-10 max-lg:ps-3 max-lg:pe-10">{top}</div>}
          <div className="flex gap-1.5">
            {aside && <div className="w-[22px] shrink-0">{aside}</div>}
            <div className={`w-(--board) ${outside ? "lg:ps-(--inset) lg:pb-(--inset)" : ""}`}>{board}</div>
          </div>
          {bottom && <div className="ms-(--aside) h-10 max-lg:px-3">{bottom}</div>}
        </section>
        <div className="w-full lg:h-[calc(100dvh-32px)] lg:w-(--panel) land:h-[calc(100dvh-88px)] land:w-(--panel)">{panel}</div>
        {/* La barra fija del teléfono (game-bar.tsx): el pie del panel la llena con un portal; vacía, no se ve */}
        {phone && (
          <div ref={setSlot} data-bar className="sticky bottom-0 z-20 -mt-4 grid w-full gap-2 border-t border-(--border) bg-card px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgb(0_0_0/0.1)] empty:hidden" />
        )}
      </main>
    </BarSlot.Provider>
  );
}
