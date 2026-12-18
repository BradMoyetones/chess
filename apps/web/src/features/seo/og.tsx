/* eslint-disable @next/next/no-img-element -- Satori (ImageResponse) solo entiende <img> */
// Las imágenes para compartir (1200×630), del molde de Koma: Mona Sans, el logo y el dominio, con el tablero de cada
// página. Tres plantillas de la propuesta de la Fase 7: una página (título y tablero), un perfil y una partida.
// shortcut: se dibujan en cada petición (el sitio no tiene cacheComponents para "use cache"); si pesan, guardarlas.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { avatar, db } from "@chess/db";
import { eq } from "drizzle-orm";
import { ImageResponse } from "next/og";
import type { ReactNode } from "react";
import sharp from "sharp";
import { site } from "@/config/site";
import { FLAG_ROW, isCountry } from "@/features/profile/flags";
import { boardThemeOf, DEFAULT_BOARD_THEME, DEFAULT_PIECE_SET } from "@/features/themes/catalog";
import { INK, LOGO_OFF, LOGO_OFF_OPACITY, LOGO_ON, LOGO_ROTATE } from "./logo";

export const ogSize = { width: 1200, height: 630 };
export const ogType = "image/png";
export const ogAlt = site.name;

const GRAY = "#6e6e6e";
/** El tablero de las plantillas con tablero y lo que queda para el texto (60 px de margen del otro lado) */
const BOARD = 510;
const TEXT = ogSize.width - BOARD - 60;
const HOST = new URL(site.url).host;
const cwd = (...p: string[]) => join(process.cwd(), ...p);

// Satori no lee woff2 ni ejes variables: las instancias estáticas de la misma Mona Sans (src/fonts/og), como Koma
const fonts = Promise.all([readFile(cwd("src/fonts/og/MonaSans-Regular.woff")), readFile(cwd("src/fonts/og/MonaSans-ExtraBold.woff"))]);

async function render(node: ReactNode) {
  const [regular, bold] = await fonts;
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#fff", color: INK, fontFamily: "Mona Sans" }}>{node}</div>,
    { ...ogSize, fonts: [{ name: "Mona Sans", data: regular, weight: 400 }, { name: "Mona Sans", data: bold, weight: 800 }] },
  );
}

/* ---------- Piezas del tablero ---------- */

function Logo({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 1024 1024" width={size} height={size}>
      <rect width="1024" height="1024" rx="220" fill={INK} />
      <g transform={LOGO_ROTATE} fill="#fff">
        <path d={LOGO_ON} />
        <path opacity={LOGO_OFF_OPACITY} d={LOGO_OFF} />
      </g>
    </svg>
  );
}

function Brand() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 34, fontWeight: 800, letterSpacing: -1 }}>
      <Logo size={52} />
      {site.name}
    </div>
  );
}

const pieceCache = new Map<string, string>();
async function piece(code: string) {
  const c = code === code.toUpperCase() ? "w" : "b";
  const key = `${c}${code.toUpperCase()}`;
  let src = pieceCache.get(key);
  if (!src) {
    const svg = await readFile(cwd("public/themes/pieces", DEFAULT_PIECE_SET, `${key}.svg`));
    src = `data:image/svg+xml;base64,${svg.toString("base64")}`;
    pieceCache.set(key, src);
  }
  return src;
}

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** La casilla con la última jugada: el amarillo del tablero (rgb 255 255 51 al 50 %) sobre su color */
const lit = (h: string) => `rgb(${hex(h).map((v, i) => Math.round((v + [255, 255, 51][i]!) / 2)).join(" ")})`;

