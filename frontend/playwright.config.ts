import { defineConfig } from "@playwright/test";
const port = process.env.SELLERLENS_TEST_PORT;
if (!port)
  throw new Error("Use npm run test:e2e to start an isolated catalog.");
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:" + port,
    channel: process.env.BROWSER_CHANNEL || undefined,
    launchOptions: { args: ["--disable-gpu"] },
    viewport: { width: 1440, height: 1000 },
  },
});
