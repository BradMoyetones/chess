"use client";
// La barra de las vistas de juego en el teléfono (debajo de lg y en vertical), como chess.com: una fila de 44 px pegada
// al fondo con position: sticky que flota mientras su sitio queda abajo y se acomoda al final de la página cuando
// llegas, sin JavaScript. GameLayout pone el hueco al final de main (sticky no sale de su contenedor y el panel tiene
// overflow-hidden) y el pie del panel manda ahí su `bar` con un portal. En escritorio y en horizontal no cambia nada.
import type { NavigateTarget } from "@chess-fw/core";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, type LucideIcon } from "lucide-react";
import { createContext, useContext, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { useNavKeys } from "@/features/board/nav-controls";

/** El reparto de teléfono: debajo de lg, salvo en horizontal con poca altura (la variante land de globals.css) */
const PHONE = "(max-width: 1023.98px) and (orientation: portrait), (max-width: 1023.98px) and (min-height: 601px)";
export function usePhoneLayout(): boolean {
  return useSyncExternalStore(
    (fn) => {
      const m = matchMedia(PHONE);
      m.addEventListener("change", fn);
      return () => m.removeEventListener("change", fn);
    },
    () => matchMedia(PHONE).matches,
    () => false,
  );
}

/** El hueco de la barra al final de main; null fuera del teléfono */
export const BarSlot = createContext<HTMLElement | null>(null);

/** El pie del panel: en el teléfono, `bar` va a la barra fija y en el panel queda `inline` (las flechas al terminar) */
export function PanelFooter({ footer, bar, inline }: { footer?: ReactNode; bar?: ReactNode; inline?: ReactNode }) {
  const slot = useContext(BarSlot);
  const phone = !!slot && bar !== undefined;
  const shown = phone ? inline : footer;
  return (
    <>
      {phone && createPortal(bar, slot)}
      {shown && <footer className="flex shrink-0 flex-col gap-2 border-t border-(--border) p-3">{shown}</footer>}
    </>
  );
}

/** Lo mismo en el pie del panel y en la barra del teléfono (una sola acción, como «Buscar partida») */
export const inBar = (node: ReactNode) => ({ footer: node, bar: node });

/** Botón de icono de la fila: 44 px (los de chess.com miden 48) y el nombre en aria-label */
export function BarIcon({ label, icon: Icon, children, ...props }: { label: string; icon?: LucideIcon } & ComponentProps<typeof Button>) {
  return (
    <Button variant="secondary" size="icon-lg" aria-label={label} title={label} className="flex-1" {...props}>
      {Icon ? <Icon className="size-5" aria-hidden /> : children}
    </Button>
  );
}

/** Anterior, siguiente y jugada actual (con `first`, también la primera). `behind`: se está viendo una jugada vieja y
 *  «Jugada actual» se resalta para volver */
export function BarNav({ onNavigate, first, behind }: { onNavigate: (to: NavigateTarget) => void; first?: boolean; behind?: boolean }) {
  useNavKeys(onNavigate);
  return (
    <>
      {first && <BarIcon label="Primera jugada" icon={ChevronsLeft} onClick={() => onNavigate("first")} />}
      <BarIcon label="Anterior" icon={ChevronLeft} onClick={() => onNavigate("prev")} />
      <BarIcon label="Siguiente" icon={ChevronRight} onClick={() => onNavigate("next")} />
      <BarIcon label="Jugada actual" icon={ChevronsRight} variant={behind ? "default" : "secondary"} onClick={() => onNavigate("last")} />
    </>
  );
}

export const BarSeparator = () => <span aria-hidden className="mx-0.5 w-px self-stretch bg-(--border)" />;

/** La fila de 44 px */
export const BarRow = ({ children }: { children: ReactNode }) => <div className="flex items-center gap-1.5">{children}</div>;

/** La línea de aviso encima de la fila, con sus botones a la derecha */
export function BarNotice({ children, actions, error }: { children: ReactNode; actions?: ReactNode; error?: boolean }) {
  return (
    <div role={error || actions ? "alert" : "status"} className={`flex min-h-9 items-center gap-2 ps-1 text-sm font-semibold ${error ? "text-destructive" : ""}`}>
      <p className="min-w-0 flex-1">{children}</p>
      {actions}
    </div>
  );
}
