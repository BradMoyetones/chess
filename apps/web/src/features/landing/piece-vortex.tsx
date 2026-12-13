"use client";
// Remolino de piezas del hero (el de Koma, con piezas en vez de redes). Replica la estructura del hero de getartcraft.com (storytold/artcraft-services,
// hero-galaxy.tsx, variante "apps"), reimplementada desde cero en SVG + DOM, sin WebGL:
// - espiral de Arquímedes (r = b·θ) con 6 brazos (3 en móvil); cada baldosa viaja por su brazo desde el centro,
//   pequeña y borrosa, hasta salir de la pantalla, siempre derecha;
// - debajo, el "plano": la guía de cada brazo (línea fina continua), ticks radiales en su mitad exterior y un círculo
//   de construcción punteado;
// - sobre cada guía viajan dos cometas de color hacia afuera (cabeza nítida, cola larga), con el tono rotado por brazo;
// - todo gira lento; el scroll empuja la cinta (y la devuelve al subir); cada red aparece una sola vez;
// - entrada (como su intro): el plano se dibuja, una onda sale del centro y cada baldosa aparece y se enfoca cuando
//   la onda la alcanza, deslizándose el último tramo; la cinta arranca a 3× y frena. Cualquier gesto la acelera ×4.
import { useEffect, useRef } from "react";
import { PIECE_SETS } from "@/features/themes/catalog";

const ROLES = ["K", "Q", "R", "B", "N", "P"] as const;
// Las piezas de los dos primeros sets del catálogo, blancas y negras alternadas: 24, cada una una sola vez en escena
// (Koma pone 20 en escritorio)
const PIECES = ROLES.flatMap((role) =>
  PIECE_SETS.slice(0, 2).flatMap((set) => (["w", "b"] as const).map((c) => ({ id: `${set.id}-${c}${role}`, src: set.url.replace("{c}", c).replace("{Role}", role) }))),
);

/** Perfiles (valores por defecto de ArtCraft; el móvil tiene brazos más rectos y menos baldosas) */
const DESKTOP = { arms: 6, turns: 1.05, reach: 0.7, birth: 0.08, tiles: 20 };
const MOBILE = { arms: 3, turns: 0.7, reach: 0.8, birth: 0.1, tiles: 9 };
const JOURNEYS_PER_S = 0.57 / 60; // viajes completos por segundo sin tocar nada
const SCRUB_PER_PX = 0.2 / 1000; // viajes por píxel de scroll
const SPIN_DEG_PER_S = -50 / 60;
const DESYNC = 0.76; // desfase entre brazos, en huecos: nunca forman anillos
const TICKS_PER_ARM = 16;
const TICK_LEN = 12;
const CIRCLE = 0.56; // radio del círculo de construcción, fracción del alcance
const COMETS = 2; // por brazo
const COMET_SPEED = 0.11; // vueltas de la guía por segundo
const COMET_HUE = 214; // azul de acento; cada brazo rota el tono
const COMET_HUE_STEP = 0.35 * 360;

/** Entrada (segundos desde que se monta) */
const PLAN_AT = 0.1, PLAN_DUR = 1.2; // el plano se dibuja
const CARDS_AT = 0.35, WAVE_DUR = 4; // la onda de revelado cruza todo el remolino
const WAVE_BAND = 220; // px: franja donde una baldosa pasa de invisible y borrosa a nítida
const ROLL = 0.12; // tramo del viaje que recorren mientras la onda las descubre
const BURST = 3, BURST_DUR = 2.5; // la cinta llega rápido y frena hasta su deriva
const FAST_FORWARD = 4; // con cualquier gesto del visitante la entrada se acelera, nunca salta

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (x: number) => 1 - (1 - x) ** 3;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

interface Layout {
  w: number;
  h: number;
  arms: number;
  count: number;
  b: number;
  thetaBirth: number;
  thetaExit: number;
}

