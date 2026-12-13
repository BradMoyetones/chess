"use client";
// Menú de pantallas angostas: popover nativo (capa superior, Esc y toque afuera los pone el navegador), con el vidrio de la cabecera.
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useRef, type ReactNode } from "react";
import { site } from "@/config/site";
import { menuItem } from "./nav";

const ID = "mobile-menu";
const icon = "inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground lg:hidden";

/** `children`: lo que depende de la sesión (entrar y crear, o ajustes y salir) */
export function MobileMenu({ links, children }: { links: { href: string; label: string; current: boolean }[]; children: ReactNode }) {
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
        className="mobile-menu inset-x-3 top-3 w-auto flex-col rounded-2xl bg-(--glass) p-2 text-foreground shadow-(--glass-shadow) ring-1 ring-black/6 backdrop-blur-xl sm:inset-x-6 sm:top-4 lg:hidden dark:ring-white/10"
      >
        <div className="flex h-10 items-center justify-between">
          <span className="ms-2 text-xl font-extrabold tracking-[-0.04em] sm:ms-3">{site.name}</span>
          <button type="button" popoverTarget={ID} popoverTargetAction="hide" aria-label="Cerrar menú" title="Cerrar menú" className={icon}>
            <X className="size-[18px]" aria-hidden />
          </button>
        </div>
        <div className="mt-2 flex flex-col">
          {links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={l.current ? "page" : undefined} className={menuItem}>{l.label}</Link>
          ))}
        </div>
        <div className="flex flex-col">{children}</div>
      </div>
    </>
  );
}
