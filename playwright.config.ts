import { defineConfig } from "@playwright/test";

const PORT = 3820;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1440, height: 1000 },
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  // Run `npm run build` first. The fixture store is a local fake shop that the real Reader agent reads over HTTP;
  // GROWTHPILOT_ALLOW_HOSTS lets the SSRF guard reach it (never set this in production).
  webServer: [
    { command: "node tests/e2e/fixture-store.mjs", port: 3901, reuseExistingServer: !process.env.CI },
    { command: `npm run start -- -p ${PORT}`, port: PORT, reuseExistingServer: !process.env.CI, timeout: 60_000, env: { RATE_LIMIT_PER_MINUTE: "1000", GROWTHPILOT_ALLOW_HOSTS: "localhost" } },
  ],
});
