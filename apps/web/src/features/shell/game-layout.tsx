// El reparto de una vista de juego (medidas de chess.com): columna del tablero con barras de jugador arriba y abajo y,
// a la derecha, el panel del mismo alto. Los tamaños salen de las variables .game de globals.css.
import type { ReactNode } from "react";

export function GameLayout({ board, top, bottom, aside, panel, outside }: {
  board: ReactNode;
  /** Barras de jugador; sin ellas el tablero crece hasta casi todo el alto (puzzles, editor) */
  top?: ReactNode;
  bottom?: ReactNode;
  /** A la izquierda del tablero, 30 px: la barra de evaluación */
  aside?: ReactNode;
  panel: ReactNode;
  /** Coordenadas por fuera: se les deja sitio a la izquierda y abajo */
  outside?: boolean;
}) {
  const bars = !!(top || bottom);
  return (
    <main data-bars={bars} data-eval={!!aside} className="game flex flex-1 flex-col items-center gap-4 p-4 lg:h-dvh lg:flex-row lg:items-start lg:justify-center lg:overflow-hidden">
      <section aria-label="Tablero" className="flex w-[calc(var(--board)+var(--aside))] shrink-0 flex-col gap-2.5">
        {top && <div className="ms-(--aside) h-10">{top}</div>}
        <div className="flex gap-2">
          {aside && <div className="w-[30px] shrink-0">{aside}</div>}
          <div className={`w-(--board) ${outside ? "ps-[4.2%] pb-[4.2%]" : ""}`}>{board}</div>
        </div>
        {bottom && <div className="ms-(--aside) h-10">{bottom}</div>}
      </section>
      <div className="w-full max-w-[560px] lg:h-[calc(100dvh-32px)] lg:w-(--panel) lg:max-w-none">{panel}</div>
    </main>
  );
}