export function PieceVortex() {
  const stage = useRef<HTMLDivElement>(null);
  const plan = useRef<SVGGElement>(null);

  useEffect(() => {
    const el = stage.current;
    const g = plan.current;
    if (!el || !g) return;
    const tiles = [...el.querySelectorAll<HTMLElement>("[data-tile]")];
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const svg = "http://www.w3.org/2000/svg";
    let frame = 0;
    // Reloj propio: la entrada avanza más rápido si el visitante hace algo; la cinta acumula su recorrido
    let last = 0, intro = still ? 99 : 0, rate = 1, idle = 0, time = 0;
    const hurry = () => (rate = FAST_FORWARD);
    const gestures = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    gestures.forEach((e) => addEventListener(e, hurry, { once: true, passive: true }));
    let L: Layout;
    let comets: SVGPathElement[] = [];
    /** Trazo fino del plano, en el color del texto (sigue el tema) */
    const line = (e: SVGElement, alpha: number, width: number) => {
      e.setAttribute("stroke", "currentColor");
      e.setAttribute("stroke-opacity", String(alpha));
      e.setAttribute("stroke-width", String(width));
      e.setAttribute("fill", "none");
    };

    const measure = () => {
      const { width: w, height: h } = el.getBoundingClientRect();
      const p = w < 640 ? MOBILE : DESKTOP;
      const half = Math.hypot(w, h) / 2;
      const thetaMax = p.turns * Math.PI * 2;
      const reach = p.reach * half;
      const b = reach / thetaMax;
      const tile = w < 640 ? 48 : 72;
      L = {
        w, h, arms: p.arms, b,
        count: Math.min(p.tiles, tiles.length),
        thetaBirth: p.birth * thetaMax,
        thetaExit: (half + tile * 1.5) / b, // salen del todo antes de volver a empezar
      };
      tiles.forEach((t, i) => (t.style.visibility = i < L.count ? "" : "hidden"));

      // El plano: guías (desde un poco antes del nacimiento hasta pasada la salida), ticks y círculo
      g.replaceChildren();
      comets = [];
      const from = L.thetaBirth * 0.3;
      for (let j = 0; j < L.arms; j++) {
        const phase = (j / L.arms) * Math.PI * 2;
        const pts: string[] = [];
        for (let k = 0; k <= 160; k++) {
          const th = from + (k / 160) * (L.thetaExit - from);
          const r = b * th;
          pts.push(`${(r * Math.cos(th + phase)).toFixed(1)},${(r * Math.sin(th + phase)).toFixed(1)}`);
        }
        const d = `M${pts.join("L")}`;
        const guide = document.createElementNS(svg, "path");
        guide.setAttribute("d", d);
        line(guide, 0.13, 1);
        g.append(guide);
        // Cometa: cola larga y tenue + cabeza corta y brillante, en el color del brazo
        const color = `hsl(${(COMET_HUE + j * COMET_HUE_STEP) % 360} 88% 55%)`;
        for (const [len, width, alpha] of [[0.09, 2.4, 0.35], [0.022, 3.2, 0.95]] as const) {
          const c = document.createElementNS(svg, "path");
          c.setAttribute("d", d);
          c.setAttribute("pathLength", "1");
          c.setAttribute("stroke", color);
          c.setAttribute("stroke-width", String(width));
          c.setAttribute("stroke-opacity", String(alpha));
          c.setAttribute("stroke-linecap", "round");
          c.setAttribute("fill", "none");
          c.setAttribute("stroke-dasharray", `${len} ${1 / COMETS - len}`);
          c.dataset.arm = String(j);
          g.append(c);
          comets.push(c);
        }
        // Ticks radiales sobre la mitad exterior del brazo
        for (let k = 0; k < TICKS_PER_ARM; k++) {
          const th = thetaMax * (0.45 + (0.55 * (k + 0.5)) / TICKS_PER_ARM);
          const r = b * th;
          const ux = Math.cos(th + phase), uy = Math.sin(th + phase);
          const tick = document.createElementNS(svg, "line");
          tick.setAttribute("x1", String((r - TICK_LEN / 2) * ux));
          tick.setAttribute("y1", String((r - TICK_LEN / 2) * uy));
          tick.setAttribute("x2", String((r + TICK_LEN / 2) * ux));
          tick.setAttribute("y2", String((r + TICK_LEN / 2) * uy));
          line(tick, 0.2, 1);
          g.append(tick);
        }
      }
      // Centrado desde ya: si no, el primer cuadro pinta el plano en la esquina antes de que draw() lo mueva
      g.setAttribute("transform", `translate(${w / 2} ${h / 2})`);
      const circle = document.createElementNS(svg, "circle");
      circle.setAttribute("r", String(reach * CIRCLE));
      line(circle, 0.16, 1);
      circle.setAttribute("stroke-dasharray", "3 7");
      g.append(circle);
    };

    const draw = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (!still) {
        intro += dt * rate;
        time += dt;
        const burst = 1 + (BURST - 1) * (1 - easeOut(clamp01((intro - CARDS_AT) / BURST_DUR)));
        idle += dt * JOURNEYS_PER_S * burst;
      }
      const wave = easeOut(clamp01((intro - CARDS_AT) / WAVE_DUR));
      const spin = (time * SPIN_DEG_PER_S * Math.PI) / 180;
      const travel = idle + scrollY * SCRUB_PER_PX;
      const { w, h, arms, count, b, thetaBirth, thetaExit } = L;
      const waveR = wave * b * thetaExit;
      const perArm = Math.ceil(count / arms);
      for (let i = 0; i < count; i++) {
        const arm = i % arms;
        const slot = Math.floor(i / arms);
        const base = ((((slot + arm * DESYNC) / perArm + travel) % 1) + 1) % 1; // viaje 0 → 1
        const u = Math.max(0, base - ROLL * (1 - wave)); // llegan un poco atrás y se deslizan a su sitio
        const th = thetaBirth + u * (thetaExit - thetaBirth);
        const r = b * th;
        const a = th + (arm / arms) * Math.PI * 2 + spin;
        const scale = 0.25 + 0.75 * smooth(0, 0.45, u);
        const shown = clamp01((waveR - r) / WAVE_BAND); // 0 hasta que la onda la alcanza
        const blur = Math.round(Math.max(1 - smooth(0.02, 0.3, u), 1 - shown) * 8);
        const t = tiles[i]!;
        t.style.transform = `translate3d(${w / 2 + r * Math.cos(a)}px, ${h / 2 + r * Math.sin(a)}px, 0) translate(-50%, -50%) scale(${scale})`;
        t.style.opacity = String(smooth(0, 0.08, u) * shown);
        t.style.filter = blur ? `blur(${blur}px)` : "";
        t.style.zIndex = String(Math.round(u * 100));
      }
      // Cometas hacia afuera, desfasados por brazo con el conjugado áureo
      for (const c of comets) {
        const phase = Number(c.dataset.arm) * 0.618;
        c.setAttribute("stroke-dashoffset", String(-((time * COMET_SPEED + phase) % 1)));
      }
      g.setAttribute("transform", `translate(${w / 2} ${h / 2}) rotate(${(spin * 180) / Math.PI})`);
      g.style.opacity = String(easeOut(clamp01((intro - PLAN_AT) / PLAN_DUR)));
      if (!still) frame = requestAnimationFrame(draw);
    };

    measure();
    draw(performance.now()); // primer cuadro ya mismo (con la opacidad de la entrada), sin esperar al observer
    const ro = new ResizeObserver(() => {
      measure();
      if (still) draw(0);
    });
    ro.observe(el);
    // Solo se anima mientras el hero se ve
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      if (e!.isIntersecting) frame = requestAnimationFrame(draw);
    });
    io.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      gestures.forEach((e) => removeEventListener(e, hurry));
    };
  }, []);

  return (
    <div ref={stage} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden mask-[linear-gradient(to_bottom,black_78%,transparent)]">
      <svg className="absolute inset-0 size-full text-foreground">
        <g ref={plan} style={{ opacity: 0 }} />
      </svg>
      {PIECES.map((p) => (
        <span
          key={p.id}
          data-tile
          className="absolute top-0 left-0 size-12 place-items-center rounded-[14px] bg-card opacity-0 shadow-[0_10px_30px_rgb(0_0_0/0.14),0_0_0_1px_rgb(0_0_0/0.06)] will-change-transform sm:size-16 sm:rounded-[18px] lg:size-18 lg:rounded-[20px]"
          style={{ display: "grid" }}
        >
          <img src={p.src} alt="" className="size-[78%]" draggable={false} />
        </span>
      ))}
    </div>
  );
}
