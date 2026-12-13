import path from "node:path";
import type { NextConfig } from "next";

const config: NextConfig = {
  // Imagen de producción (apps/web/Dockerfile): servidor propio con solo lo que usa, trazado desde la raíz del monorepo
  output: "standalone",
  outputFileTracingRoot: path.join(process.cwd(), "../.."), // next build corre en apps/web
  // @chess/db y @chess/contracts son TypeScript del monorepo, sin build propio
  transpilePackages: ["@chess/db", "@chess/contracts"],
};

export default config;