/** Un tablero con los colores y piezas por defecto del sitio; `last`: las casillas de la última jugada ("e2", "e4") */
export async function Board({ fen, size, last = [], flip = false }: { fen: string; size: number; last?: readonly string[]; flip?: boolean }) {
  const surface = boardThemeOf(DEFAULT_BOARD_THEME).surface;
  const [light, dark] = surface.kind === "colors" ? [surface.light, surface.dark] : ["#ebecd0", "#779556"];
  const rows = fen.split(" ")[0]!.split("/").map((r) => r.replace(/\d/g, (n) => ".".repeat(Number(n))));
  const cells = rows.flatMap((r, y) => [...r].map((p, x) => ({ p, name: "abcdefgh"[x]! + (8 - y), dark: (x + y) % 2 === 1 })));
  const ordered = flip ? cells.reverse() : cells;
  const sq = size / 8;
  const imgs = await Promise.all(ordered.map((c) => (c.p === "." ? null : piece(c.p))));
  return (
    <div style={{ display: "flex", flexWrap: "wrap", width: size, height: size, borderRadius: 12, overflow: "hidden" }}>
      {ordered.map((c, i) => {
        const bg = c.dark ? dark : light;
        return (
          <div key={c.name} style={{ display: "flex", width: sq, height: sq, background: last.includes(c.name) ? lit(bg) : bg }}>
            {imgs[i] && <img src={imgs[i]!} width={sq} height={sq} alt="" />}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Fotos y banderas ---------- */

const MAX_PHOTO = 5_000_000;
async function photoBytes(userId: string, image: string | null): Promise<Buffer | null> {
  if (image?.startsWith("/media/")) {
    const [row] = await db.select({ image: avatar.image }).from(avatar).where(eq(avatar.userId, userId));
    return row?.image ?? null;
  }
  // La de Crater ID (https, la pone su userinfo): con tiempo y tamaño acotados
  if (!image?.startsWith("https://")) return null;
  const res = await fetch(image, { signal: AbortSignal.timeout(3000), headers: { accept: "image/*" } });
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.startsWith("image/")) return null;
  const bytes = Buffer.from(await res.arrayBuffer());
  return bytes.length <= MAX_PHOTO ? bytes : null;
}

/** La foto como PNG redondo del tamaño justo (Satori no lee WebP); sin foto o si falla, la inicial */
async function Avatar({ person, size }: { person: { id: string; handle: string; image: string | null }; size: number }) {
  try {
    const bytes = await photoBytes(person.id, person.image);
    if (bytes) {
      const png = await sharp(bytes).rotate().resize(size * 2, size * 2, { fit: "cover" }).png().toBuffer();
      return <img src={`data:image/png;base64,${png.toString("base64")}`} width={size} height={size} style={{ borderRadius: size }} alt="" />;
    }
  } catch {
    // una foto remota caída deja la inicial
  }
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: size, height: size, borderRadius: size, background: INK, color: "#fff", fontSize: size * 0.45, fontWeight: 800 }}>
      {person.handle.slice(0, 1).toUpperCase()}
    </div>
  );
}

/** La bandera desde el sprite de 32 px (public/flags/flags32.png) */
async function Flag({ country, size }: { country: string | null; size: number }) {
  if (!isCountry(country)) return null;
  const png = await sharp(cwd("public/flags/flags32.png")).extract({ left: 0, top: FLAG_ROW[country]! * 32, width: 32, height: 32 }).resize(size * 2, size * 2, { kernel: "nearest" }).png().toBuffer();
  return <img src={`data:image/png;base64,${png.toString("base64")}`} width={size} height={size} alt="" />;
}

/* ---------- Plantillas ---------- */

/** El título lo más grande que quepa en la columna de texto, en dos líneas como mucho */
const titleSize = (title: string) => {
  const room = TEXT - 108; // menos los márgenes de la columna
  const longest = Math.max(...title.split(" ").map((w) => w.length));
  // La palabra más larga en una línea y todo en dos como mucho (Mona Sans ExtraBold: ~0,6 em por letra)
  return Math.floor(Math.max(52, Math.min(104, room / (longest * 0.6), (2 * room) / (title.length * 0.6))));
};

/** Tres líneas como mucho: cortada en palabra, con «…» */
const clip = (text: string, max = 110) => (text.length <= max ? text : `${text.slice(0, text.lastIndexOf(" ", max - 1))}…`);

/** Una página: el título y su frase a la izquierda, su tablero a la derecha */
export async function pageImage({ title, description, fen, last }: { title: string; description: string; fen: string; last?: readonly string[] }) {
  const px = titleSize(title);
  return render(
    <>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: TEXT, padding: "60px 40px 60px 68px" }}>
        <Brand />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: px, fontWeight: 800, letterSpacing: px * -0.045, lineHeight: 1 }}>{title}</div>
          <div style={{ display: "flex", fontSize: 30, color: GRAY, marginTop: 20, maxWidth: 500, lineHeight: 1.3 }}>{clip(description)}</div>
        </div>
        <div style={{ display: "flex", fontSize: 28, color: GRAY }}>{HOST}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", flexShrink: 0 }}>{await Board({ fen, size: BOARD, last })}</div>
    </>,
  );
}

