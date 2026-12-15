// El panel de una vista de juego (como el de chess.com): cabecera con ícono y título, cuerpo con scroll y las acciones
// principales fijas abajo.
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function Panel({ icon: Icon, title, children, footer }: { icon: LucideIcon; title: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section aria-label={title} className="flex h-full min-h-0 flex-col overflow-hidden rounded-[20px] bg-card shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/6 max-lg:rounded-none max-lg:border-y max-lg:border-(--border) max-lg:shadow-none max-lg:ring-0 dark:ring-white/10">
      <header className="flex h-12 shrink-0 items-center justify-center gap-2 border-b border-(--border) px-4">
        <Icon className="size-[18px] text-muted-foreground" aria-hidden />
        <h1 className="text-[15px] font-bold tracking-[-0.01em]">{title}</h1>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      {footer && <footer className="flex shrink-0 flex-col gap-2 border-t border-(--border) p-3">{footer}</footer>}
    </section>
  );
}

/** Botones del panel, del mismo alto en todas las vistas */
const base = "inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40";
export const btn = {
  primary: `${base} bg-primary text-primary-foreground hover:bg-primary/85`,
  big: `${base} h-12 bg-primary text-base text-primary-foreground hover:bg-primary/85`,
  ghost: `${base} bg-(--card-muted) text-foreground hover:bg-foreground/10`,
  /** Acción principal tras un error (Reintentar), en rojo como chess.com */
  danger: `${base} h-12 bg-[rgb(224_40_40)] text-base text-white hover:bg-[rgb(224_40_40)]/85`,
};
