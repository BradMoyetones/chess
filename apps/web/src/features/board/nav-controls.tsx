"use client";

import type { NavigateTarget } from "@chess-fw/core";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { useEffect } from "react";

const BTN = "inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-(--card-muted) text-foreground transition hover:bg-foreground/10 active:scale-[0.98]";

/** Primera, anterior, siguiente y última, también con ← → (Inicio y Fin) fuera de los campos de texto */
export function NavControls({ onNavigate }: { onNavigate: (to: NavigateTarget) => void }) {
  useEffect(() => {
    const keys: Record<string, NavigateTarget> = { ArrowLeft: "prev", ArrowRight: "next", Home: "first", End: "last" };
    const onKey = (e: KeyboardEvent) => {
      const to = keys[e.key];
      if (!to || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      onNavigate(to);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [onNavigate]);
  return (
    <div className="flex gap-2">
      <button type="button" aria-label="Primera jugada" className={BTN} onClick={() => onNavigate("first")}><ChevronsLeft className="size-5" /></button>
      <button type="button" aria-label="Anterior" className={BTN} onClick={() => onNavigate("prev")}><ChevronLeft className="size-5" /></button>
      <button type="button" aria-label="Siguiente" className={BTN} onClick={() => onNavigate("next")}><ChevronRight className="size-5" /></button>
      <button type="button" aria-label="Última jugada" className={BTN} onClick={() => onNavigate("last")}><ChevronsRight className="size-5" /></button>
    </div>
  );
}
