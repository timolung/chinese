import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:4175/chinese/";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "dot",
  use: { ...devices["iPhone 15"], baseURL: url, trace: "retain-on-failure" },
  webServer: { command: "npx vite preview --port 4175 --strictPort", url },
});
