import { randomUUID } from "node:crypto";
import { defineConfig } from "@playwright/test";
import { scheduleBrowserDatabaseUrl } from "./tests/browser/schedule-browser-database";

const runtimeUrl = scheduleBrowserDatabaseUrl();
process.env.SCHEDULE_BROWSER_WORKSPACE ??= randomUUID();
export default defineConfig({
  testDir: "./tests/browser",
  testMatch: "schedule-interactions.e2e.ts",
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: "http://127.0.0.1:3113",
    locale: "pt-BR",
    actionTimeout: 15000,
    viewport: { width: 1440, height: 1000 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3113",
    url: "http://127.0.0.1:3113/foundations",
    timeout: 180000,
    reuseExistingServer: false,
    env: {
      APP_ENV: "local",
      DATABASE_URL: runtimeUrl,
      DIRECT_URL: runtimeUrl,
      PERSONAL_WORKSPACE_ID: process.env.SCHEDULE_BROWSER_WORKSPACE,
    },
  },
});
