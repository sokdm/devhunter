import { defineConfig } from "vitest/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
export default defineConfig({
  test: { include: ["tests/**/*.test.ts"], environment: "node", testTimeout: 15000 },
  resolve: { alias: [{ find: "@nexora/shared", replacement: path.join(root, "../../packages/shared/src/index.ts") }] },
});
