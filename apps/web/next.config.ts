import type { NextConfig } from "next";

const config: NextConfig = {
  // @chess/db y @chess/contracts son TypeScript del monorepo, sin build propio
  transpilePackages: ["@chess/db", "@chess/contracts"],
};

export default config;
