// Arranque: node --env-file=../web/.env.local src/main.ts (en local, `pnpm dev`). Puerto de REALTIME_URL o PORT.
// Con DATABASE_URL, las partidas viven en Postgres; sin ella, en memoria (pruebas rápidas sin base).
import { pgStore } from "./pg-store.ts";
import { createRealtimeServer } from "./server.ts";
import { memoryStore } from "./store.ts";

const secret = process.env.REALTIME_SECRET;
if (!secret) throw new Error("Falta REALTIME_SECRET");
const port = Number(process.env.PORT ?? new URL(process.env.REALTIME_URL ?? "ws://localhost:3101").port ?? 3101);
const server = createRealtimeServer({ port, secret, store: process.env.DATABASE_URL ? pgStore() : memoryStore() });
console.log(`[realtime] escuchando en :${server.port()} (${process.env.DATABASE_URL ? "Postgres" : "memoria"})`);
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => void server.close().then(() => process.exit(0)));
