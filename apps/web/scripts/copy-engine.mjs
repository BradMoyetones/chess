// Copia Stockfish (lite, un hilo: sin cabeceras COOP/COEP) del paquete npm a public/engine, donde lo carga el Web Worker.
// Es GPL-3.0: va como un programa aparte que habla UCI, con su licencia al lado, nunca dentro del bundle (ROADMAP §8).
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const pkg = dirname(createRequire(import.meta.url).resolve("stockfish/package.json"));
mkdirSync("public/engine", { recursive: true });
for (const file of ["bin/stockfish-19-lite-single.js", "bin/stockfish-19-lite-single.wasm", "Copying.txt"])
  copyFileSync(join(pkg, file), join("public/engine", file.replace("bin/", "")));
