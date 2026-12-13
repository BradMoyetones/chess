import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const src = (pkg: string) => fileURLToPath(new URL(`../../packages/${pkg}/src`, import.meta.url))

export default defineConfig({
  plugins: [react()],
  // Package sources, not dist: edits to the framework reload here without a rebuild.
  resolve: {
    alias: {
      '@chess-fw/core': src('core'),
      '@chess-fw/board': src('board'),
      '@chess-fw/react': `${src('react')}/index.tsx`,
    },
  },
  build: { rollupOptions: { input: ['index.html', 'vanilla.html'] } },
  server: { port: 5180 },
})
