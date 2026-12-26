import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.{ts,tsx}"],
    css: false,
    testTimeout: 15000,
  },
  resolve: {
    alias: [
      // The shared workspace package exposes compiled ESM; unit tests run against
      // the same build the API and web app consume (`npm run build:shared`).
      { find: "@nexora/shared", replacement: path.join(root, "../../packages/shared/dist/index.js") },
      { find: "@", replacement: path.join(root, "src") },
    ],
  },
});
