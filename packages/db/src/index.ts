// Cliente de Postgres. El pool no se conecta hasta la primera consulta, así que el build no necesita base de datos.
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema.ts";

export const db = drizzle(process.env.DATABASE_URL!, { schema });
export * from "./schema.ts";
