import { defineConfig } from 'vite'

// Foundry loads one ES module from module.json. The converters run in the sync tool, not here,
// so this stays small.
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
