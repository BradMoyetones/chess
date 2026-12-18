// Landing de Chess con el patrón de la de Koma: header de vidrio fijo, hero con el remolino de piezas, cómo funciona,
// funciones en bento, CTA y el footer con CHESS gigante. Server Component: solo el remolino y el scroll corren en el navegador.
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { BotAvatar } from "@/features/bots/bot-avatar";
import { BOTS, type Bot } from "@/features/bots/bots";
import { BOARD_THEMES, DEFAULT_PIECE_SET, pieceSrc as setPieceSrc } from "@/features/themes/catalog";
import { BackToTop } from "@/features/shell/back-to-top";
import { SiteFooter } from "@/features/shell/site-footer";
import { reveal, SiteHeader } from "@/features/shell/site-header";
import { PieceVortex } from "./piece-vortex";
import { SmoothScroll } from "./smooth-scroll";

const pieceSrc = (c: "w" | "b", role: string) => setPieceSrc(DEFAULT_PIECE_SET, c, role);
const bot = (name: string) => BOTS.find((b) => b.name === name)!;

export function Landing() {
  return (
    // isolate: las capas de la landing (z-150 a z-300) quedan dentro de la página y los menús en portal (z-50) por encima
    <div className="relative isolate bg-background text-foreground">
      <SmoothScroll />
      <SiteHeader className="fixed inset-x-0 top-0 z-300" path="/" />
      <main>
        <Hero />
        <HowItWorks />
        <Features />
        <FinalCta />
      </main>
      <SiteFooter />
      <BackToTop />
    </div>
  );
}

const primaryBtn = "flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground transition hover:bg-primary/85 active:scale-[0.97]";
const ghostBtn = "flex h-11 shrink-0 items-center rounded-xl px-4 text-[15px] font-semibold text-muted-foreground transition-colors hover:text-foreground";

/** El campo de reserva de Koma, aquí con las dos entradas principales */
function Actions({ solid }: { solid?: boolean }) {
  return (
    <div className={`flex items-center gap-1 rounded-2xl p-1.5 shadow-(--glass-shadow) ring-1 ring-black/6 dark:ring-white/10 ${solid ? "bg-background" : "bg-(--glass) backdrop-blur-xl"}`}>
      {/* En un teléfono de 360 los dos no caben con la etiqueta larga */}
      <Link href="/puzzles" className={ghostBtn}>
        <span className="sm:hidden">Puzzles</span>
        <span className="max-sm:hidden">Resolver puzzles</span>
      </Link>
      <Link href="/play" className={primaryBtn}>
        Jugar contra un bot <ArrowRight className="size-4" />
      </Link>
    </div>
  );
}

function Hero() {
  return (
    <section className="relative flex min-h-svh items-center justify-center overflow-hidden px-4 pt-24 pb-16">
      <PieceVortex />
      {/* Bolsillo despejado detrás del texto: las baldosas nacen detrás y salen de él */}
      <div aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 z-150 h-140 w-[min(900px,110vw)] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(closest-side,var(--background)_55%,transparent)]" />
      <div className="relative z-200 flex w-full max-w-3xl flex-col items-center text-center">
        <span {...reveal(0)} className="reveal mb-6 rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
          Stockfish 19 en tu navegador
        </span>
        <h1 {...reveal(1)} className="reveal text-[clamp(44px,9vw,96px)] leading-[0.95] font-extrabold tracking-[-0.045em] text-balance">
          Juega, entrena y analiza.
        </h1>
        <p {...reveal(2)} className="reveal mt-6 max-w-xl text-[17px] leading-relaxed text-pretty text-muted-foreground sm:text-lg">
          Diez bots de 250 a 3200 de rating, puzzles de Lichess a tu nivel y análisis con Stockfish, sin instalar nada.
        </p>
        <div {...reveal(3)} className="reveal mt-10 flex w-full justify-center">
          <Actions />
        </div>
        <p {...reveal(4)} className="reveal mt-4 text-sm text-muted-foreground">Gratis. Entras con tu cuenta de Crater ID.</p>
      </div>
    </section>
  );
}

