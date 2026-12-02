import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    // End-to-end suites have their own configs: `pnpm test:e2e` (CI-safe, against the shipped
    // artifacts) and `pnpm test:e2e:real` (the live SAP system). Plain `pnpm test` runs neither.
    exclude: ["test/e2e/**", "**/node_modules/**"],
    testTimeout: 60_000,
    hookTimeout: 60_000,
    // Browser-driven login tests are timing sensitive; keep files sequential for deterministic runs.
    fileParallelism: false,
  },
});
