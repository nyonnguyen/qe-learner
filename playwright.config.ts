import { defineConfig, devices } from "@playwright/test";

// Playwright E2E config. Xem docs/DESIGN.md §10.
// `webServer` build rồi chạy server standalone qua `scripts/e2e-serve.sh` trên
// PORT 3100 (tránh xung đột với `npm run dev` ở 3000). KHÔNG dùng `next start`
// trực tiếp: kết hợp với `output: "standalone"`, `next start` không kích hoạt
// middleware đúng — xem comment trong scripts/e2e-serve.sh.
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3100",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "PORT=3100 ./scripts/e2e-serve.sh",
    url: "http://localhost:3100",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
