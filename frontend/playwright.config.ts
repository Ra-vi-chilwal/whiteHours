import { defineConfig } from "@playwright/test";

/**
 * End-to-end tests against the real API (no MSW). Start the backend first:
 *   cd backend && uv run uvicorn app.main:app --port 8010
 * then: npm run e2e
 * Uses your installed Google Chrome, so no browser download is needed.
 */
const API = process.env.E2E_API_URL ?? "http://localhost:8010";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  timeout: 120_000,
  expect: { timeout: 30_000 }, // Claude grading can take a few seconds per answer
  fullyParallel: false,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:5174",
    channel: "chrome",
    headless: true,
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npx vite --port 5174 --strictPort",
    url: "http://localhost:5174",
    reuseExistingServer: true,
    env: { VITE_USE_MOCKS: "false", VITE_API_URL: API },
  },
});
