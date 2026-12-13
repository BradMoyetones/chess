"use client";

import { createEngine, type Engine } from "@chess-fw/engine";
import { workerTransport } from "@chess-fw/engine/worker";
import { useEffect, useState } from "react";

/** Stockfish 19 lite en un Web Worker (public/engine, lo copia scripts/copy-engine.mjs). Uno por página; se cierra al salir. */
export function useEngine(): Engine | null {
  const [engine, setEngine] = useState<Engine | null>(null);
  useEffect(() => {
    const created = createEngine(workerTransport("/engine/stockfish-19-lite-single.js"));
    setEngine(created);
    return () => created.quit();
  }, []);
  return engine;
}
