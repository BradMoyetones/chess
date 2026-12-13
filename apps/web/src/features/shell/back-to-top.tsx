"use client";
// Volver arriba: botón de vidrio en la esquina. Aparece al bajar 400 px. Se pone una vez por página.
// En la landing Lenis cede el paso al scroll nativo, así que el mismo scrollTo sirve con y sin él.
import { ArrowUp } from "lucide-react";
import { useSyncExternalStore } from "react";
import { cn } from "cn";

const subscribe = (notify: () => void) => {
  addEventListener("scroll", notify, { passive: true });
  addEventListener("resize", notify);
  return () => {
    removeEventListener("scroll", notify);
    removeEventListener("resize", notify);
  };
};

export function BackToTop() {
  const shown = useSyncExternalStore(subscribe, () => scrollY > 400, () => false);
  return (
    <button
      type="button"
      aria-label="Volver arriba"
      title="Volver arriba"
      inert={!shown}
      onClick={() => {
        scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
        // El botón se esconde: el teclado sigue desde el principio de la página
        document.querySelector<HTMLElement>("header a")?.focus({ preventScroll: true });
      }}
      className={cn(
        "fixed end-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-200 inline-flex size-11 items-center justify-center rounded-xl bg-(--glass) text-foreground shadow-[var(--glass-edge),var(--glass-shadow)] backdrop-blur-xl transition duration-300 ease-out hover:bg-background active:scale-[0.97] motion-reduce:transition-none sm:end-6 sm:bottom-6",
        !shown && "pointer-events-none translate-y-3 opacity-0",
      )}
    >
      <ArrowUp className="size-[18px]" aria-hidden />
    </button>
  );
}
