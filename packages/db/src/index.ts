// Cliente de Postgres. El pool no se conecta hasta la primera consulta, así que el build no necesita base de datos.
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.ts";

export const db = drizzle(process.env.DATABASE_URL!, { schema });
export * from "./schema.ts";

/**
 * LISTEN en `channel` con una conexión propia (el pool suelta la suya y perdería el LISTEN). Si la conexión se cae, se
 * vuelve a abrir a los 5 s; lo publicado en ese hueco se pierde (los avisos siguen en la tabla). Devuelve cómo parar.
 */
export function listen(channel: string, onPayload: (payload: string) => void): () => void {
  if (!/^[a-z_]+$/.test(channel)) throw new Error(`Canal no válido: ${channel}`);
  let client: pg.Client | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const retry = () => {
    void client?.end().catch(() => {});
    client = null;
    if (!stopped && !timer) timer = setTimeout(start, 5000);
  };
  const start = async () => {
    timer = undefined;
    const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
    client = c;
    c.on("notification", (m) => m.channel === channel && m.payload && onPayload(m.payload));
    c.on("error", (error) => (console.error("[db] listen", error.message), retry()));
    try {
      await c.connect();
      await c.query(`LISTEN ${channel}`);
    } catch (error) {
      console.error("[db] listen", (error as Error).message);
      retry();
    }
  };
  void start();
  return () => {
    stopped = true;
    clearTimeout(timer);
    void client?.end().catch(() => {});
  };
}
