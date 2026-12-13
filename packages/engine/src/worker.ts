import type { Transport } from './index'

/** An engine running in a Web Worker, such as Stockfish's JS/WASM build. Pass its script URL or a Worker. */
export function workerTransport(source: string | URL | Worker): Transport {
  const worker = typeof source === 'string' || source instanceof URL ? new Worker(source) : source
  return {
    send: line => worker.postMessage(line),
    listen(onLine, onExit) {
      worker.onmessage = (e: MessageEvent) => {
        for (const line of String(e.data).split('\n')) if (line) onLine(line)
      }
      worker.onerror = (e: ErrorEvent) => onExit(new Error(e.message || 'engine worker failed'))
    },
    terminate: () => worker.terminate(),
  }
}
