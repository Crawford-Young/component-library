import { configDefaults, defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'happy-dom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    // `.claude/worktrees/` holds other agents' checkouts: their tests run on their own React.
    exclude: [...configDefaults.exclude, '**/tests/e2e/**', '**/.worktrees/**', '.claude/**'],
    fakeTimers: {
      toFake: ['Date'],
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      thresholds: {
        statements: 100,
        branches: 100,
        functions: 100,
        lines: 100,
      },
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/index.ts',
        'src/tailwind/**',
        'src/styles/**',
        'src/**/index.ts',
        'src/**/*.test.ts',
        'src/**/*.test.tsx',
      ],
    },
  },
})
