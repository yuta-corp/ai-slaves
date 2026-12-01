import { defineConfig } from "@playwright/test"

const port = Number(process.env.E2E_PORT ?? 3100)
const baseURL = `http://localhost:${port}`

export default defineConfig({
  testDir: "./tests/e2e",
  // The dev server compiles routes on demand: parallel workers abort
  // navigations while the cache is cold.
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL,
  },
  webServer: {
    // exec so next dev is the direct child and gets killed on shutdown
    command: `exec node node_modules/next/dist/bin/next dev -p ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
