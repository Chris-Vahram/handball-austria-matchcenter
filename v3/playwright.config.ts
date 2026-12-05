import { defineConfig, devices } from "@playwright/test";

// e2e runs on the frozen test data (build and start with the same variable: `npm run build:e2e`, `npm run start:e2e`).
process.env.MATCHCENTER_DATA_DIR ??= "src/test-data";

export default defineConfig({
  testDir: "./e2e",
  webServer: {
    command: "npm run start:e2e",
    url: "http://127.0.0.1:3030",
    reuseExistingServer: true
  },
  use: { baseURL: "http://127.0.0.1:3030" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 5"] } }
  ]
});
