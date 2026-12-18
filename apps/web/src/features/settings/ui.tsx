// Piezas comunes de las secciones de Ajustes (copiadas de Koma, features/settings/ui.tsx): un encabezado por sección y grupos de filas (texto a la izquierda,
// control a la derecha; en angosto, uno debajo del otro). Una sección = un fin; nada mezclado.
import type { ReactNode } from "react";
import { cn } from "cn";

export function SectionHeader({ title, description, tone }: { title: string; description: string; tone?: "danger" }) {
  return (
    <header className="mb-6">
      <h2 className={cn("text-xl font-semibold tracking-[-0.01em]", tone === "danger" && "text-destructive")}>{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </header>
  );
}

export function Group({ children, tone, className }: { children: ReactNode; tone?: "danger"; className?: string }) {
  return (
    <div className={cn("divide-y rounded-2xl ring-1", tone === "danger"
      ? "divide-destructive/20 bg-destructive/[0.03] ring-destructive/30"
      : "divide-(--border) bg-background ring-(--border)", className)}>
      {children}
    </div>
  );
}

export function Row({ title, description, children, stack }: { title: string; description?: ReactNode; children?: ReactNode; stack?: boolean }) {
  return (
    <div className={cn("flex flex-col gap-3 p-4 sm:p-5", !stack && "sm:flex-row sm:items-center sm:justify-between sm:gap-6")}>
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        {description && <div className="mt-0.5 text-sm text-muted-foreground">{description}</div>}
      </div>
      {children && <div className={cn("shrink-0", stack && "w-full")}>{children}</div>}
    </div>
  );
}

// after: el área táctil, 36 px de alto (el interruptor dibujado mide 24)
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className="relative h-6 w-11 shrink-0 rounded-full after:absolute after:-inset-1.5 bg-(--border) transition-colors disabled:opacity-50 aria-checked:bg-[#16a34a]">
      <span className={cn("absolute top-0.5 start-0.5 size-5 rounded-full bg-white shadow transition-transform", checked && "translate-x-5 rtl:-translate-x-5")} />
    </button>
  );
}

/** Elegir uno de pocos (idioma): botones juntos, como el periodo de la Analítica */
export function Choice<T extends string>({ value, options, label, onChange }: { value: T; options: Record<T, string>; label: string; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex w-fit rounded-[12px] bg-(--card-muted) p-1">
      {(Object.keys(options) as T[]).map((v) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => v !== value && onChange(v)}
          // after: la pulsación llega al borde del grupo, 36 px de alto (el botón dibujado mide 28)
          className="relative rounded-[9px] px-3 py-1 text-sm after:absolute after:inset-x-0 after:-inset-y-1 whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-background aria-pressed:font-medium aria-pressed:text-foreground aria-pressed:shadow-[var(--glass-edge)]">
          {options[v]}
        </button>
      ))}
    </div>
  );
}

/** Mensaje bajo un control: ok (verde), error (rojo) o neutro */
export function Note({ tone, children }: { tone?: "ok" | "error"; children: ReactNode }) {
  return (
    <p role="status" className={cn("mt-2 text-sm", tone === "ok" ? "text-[#15803d] dark:text-[#4ade80]" : tone === "error" ? "text-destructive" : "text-muted-foreground")}>
      {children}
    </p>
  );
}
