import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts', 'src/worker.ts', 'src/node.ts'],
  format: 'esm',
  platform: 'neutral',
  dts: true,
  deps: { neverBundle: [/^node:/] },
})
