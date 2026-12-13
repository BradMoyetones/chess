// Página de documento de Koma (docs.css: .doc, .doc-body, .doc-article, .doc-head) en Tailwind: header en su sitio,
// título y bajada con raya debajo, contenido y footer. `wide`: más ancho. `board`: título compacto, para que el
// tablero quepa entero en la ventana.
import type { ReactNode } from "react";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export function PageShell({ path, title, description, wide, board, children }: { path: string; title: string; description?: string; wide?: boolean; board?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader className="relative z-20" path={path} />
      <div className="mx-auto flex w-full max-w-[1120px] flex-1 justify-center px-4 pb-24">
        <main className={`min-w-0 flex-1 ${board ? "pt-6" : "pt-10"} ${wide || board ? "" : "max-w-[720px]"}`}>
          {board ? (
            <h1 className="mb-6 text-[28px] leading-[1.1] font-[750] tracking-[-0.035em] text-balance [font-stretch:108%]">{title}</h1>
          ) : (
            <header className="mb-8 border-b border-(--border) pb-8">
              <h1 className="mt-2 text-[36px] leading-[1.1] font-[750] tracking-[-0.035em] text-balance [font-stretch:108%] sm:text-[44px]">{title}</h1>
              {description && <p className="mt-3 text-lg leading-normal text-pretty text-muted-foreground">{description}</p>}
            </header>
          )}
          {children}
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}
