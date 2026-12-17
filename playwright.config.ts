import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  webServer: {
    command:
      "npm run dev -- --host 127.0.0.1 --port 4185 --strictPort --bypass-lock",
    url: "http://127.0.0.1:4185",
    env: {
      VITE_SUPABASE_URL: "http://127.0.0.1:4185",
      VITE_SUPABASE_ANON_KEY: "test",
      VITE_TURNSTILE_SITE_KEY: "test",
    },
  },
  use: {
    baseURL: "http://127.0.0.1:4185",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    viewport: { width: 390, height: 844 },
  },
});
