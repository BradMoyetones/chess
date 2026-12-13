// Importa un subconjunto de la base de puzzles de Lichess (CC0, https://database.lichess.org/#puzzles), en streaming y sin
// guardar el archivo: por cada franja de 100 puntos de rating, los PER_BUCKET más jugados con popularidad >= 80 y rating
// estable. Así hay puzzles en todos los niveles sin llenar el disco del VPS. Se puede volver a correr: no duplica.
//   pnpm --filter @chess/db puzzles:import [archivo.csv.zst]
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { createZstdDecompress } from "node:zlib";
import { db, puzzle } from "../src/index.ts";

const SOURCE = "https://database.lichess.org/lichess_db_puzzle.csv.zst";
const PER_BUCKET = 4000;

type Row = typeof puzzle.$inferInsert;

/** Se queda con los `keep` más jugados de cada franja; recorta cada vez que una franja llega al doble. */
export function topByBucket(rows: Iterable<Row>, keep: number): Row[] {
  const buckets = new Map<number, Row[]>();
  const trim = (list: Row[]) => list.sort((a, b) => b.plays - a.plays).splice(keep);
  for (const row of rows) {
    const key = Math.floor(row.rating / 100);
    const list = buckets.get(key) ?? [];
    buckets.set(key, list);
    list.push(row);
    if (list.length >= keep * 2) trim(list);
  }
  return [...buckets.values()].flatMap(list => (trim(list), list));
}

/** Una línea del CSV: PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags */
export function parseLine(line: string): Row | null {
  const [id, fen, moves, rating, deviation, popularity, plays, themes] = line.split(",");
  if (!id || id === "PuzzleId" || !fen || !moves || !themes) return null;
  if (Number(popularity) < 80 || Number(deviation) > 90) return null;
  return { id, fen, moves, rating: Number(rating), themes, plays: Number(plays) };
}

/**
 * El archivo de Lichess viene en formato pzstd: cada frame zstd va precedido de un frame skippable (magic 0x184D2A5?)
 * cuyo contenido de 4 bytes es el tamaño del frame siguiente. El descompresor de Node rechaza los skippable
 * (ZSTD_error_prefix_unknown), así que se quitan todos y pasan solo los frames reales.
 * shortcut: un frame sin skippable delante no tiene tamaño conocido y se pasa todo lo que queda; basta para pzstd.
 */
export async function* stripSkippableFrames(chunks: AsyncIterable<Uint8Array>): AsyncGenerator<Buffer> {
  let buf = Buffer.alloc(0);
  let pass = 0; // bytes del frame actual que aún hay que dejar pasar; Infinity = el resto del archivo
  for await (const chunk of chunks) {
    buf = buf.length ? Buffer.concat([buf, chunk]) : Buffer.from(chunk);
    while (buf.length) {
      if (pass > 0) {
        const n = Math.min(pass, buf.length);
        yield buf.subarray(0, n);
        buf = buf.subarray(n);
        pass -= n;
        continue;
      }
      if (buf.length < 8) break;
      if ((buf.readUInt32LE(0) & 0xfffffff0) !== 0x184d2a50) {
        pass = Infinity;
        continue;
      }
      const size = buf.readUInt32LE(4);
      if (buf.length < 8 + size) break;
      pass = size === 4 ? buf.readUInt32LE(8) : 0;
      buf = buf.subarray(8 + size);
    }
  }
  if (buf.length) yield buf;
}

async function* rowsOf(input: NodeJS.ReadableStream) {
  const compressed = Readable.from(stripSkippableFrames(input as AsyncIterable<Uint8Array>));
  for await (const line of createInterface({ input: compressed.pipe(createZstdDecompress()) })) {
    const row = parseLine(line);
    if (row) yield row;
  }
}

if (import.meta.main) {
  const file = process.argv[2];
  const input = file ? createReadStream(file) : Readable.fromWeb((await fetch(SOURCE)).body as never);
  const rows: Row[] = [];
  for await (const row of rowsOf(input)) rows.push(row);
  const chosen = topByBucket(rows, PER_BUCKET);
  for (let i = 0; i < chosen.length; i += 1000) await db.insert(puzzle).values(chosen.slice(i, i + 1000)).onConflictDoNothing();
  console.log(`${chosen.length} puzzles de ${rows.length} candidatos`);
  await db.$client.end();
}
