import { defineConfig, configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Code copied from lab-efectos (src/effects/, src/lib/) runs in its own project
// with `restoreMocks: true`, as in the lab; the rest of the suite keeps its
// previous settings.
const LAB_CODE = ['src/effects/**', 'src/lib/**']

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./setupTests.js'],
    projects: [
      {
        extends: true,
        test: {
          name: 'app',
          // e2e/ holds the Playwright smoke test, run by `npm run test:e2e`, not by Vitest.
          exclude: [...configDefaults.exclude, ...LAB_CODE, 'e2e/**'],
          // Added to the root setupFiles (Vitest concatenates them): the browser APIs the
          // hero effects need and jsdom lacks, for this project only (plan C1).
          setupFiles: ['./setupBrowserApis.js'],
        },
      },
      {
        extends: true,
        test: {
          name: 'effects',
          include: LAB_CODE.map((dir) => `${dir}/*.test.ts`),
          restoreMocks: true,
          // Some of the lab's tests compute a lot: on a busy machine they can go over the default 5 s.
          testTimeout: 15_000,
        },
      },
    ],
  },
})