export type ProfileCard = {
  readonly person: { id: string; handle: string; image: string | null; country: string | null; name: string | null };
  readonly games: number;
  readonly since: Date;
  /** Bala, Blitz, Rápidas y Puzzles, ya escritos («1712», «1500?» o «—») */
  readonly ratings: readonly (readonly [string, string])[];
};

const month = new Intl.DateTimeFormat("es", { month: "short", year: "numeric" });

export async function profileImage({ person, games, since, ratings }: ProfileCard) {
  const sub = [person.name, `${games} ${games === 1 ? "partida" : "partidas"}`, `desde ${month.format(since)}`].filter(Boolean).join(" · ");
  return render(
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "60px 68px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
        {await Avatar({ person, size: 200 })}
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 80, fontWeight: 800, letterSpacing: -3.2, lineHeight: 1 }}>
            {person.handle}
            {await Flag({ country: person.country, size: 60 })}
          </div>
          <div style={{ display: "flex", fontSize: 30, color: GRAY, marginTop: 12 }}>{sub}</div>
        </div>
      </div>
      <div style={{ display: "flex", gap: 20 }}>
        {ratings.map(([label, value]) => (
          <div key={label} style={{ display: "flex", flexDirection: "column", flex: 1, padding: "20px 24px", borderRadius: 24, background: "#f4f4f4" }}>
            <div style={{ display: "flex", fontSize: 24, color: GRAY }}>{label}</div>
            <div style={{ display: "flex", fontSize: 48, fontWeight: 800, letterSpacing: -1.4 }}>{value}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Brand />
        <div style={{ display: "flex", fontSize: 28, color: GRAY }}>{`${HOST}/u/${person.handle}`}</div>
      </div>
    </div>,
  );
}

export type GameCard = {
  readonly id: string;
  readonly fen: string;
  readonly last: readonly string[];
  /** Blancas y negras: quién, su rating (o null) y su puntuación («1», «0», «½») */
  readonly players: readonly { person: { id: string; handle: string; image: string | null }; rating: number | null; score: string }[];
  /** «Ganan blancas por abandono · Blitz 5+0 · 15 dic 2026» */
  readonly line: string;
};

export async function gameImage({ id, fen, last, players, line }: GameCard) {
  return render(
    <>
      <div style={{ display: "flex", alignItems: "center", flexShrink: 0, marginLeft: 60 }}>{await Board({ fen, size: BOARD, last })}</div>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: TEXT, padding: "60px 60px 60px 68px" }}>
        <Brand />
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {await Promise.all(
            players.map(async (p) => (
              <div key={p.person.id || p.person.handle} style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40, fontWeight: 800 }}>
                {await Avatar({ person: p.person, size: 68 })}
                <div style={{ display: "flex", maxWidth: 300, overflow: "hidden" }}>{p.person.handle}</div>
                {p.rating !== null && <div style={{ display: "flex", color: GRAY, fontWeight: 400 }}>{`(${p.rating})`}</div>}
                <div style={{ display: "flex", marginLeft: "auto", fontSize: 52 }}>{p.score}</div>
              </div>
            )),
          )}
          <div style={{ display: "flex", fontSize: 30, color: GRAY }}>{line}</div>
        </div>
        <div style={{ display: "flex", fontSize: 28, color: GRAY }}>{`${HOST}/game/${id}`}</div>
      </div>
    </>,
  );
}
