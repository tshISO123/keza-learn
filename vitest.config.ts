import { defineConfig } from 'vitest/config'

// Restrict Vitest discovery to project unit/integration tests and exclude e2e/playwright specs.
export default defineConfig({
  test: {
    include: [
      '**/__tests__/**/*.{test,spec}.{ts,tsx,js,jsx}',
      'src/**/*.{test,spec}.{ts,tsx,js,jsx}',
      'components/**/*.{test,spec}.{ts,tsx,js,jsx}',
      'hooks/**/*.{test,spec}.{ts,tsx,js,jsx}'
    ],
    exclude: ['e2e/**', '**/e2e/**', 'test-results/**', 'node_modules/**'],
    setupFiles: ['test/setup-vitest.ts'],
    globals: true
  }
})
