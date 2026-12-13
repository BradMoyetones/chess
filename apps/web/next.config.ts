import type { NextConfig } from "next";

const config: NextConfig = {
  // @chess/db se publica como TypeScript del monorepo, sin build propio
  transpilePackages: ["@chess/db"],
};

export default config;
