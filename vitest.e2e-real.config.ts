import { defineConfig } from "vitest/config";

/**
 * The real-xflow suite (`pnpm test:e2e:real`): runs against the live SAP system with the session
 * stored by `xflow-timesheet login`. Read-only by default; set XFLOW_E2E_WRITE=1 to also create,
 * update and delete test entries. Needs a human sign-in first, so it never runs in CI.
 */
process.env.XFLOW_E2E ??= "1";

export default defineConfig({
  test: {
    include: ["test/e2e/real-xflow.test.ts"],
    testTimeout: 120_000,
    hookTimeout: 120_000,
    fileParallelism: false,
  },
});
