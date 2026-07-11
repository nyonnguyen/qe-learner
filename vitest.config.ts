import path from "node:path";
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    exclude: ["tests/e2e/**", "node_modules/**"],
    // The Anthropic/OpenAI SDKs (src/lib/ai/providers) refuse to instantiate
    // under a browser-like global (jsdom provides `window`) as an
    // API-key-safety guard — real behavior we want to keep, not paper over
    // with `dangerouslyAllowBrowser`. These modules are server-only (Node
    // runtime) in the real app, so their tests run under a separate "node"
    // project instead of the default jsdom one, matching reality.
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          // `src/lib/sandbox/**` uses `dockerode` (real sockets/streams) to
          // talk to the Docker Engine API — same reasoning as `src/lib/ai`:
          // a genuinely server-only, Node-runtime-only module, kept out of
          // the jsdom project.
          include: ["src/lib/ai/**/*.{test,spec}.ts", "src/lib/sandbox/**/*.{test,spec}.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "jsdom",
          environment: "jsdom",
          include: ["src/**/*.{test,spec}.{ts,tsx}"],
          exclude: ["tests/e2e/**", "node_modules/**", "src/lib/ai/**", "src/lib/sandbox/**"],
        },
      },
    ],
  },
  resolve: {
    alias: {
      "@": path.resolve(dirname, "./src"),
    },
  },
});
