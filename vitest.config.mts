import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  resolve: {
    alias: [
      // "server-only" throws outside Next. Tests run server code directly.
      { find: 'server-only', replacement: `${root}tests/server-only.ts` },
      { find: /^@\//, replacement: root },
    ],
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
})
