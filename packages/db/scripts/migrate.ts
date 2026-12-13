// Aplica las migraciones pendientes de packages/db/drizzle (en producción, al arrancar `realtime`). Usa la misma tabla
// de control que drizzle-kit, así que da igual con cuál se haya migrado antes.
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

const db = drizzle(process.env.DATABASE_URL!);
await migrate(db, { migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)) });
await db.$client.end();
console.log("[db] migraciones al día");
