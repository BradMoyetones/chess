"use client";
// Menú de pantallas angostas: popover nativo (capa superior, Esc y toque afuera los pone el navegador), con el vidrio de la cabecera.
// Los grupos de nav.ts van en acordeón (<details> con el mismo name: abrir uno cierra el otro); el de la página actual, abierto.
import { ArrowUpRight, ChevronDown, Menu, X } from "lucide-react";
import Link from "next/link";
import { useRef, type ReactNode } from "react";
import { site } from "@/config/site";
import { cn } from "cn";
import { inEntry, menuItem, NAV } from "./nav";
import { NavIcon } from "./nav-icons";

const ID = "mobile-menu";
const icon = "inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground lg:hidden";

/** `children`: lo que depende de la sesión (entrar y crear cuenta; con sesión, nada: va en el menú del avatar) */
export function MobileMenu({ path, children }: { path?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <>
      <button type="button" popoverTarget={ID} aria-label="Abrir menú" title="Abrir menú" className={icon}>
        <Menu className="size-[18px]" aria-hidden />
      </button>
      {/* Se cierra al tocar un enlace, también el de un ancla de la misma página */}
      <div
        ref={ref}
        id={ID}
        popover="auto"
        onClick={(e) => (e.target as Element).closest("a") && ref.current?.hidePopover()}
        className="mobile-menu inset-x-3 top-3 max-h-[calc(100dvh-1.5rem)] w-auto flex-col overflow-y-auto rounded-2xl bg-(--glass) p-2 text-foreground shadow-(--glass-shadow) ring-1 ring-black/6 backdrop-blur-xl sm:inset-x-6 sm:top-4 lg:hidden dark:ring-white/10"
      >
        <div className="flex h-10 items-center justify-between">
          <span className="ms-2 text-xl font-extrabold tracking-[-0.04em] sm:ms-3">{site.name}</span>
          <button type="button" popoverTarget={ID} popoverTargetAction="hide" aria-label="Cerrar menú" title="Cerrar menú" className={icon}>
            <X className="size-[18px]" aria-hidden />
          </button>
        </div>
        <div className="mt-2 flex flex-col">
          {NAV.map((e) => (
            <details key={e.href} name="mobile-nav" open={inEntry(e, path)} className="group">
              <summary className={`${menuItem} flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden`}>
                <NavIcon name={e.icon} />
                {e.label}
                <ChevronDown className="ms-auto size-[18px] text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="mb-1 ms-11 flex flex-col">
                {e.items.map((l) => {
                  const cls = cn("flex items-center gap-1 rounded-xl px-3 py-2.5 text-[15px] font-medium text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground", l.separated && "mt-1 rounded-t-none border-t border-(--border) pt-3.5");
                  return l.external ? (
                    <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className={cls}>
                      {l.label}
                      <ArrowUpRight className="size-4" aria-hidden />
                    </a>
                  ) : (
                    <Link key={l.href} href={l.href} className={cls}>{l.label}</Link>
                  );
                })}
              </div>
            </details>
          ))}
        </div>
        <div className="flex flex-col">{children}</div>
      </div>
    </>
  );
}
