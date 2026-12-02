---
title: Testing
description: The test suites, what each one covers, and how to run them locally and in CI.
sidebar:
  order: 7
---

<span class="doc-kind">Reference</span>

The repository has three kinds of tests. Each has its own command, and only the first two run in CI.

| Command | What it runs | Needs | In CI |
| --- | --- | --- | --- |
| `pnpm test` (or `pnpm test:unit`) | Unit and integration tests in `test/*.test.ts`. They import the sources directly and run against the in-process fakes. | Playwright's Chromium for the sign-in tests | `ci.yml`, on Linux and Windows (macOS: see below) |
| `pnpm test:e2e` | Black-box end-to-end suites in `test/e2e/` (config: `vitest.e2e.config.ts`). They run against the shipped artifacts. | npm; Chromium for the SSO suite; a built `.mcpb` for the bundle suite | `ci.yml` |
| `pnpm test:e2e:real` | `test/e2e/real-xflow.test.ts` against the live SAP system (config: `vitest.e2e-real.config.ts`) | A stored session from a human sign-in | Never |

Plain `pnpm test` runs neither end-to-end suite.

## The CI-safe end-to-end suites

The end-to-end tests never import from `src/`. Each test starts a server the way a host would (a command plus arguments and environment) and talks MCP to it over stdio. Behind the server sit the HTTP fakes in `test/fixtures/`: `fake-xflow.ts` imitates the SAP OData services of both timesheet apps, and `fake-idp.ts` imitates an Entra-like identity provider. Each server runs with a throwaway `HOME`, and the stored session is written to the default location under it. The tests never touch your real `~/.config/xflow-timesheet/`. All fixture data is fake: Acme, Globex and NovaLabs, and personnel number 08765432.

A global setup (`test/e2e/helpers/global-setup.ts`) prepares the artifacts once per run:

- **repo build**: `pnpm build`, launched through `bin/xflow-timesheet-mcp.js`.
- **npm-installed**: `npm pack`, then `npm install -g --prefix <tmp>`, then the installed `xflow-timesheet-mcp`.
- **mcpb**: `build/*.mcpb`, unpacked with `mcpb unpack`. It is launched from `manifest.json` the way Claude Desktop launches it: the `server.mcp_config` command and arguments with `${__dirname}` substituted, and the environment built from `user_config`.

| File | Covers |
| --- | --- |
| `install.test.ts` | The packed tarball installs all three binaries. Then `doctor`, `install-mcp --client claude-desktop` and `whoami` run, and the installed MCP server completes a read flow (`session_status`, `std_days`) and a write flow (a dry run, then `std_fill`, then `std_entries`). |
| `mcpb.test.ts` | The bundle layout, with Playwright external and no browser inside. The tool list matches the manifest's `tools` array exactly. The same read and write flows run with blank optional fields passed both as `""` and as the literal `${user_config.X}`, and no blank value may leak into a request. A configured SAP client is pinned on every request. |
| `user-flows.test.ts` | The scenarios from `specs/user-flows-timesheets.md`, run against every prepared server: see the missing days, fill the open period, verify; book a chargeable sales order by its code with the only item filled in automatically; split days across two projects in the multiproject grid and read the proportions back; apply the staffing plan. |
| `sso-renewal.test.ts` | Sign in once with credentials and a one-time code, which leaves a browser profile behind. Then the SAP session expires, the server restarts, and the next call renews the session silently with no form posted. If the identity provider has also forgotten the browser, the tools ask for `sso_login` instead. Uses a real headless Chromium. |

A test that documents a known product bug is marked `it.fails` or `it.todo`, with a comment explaining the bug. When the bug is fixed, an `it.fails` test starts failing as a reminder to turn it into a normal test.

### Running them locally

```bash
pnpm install
pnpm exec playwright install chromium
pnpm test:e2e
```

If there is no `build/*.mcpb`, the global setup builds one with `pnpm build:mcpb`. In CI, where `CI` is set, a missing bundle fails the run instead. Each suite has a gate. All gates are on under `pnpm test:e2e`, and you set one to `0` to leave that suite out:

| Variable | Suite |
| --- | --- |
| `XFLOW_INSTALL_E2E` | npm pack + install (`install.test.ts`, and the npm-installed target of the user flows) |
| `XFLOW_MCPB_E2E` | The `.mcpb` (`mcpb.test.ts`, and the mcpb target of the user flows and SSO renewal) |
| `XFLOW_BROWSER_E2E` | Silent SSO renewal (needs Chromium) |

For example, to iterate on the user flows against the repo build only:

```bash
XFLOW_INSTALL_E2E=0 XFLOW_MCPB_E2E=0 pnpm test:e2e test/e2e/user-flows.test.ts
```

### In CI

`.github/workflows/ci.yml` runs every code check in one workflow: lint and type-check, the unit tests, and the end-to-end suites. On Linux the e2e job runs `pnpm build`, then `pnpm build:mcpb`, then `pnpm test:e2e` with every suite on, and uploads the `.mcpb` as a build artifact. On Windows it runs the packed-npm install and the user flows, without the bundle or a browser.

What runs depends on what changed:

- A pull request that only touches documentation (`website/`, `docs/`, Markdown files) skips every job.
- Linux and Windows run on every other pull request.
- macOS (unit tests plus the packed-npm e2e suites, in one job) runs on pushes to `main`, every Monday, on manual runs, and on pull requests that touch platform-sensitive files: `src/install/`, `scripts/`, `bin/`, `test/e2e/helpers/`, `package.json` or `pnpm-lock.yaml`. To run it on any branch, use `gh workflow run ci.yml --ref <branch>`.

Branch protection requires a single check, `ci-ok`. It passes when every job passed or was skipped, and fails if any job failed or was cancelled.

## The real-xflow suite

`test/e2e/real-xflow.test.ts` talks to the live SAP system with the session stored by a sign-in. It needs a human to sign in with SSO and two-factor authentication, so it is opt-in and never runs in CI.

1. Sign in once: `xflow-timesheet sso`, or `pnpm cli login` from a checkout. See [Sign in](/sap-fiori-timesheet-mcp/how-to/sign-in/).
2. Run the read-only checks:

   ```bash
   pnpm test:e2e:real
   ```

   These checks read the user, the profile, the calendar, entries, open days, value helps and the multiproject months. They change nothing.

3. To also exercise writes, opt in explicitly:

   ```bash
   XFLOW_E2E_WRITE=1 pnpm test:e2e:real
   ```

   The write tests touch only the current open month. They book Administration (`0077`) for one hour on a working day that still has missing hours. They never release standard entries to your manager, and they delete everything they create.

The suite uses your real configuration (see [Configuration](/sap-fiori-timesheet-mcp/reference/configuration/)), so it runs against whatever `XFLOW_LAUNCHPAD_URL` and `XFLOW_SESSION_FILE` point at.