function SectionTitle({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">{eyebrow}</p>
      <h2 className="mt-3 text-[clamp(32px,5vw,52px)] leading-[1.02] font-extrabold tracking-[-0.04em] text-balance">{title}</h2>
      {children && <p className="mt-4 text-[17px] leading-relaxed text-pretty text-muted-foreground">{children}</p>}
    </div>
  );
}

const card = "min-w-0 rounded-[24px] bg-card p-6 shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/6 dark:ring-white/10 sm:p-8";

function HowItWorks() {
  const steps: { n: string; title: string; body: string; visual: ReactNode }[] = [
    {
      n: "01",
      title: "Elige tu nombre",
      body: "Entra con Crater ID y reserva el nombre con el que vas a jugar.",
      visual: (
        <span className="inline-flex max-w-full min-w-0 items-center gap-2 rounded-xl bg-muted px-3.5 py-2.5 text-sm">
          <span className="truncate text-muted-foreground">@</span>
          <span className="font-semibold">tu-nombre</span>
          <span aria-hidden className="ms-1 size-4 place-items-center rounded-full bg-emerald-500 text-[10px] text-white" style={{ display: "grid" }}>✓</span>
        </span>
      ),
    },
    {
      n: "02",
      title: "Elige rival",
      body: "Diez bots, desde quien recién aprende hasta quien no pierde nunca.",
      visual: (
        <span className="flex flex-wrap gap-2">
          {["Martin", "Laura", "Isabel", "Danya", "Stockfish Pro"].map((n) => <BotAvatar key={n} name={n} />)}
        </span>
      ),
    },
    {
      n: "03",
      title: "Analiza la partida",
      body: "Stockfish revisa cada jugada y te muestra las mejores alternativas.",
      visual: (
        <span className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">
          Analizar <ArrowRight className="size-4" />
        </span>
      ),
    },
  ];
  return (
    <section id="how-it-works" className="scroll-mt-24 px-4 py-20 sm:px-6 sm:py-24">
      <SectionTitle eyebrow="Cómo funciona" title="De cero a tu primera partida en un minuto" />
      <ol className="mx-auto mt-14 max-w-6xl gap-4 grid md:grid-cols-3">
        {steps.map((s) => (
          <li key={s.n} className={`${card} flex min-w-0 flex-col`}>
            <span className="font-mono text-sm text-muted-foreground">{s.n}</span>
            <h3 className="mt-3 text-2xl font-extrabold tracking-[-0.03em]">{s.title}</h3>
            <p className="mt-2 leading-relaxed text-muted-foreground">{s.body}</p>
            <div className="mt-8 flex min-h-12 min-w-0 items-end">{s.visual}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function MiniBot({ bot }: { bot: Bot }) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-[20px] bg-background p-4 ring-1 ring-black/6 dark:ring-white/10">
      <BotAvatar name={bot.name} />
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{bot.name}</p>
        <p className="truncate text-xs text-muted-foreground">{bot.rating}</p>
      </div>
      <span className="w-fit rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">Jugar</span>
    </div>
  );
}

function Features() {
  return (
    <section id="features" className="scroll-mt-24 px-4 py-20 sm:px-6 sm:py-24">
      <SectionTitle eyebrow="Funciones" title="Todo para mejorar, en un solo lugar">
        El motor corre en tu navegador: nada que instalar y nada que esperar.
      </SectionTitle>
      <div className="mx-auto mt-14 max-w-6xl gap-4 grid md:grid-cols-6">
        <article className={`${card} md:col-span-4`}>
          <h3 className="text-2xl font-extrabold tracking-[-0.03em]">Bots con personalidad</h3>
          <p className="mt-2 max-w-md leading-relaxed text-muted-foreground">
            Cada uno con su fuerza y su estilo. Empieza por Martin y sube hasta Stockfish Pro.
          </p>
          <div className="mt-8 gap-3 grid grid-cols-2 sm:grid-cols-3">
            <MiniBot bot={bot("Martin")} />
            <MiniBot bot={bot("Isabel")} />
            <div className="hidden sm:block">
              <MiniBot bot={bot("Stockfish Pro")} />
            </div>
          </div>
        </article>

        <article className={`${card} md:col-span-2`}>
          <h3 className="text-2xl font-extrabold tracking-[-0.03em]">Puzzles a tu nivel</h3>
          <p className="mt-2 leading-relaxed text-muted-foreground">Del banco abierto de Lichess, elegidos según tu rating.</p>
          <div aria-hidden className="mt-8 flex items-baseline gap-2">
            <span className="text-5xl font-extrabold tracking-[-0.04em]">1500</span>
            <span className="text-sm font-semibold text-emerald-500">+12</span>
          </div>
        </article>

        <article className={`${card} md:col-span-2`}>
          <h3 className="text-2xl font-extrabold tracking-[-0.03em]">Análisis</h3>
          <p className="mt-2 leading-relaxed text-muted-foreground">Barra de evaluación, mejores líneas y flechas en el tablero.</p>
          <div aria-hidden className="mt-8 flex h-12 items-center gap-3">
            <span className="flex h-full w-3 flex-col overflow-hidden rounded-full ring-1 ring-black/6 dark:ring-white/10">
              <span className="h-[35%] bg-neutral-800" />
              <span className="flex-1 bg-white" />
            </span>
            <span className="font-mono text-2xl font-semibold">+0,8</span>
          </div>
        </article>

        <article className={`${card} md:col-span-2`}>
          <h3 className="text-2xl font-extrabold tracking-[-0.03em]">Editor</h3>
          <p className="mt-2 leading-relaxed text-muted-foreground">Arma cualquier posición, cópiala en FEN o llévala al análisis.</p>
          <div aria-hidden className="mt-8 flex items-end gap-1">
            {["K", "Q", "R", "B", "N", "P"].map((role, i) => (
              <img key={role} src={pieceSrc(i % 2 ? "b" : "w", role)} alt="" className="size-10" />
            ))}
          </div>
        </article>

        <article className={`${card} md:col-span-2`}>
          <h3 className="text-2xl font-extrabold tracking-[-0.03em]">Tu tablero</h3>
          <p className="mt-2 leading-relaxed text-muted-foreground">Elige piezas y tablero; se guardan en tu cuenta.</p>
          <div aria-hidden className="mt-8 flex gap-2">
            {BOARD_THEMES.map((t) => (
              <span
                key={t.id}
                className="size-12 rounded-xl bg-cover ring-1 ring-black/6 dark:ring-white/10"
                style={
                  t.surface.kind === "image"
                    ? { backgroundImage: `url(${t.surface.src})` }
                    : { background: `conic-gradient(${t.surface.light} 25%, ${t.surface.dark} 0 50%, ${t.surface.light} 0 75%, ${t.surface.dark} 0) 0 0 / 50% 50%` }
                }
              />
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="px-4 py-20 sm:px-6 sm:py-24">
      <div className="mx-auto flex max-w-6xl flex-col items-center overflow-hidden rounded-4xl bg-primary px-6 py-20 text-center text-primary-foreground sm:py-28">
        <h2 className="max-w-3xl text-[clamp(36px,6vw,64px)] leading-none font-extrabold tracking-[-0.045em] text-balance">
          ¿Una partida?
        </h2>
        <p className="mt-5 max-w-lg text-[17px] text-primary-foreground/70">Martin te espera. O Stockfish Pro, si te atreves.</p>
        <div className="mt-10 flex w-full justify-center text-foreground">
          <Actions solid />
        </div>
      </div>
    </section>
  );
}
