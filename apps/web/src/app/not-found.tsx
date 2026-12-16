import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/features/shell/app-shell";
import { btn } from "@/features/shell/panel";

export const metadata: Metadata = { title: "Página no encontrada" };

// Rutas que no existen y notFound() de cualquier página (perfil, partida…). Next ya responde 404 y agrega noindex.
export default function NotFound() {
  return (
    <AppShell path="">
      <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col items-center justify-center gap-3 px-4 py-16 text-center">
        <p className="text-[64px] leading-none font-[780] tracking-[-0.04em] text-muted-foreground/50 [font-stretch:108%]">404</p>
        <h1 className="text-[28px] leading-[1.15] font-[750] tracking-[-0.03em] [font-stretch:108%]">Esta página no existe</h1>
        <p className="text-muted-foreground">Puede que el enlace esté mal escrito o que la partida o el perfil ya no estén.</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Link href="/play" className={btn.primary}>Jugar</Link>
          <Link href="/" className={btn.ghost}>Ir a la portada</Link>
        </div>
      </main>
    </AppShell>
  );
}
