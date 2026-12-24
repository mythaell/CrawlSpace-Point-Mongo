import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    minify: mode !== 'development',
    target: 'es2022',
    lib: { entry: 'src/main.ts', formats: ['es'], fileName: () => 'point-mongo.mjs' },
  },
}))
