import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vitest/config'

const entry = fileURLToPath(new URL('./src/index.ts', import.meta.url))

export default defineConfig({
  build: {
    lib: {
      entry,
      name: 'NeuroflowEngine',
      formats: ['es', 'umd'],
      fileName: (format) =>
        format === 'umd' ? 'neuroflow-engine.umd.cjs' : 'neuroflow-engine.es.js',
    },
    sourcemap: true,
    target: 'es2022',
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
