import { defineVitestConfig } from '@nuxt/test-utils/config'

export default defineVitestConfig({
  test: {
    // Keep the default worker pool bounded on high-core-count CI/developer hosts.
    // CLI --maxWorkers remains available to override this project default.
    maxWorkers: 4,
    // Pure functions only for now → node is fastest. Files that later need the
    // Nuxt runtime opt in per-file with a `// @vitest-environment nuxt` docblock.
    environment: 'node',
    include: ['test/**/*.{test,spec}.ts'],
    hookTimeout: 30000,
    setupFiles: ['./test/msw/setup.ts'],
  },
})
