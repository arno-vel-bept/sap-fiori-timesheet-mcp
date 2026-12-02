import { defineConfig } from "vitest/config";

/**
 * CI-safe end-to-end suites (`pnpm test:e2e`): black-box tests against the shipped artifacts —
 * the built package, the npm-installed tarball and the unpacked .mcpb — talking MCP over stdio
 * to the HTTP fakes in test/fixtures. The real-xflow suite is NOT part of this config
 * (see vitest.e2e-real.config.ts).
 *
 * Every gate defaults to on; set one to "0" to leave that suite out, e.g. XFLOW_MCPB_E2E=0.
 */
for (const gate of ["XFLOW_INSTALL_E2E", "XFLOW_MCPB_E2E", "XFLOW_BROWSER_E2E"]) process.env[gate] ??= "1";

export default defineConfig({
  test: {
    include: ["test/e2e/**/*.test.ts"],
    exclude: ["test/e2e/real-xflow.test.ts"],
    globalSetup: ["test/e2e/helpers/global-setup.ts"],
    testTimeout: 90_000,
    hookTimeout: 120_000,
    // Each file spawns servers and fakes; keep them sequential like the unit suite.
    fileParallelism: false,
  },
});
