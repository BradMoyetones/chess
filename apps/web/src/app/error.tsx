"use client";
// Un error al mostrar una página. Va dentro del layout raíz (tema y avisos), sin la barra lateral: esa se arma en el
// servidor y un límite de error tiene que ser de cliente.
import Link from "next/link";
import { useEffect } from "react";
import { btn } from "@/features/shell/panel";

export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;
  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col items-center justify-center gap-3 px-4 py-16 text-center">
      <title>Algo salió mal · Chess</title>
      <h1 className="text-[28px] leading-[1.15] font-[750] tracking-[-0.03em] [font-stretch:108%]">Algo salió mal</h1>
      <p className="text-muted-foreground">No pudimos mostrar esta página. Vuelve a intentarlo; si sigue fallando, prueba en un rato.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={retry} className={btn.primary}>Reintentar</button>
        <Link href="/" className={btn.ghost}>Ir a la portada</Link>
      </div>
      {digest && <p className="mt-2 text-xs text-muted-foreground">Código: {digest}</p>}
    </main>
  );
}
