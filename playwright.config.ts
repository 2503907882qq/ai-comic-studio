import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  use: {
    baseURL: "http://127.0.0.1:3000",
    headless: true,
  },
  webServer: {
    command: "npm run start -- --port 3000",
    env: {
      FORCE_MOCK_STORY_PROVIDER: "1",
      FORCE_MOCK_IMAGE_PROVIDER: "1",
      FORCE_MOCK_VIDEO_PROVIDER: "1",
    },
    url: "http://127.0.0.1:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
