"use client";
// Falló el layout raíz: esta página reemplaza todo el documento, así que trae su propio html, body y estilos. Sin el
// tema elegido en Ajustes: sigue el del sistema.
import "./globals.css";

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="es">
      <body className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-background px-4 text-center text-foreground" style={{ fontFamily: "system-ui, sans-serif" }}>
        <title>Algo salió mal · Chess</title>
        <h1 className="text-[28px] leading-[1.15] font-bold tracking-tight">Algo salió mal</h1>
        <p className="max-w-[46ch] text-muted-foreground">El sitio no pudo cargar. Vuelve a intentarlo en un momento.</p>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={retry} className="rounded-xl bg-primary px-4 py-2 font-semibold text-primary-foreground">Reintentar</button>
          <a href="/" className="rounded-xl bg-foreground/10 px-4 py-2 font-semibold">Ir a la portada</a>
        </div>
      </body>
    </html>
  );
}
