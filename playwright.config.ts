import { defineConfig, devices } from "@playwright/test";

// Mirrors the prosemirror-lab setup: a real Chromium (the separator hack
// only renders under browser.chrome || browser.safari), a fixed-port Vite
// dev server, and specs that drive the page through window.__pmLab.
export default defineConfig({
  testDir: "./tests",
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "webkit", use: devices["Desktop Safari"] },
  ],
  use: {
    baseURL: "http://127.0.0.1:5301",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "pnpm dev",
    url: "http://127.0.0.1:5301",
    reuseExistingServer: true,
  },
});
