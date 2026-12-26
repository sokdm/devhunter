import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));

/**
 * The admin console is a client that talks to its own `/api/v1` proxy. These
 * tests pin the envelope handling, which is where list screens silently broke:
 * a paginated reply is `{ data, meta }`, a plain one is `data`.
 */
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "node",
    include: ["tests/**/*.test.{ts,tsx}"],
    css: false,
    testTimeout: 15000,
  },
  resolve: {
    alias: [
      { find: "@nexora/shared", replacement: path.join(root, "../../packages/shared/dist/index.js") },
      { find: "@", replacement: path.join(root, "src") },
    ],
  },
});
