// Pie de todas las páginas, como el de Koma: columnas y CHESS gigante desvanecido.
import Link from "next/link";
import { site } from "@/config/site";

export function SiteFooter() {
  const cols: { title: string; links: { label: string; href: string }[] }[] = [
    {
      title: "Jugar",
      links: [
        { label: "Jugar contra bots", href: "/play" },
        { label: "Puzzles", href: "/puzzles" },
        { label: "Análisis", href: "/analysis" },
        { label: "Editor", href: "/editor" },
      ],
    },
    {
      title: "Cuenta",
      links: [
        { label: "Crear cuenta", href: "/signup" },
        { label: "Entrar", href: "/login" },
        { label: "Ajustes", href: "/settings" },
      ],
    },
    {
      title: "Proyecto",
      links: [
        { label: "CraterCore", href: "https://cratercore.com" },
        { label: "Framework (@chess-fw)", href: "/docs" },
        { label: "Código del motor (Stockfish, GPL)", href: "https://github.com/nmrugg/stockfish.js" },
        { label: "Puzzles de Lichess (CC0)", href: "https://database.lichess.org/#puzzles" },
        { label: "Créditos de piezas", href: "/credits" },
      ],
    },
  ];
  return (
    <footer className="relative overflow-hidden border-t border-border px-4 pt-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.4fr_repeat(3,1fr)] md:gap-12">
          <div className="col-span-2 md:col-span-1">
            <p className="text-2xl font-extrabold tracking-[-0.04em]">{site.name}</p>
            <p className="mt-3 max-w-xs leading-relaxed text-muted-foreground">{site.description}</p>
          </div>
          {cols.map((c) => (
            <div key={c.title}>
              <p className="text-sm font-semibold">{c.title}</p>
              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                {c.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="inline-flex min-h-6 items-center transition-colors hover:text-foreground">{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-16 flex flex-col gap-2 border-t border-border pt-6 text-sm text-muted-foreground sm:flex-row sm:justify-between">
          <p>© 2026 {site.name}</p>
          <p>Hecho por CraterCore</p>
        </div>
      </div>
      {/* CHESS gigante, desvanecido hacia abajo */}
      <p
        aria-hidden
        className="pointer-events-none mt-6 mb-[-0.2em] text-center text-[27vw] leading-[0.8] font-extrabold tracking-[-0.06em] text-transparent select-none bg-linear-to-b from-foreground/[0.14] to-foreground/0 bg-clip-text"
      >
        {site.name.toUpperCase()}
      </p>
    </footer>
  );
}
