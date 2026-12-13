import type { Metadata } from "next";
import { SiteFooter } from "@/features/shell/site-footer";
import { SiteHeader } from "@/features/shell/site-header";
import { EXAMPLES, INSTALL, PACKAGES } from "@/features/docs/examples";

export const metadata: Metadata = { title: "Framework", description: "@chess-fw: el framework de ajedrez con el que está hecho este sitio. Vanilla, React, Svelte y Node." };

const pre = "overflow-x-auto rounded-2xl bg-(--card-muted) p-4 font-mono text-[13px] leading-relaxed";

// La documentación del framework (@chess-fw en npm, MIT). Este sitio está hecho con él.
export default function DocsPage() {
  return (
    <>
      <SiteHeader className="relative z-20" path="/docs" />
      <main className="mx-auto w-full max-w-[880px] px-4 py-12 sm:px-8">
        <h1 className="text-[40px] leading-[1.1] font-[750] tracking-[-0.035em] [font-stretch:108%]">@chess-fw</h1>
        <p className="mt-3 text-lg text-muted-foreground">
          El framework de ajedrez con el que está hecho este sitio: reglas, partidas, análisis, puzzles, tablero y motor. Un solo contrato de store sirve a
          vanilla, React, Svelte y Node. Código abierto (MIT) en{" "}
          <a href="https://github.com/BradMoyetones/chess" className="font-medium text-foreground underline underline-offset-4">GitHub</a>.
        </p>

        <h2 className="mt-12 mb-4 text-xl font-semibold">Instalar</h2>
        <pre className={pre}><code>{INSTALL}</code></pre>

        <h2 className="mt-12 mb-4 text-xl font-semibold">Paquetes</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {PACKAGES.map((p) => (
            <li key={p.name} className="rounded-2xl p-4 ring-1 ring-(--border)">
              <a href={`https://www.npmjs.com/package/${p.name}`} className="font-mono text-sm font-semibold hover:underline">{p.name}</a>
              <p className="mt-1 text-sm text-muted-foreground">{p.text}</p>
            </li>
          ))}
        </ul>

        <h2 className="mt-12 mb-2 text-xl font-semibold">El contrato</h2>
        <p className="text-muted-foreground">
          Cada modo (<code className="font-mono text-sm">createGame</code>, <code className="font-mono text-sm">createAnalysis</code>,{" "}
          <code className="font-mono text-sm">createPuzzle</code>, <code className="font-mono text-sm">createEditor</code>) es un store inmutable con{" "}
          <code className="font-mono text-sm">subscribe</code> y <code className="font-mono text-sm">getSnapshot</code>, más eventos para lo puntual
          (sonidos, animaciones, sockets). Encaja con <code className="font-mono text-sm">useSyncExternalStore</code> de React y con los stores de Svelte sin adaptadores.
        </p>

        {(Object.keys(EXAMPLES) as (keyof typeof EXAMPLES)[]).map((k) => (
          <section key={k} aria-labelledby={`ex-${k}`}>
            <h2 id={`ex-${k}`} className="mt-12 mb-4 text-xl font-semibold">{EXAMPLES[k].label}</h2>
            <pre className={pre}><code>{EXAMPLES[k].code}</code></pre>
          </section>
        ))}
      </main>
      <SiteFooter />
    </>
  );
}
