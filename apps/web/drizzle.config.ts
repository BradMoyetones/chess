import { defineConfig } from "drizzle-kit";

try {
  process.loadEnvFile(".env.local");
} catch {} // en CI y en el VPS las variables vienen del entorno

export default defineConfig({
  dialect: "postgresql",
  schema: "../../packages/db/src/schema.ts",
  out: "../../packages/db/drizzle",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
