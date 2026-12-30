import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unitarios',
          include: ['shared/**/*.test.ts', 'backend/**/*.test.ts', 'testes/arquitetura.test.ts'],
        },
      },
      {
        test: { name: 'interface', include: ['frontend/**/*.test.{ts,tsx}'], environment: 'jsdom' },
      },
      {
        test: {
          name: 'integracao',
          include: ['testes/integracao/**/*.test.ts'],
          testTimeout: 20_000,
          hookTimeout: 60_000,
        },
      },
    ],
  },
})
