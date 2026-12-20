import { defineConfig, devices } from '@playwright/test'

// Preview's default port, so a running dev server (5173) is never reused by mistake.
const PORT = 4173

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    // Against the production build under the site's base path: what GitHub Pages serves.
    command: `npx vite build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/PortFolio/`,
    // Always build and serve fresh: a leftover preview would serve an outdated dist.
    reuseExistingServer: false,
  },
})
