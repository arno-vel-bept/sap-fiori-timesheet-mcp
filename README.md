# SAP Fiori Timesheet (xflow-timesheet)

[![npm version](https://img.shields.io/npm/v/sap-fiori-timesheet-mcp.svg)](https://www.npmjs.com/package/sap-fiori-timesheet-mcp)
[![license](https://img.shields.io/npm/l/sap-fiori-timesheet-mcp.svg)](LICENSE)
[![CI](https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/actions/workflows/ci.yml)

Fill in and check your **SAP Fiori** timesheets by asking your AI assistant (Claude, Cursor,
VS Code with GitHub Copilot, OpenCode, …) or from the terminal. It is a local MCP server and a CLI
for the _Standard timesheet_ and _Multiproject timesheet_ apps. It was built for the xflow portal
and works with any Fiori system that runs the same two apps. Runs on macOS, Windows and Linux.

**Documentation: https://arno-vel-bept.github.io/sap-fiori-timesheet-mcp/** (also in
[French](https://arno-vel-bept.github.io/sap-fiori-timesheet-mcp/fr/) and
[German](https://arno-vel-bept.github.io/sap-fiori-timesheet-mcp/de/)): step-by-step setup for each
assistant, everyday tasks, and the full reference. This README is the short version.

## Quick start

You need [Node.js](https://nodejs.org/) 22.19 or newer (24.5 or newer on the 24 line; any current
LTS release qualifies). Node 20 still runs it, but SAP hosts that send an incomplete certificate
chain then need `NODE_EXTRA_CA_CERTS` (see [Troubleshooting](#troubleshooting-and-reporting-a-bug)).
Nothing else: the browser used to sign in is downloaded automatically the first time.

### Claude Desktop (macOS, Windows): one-click install

Download `sap-fiori-timesheet-mcp-<version>.mcpb` from the
[releases page](https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/releases) and double-click
it (or drag it onto the Claude Desktop window). Review the permissions, keep the default settings
on the xflow portal, and restart Claude Desktop. Details: [docs/mcpb.md](docs/mcpb.md).

### Claude Code, OpenCode

```bash
claude mcp add --scope user xflow-timesheet -- npx -y sap-fiori-timesheet-mcp@latest
```

```bash
opencode mcp add --global xflow-timesheet -- npx -y sap-fiori-timesheet-mcp@latest
```

### Cursor, VS Code and any other MCP client

Add this entry to the client's MCP configuration (VS Code calls the map `"servers"` and wants
`"type": "stdio"` in the entry):

```json
{
  "mcpServers": {
    "xflow-timesheet": {
      "command": "npx",
      "args": ["-y", "sap-fiori-timesheet-mcp@latest"]
    }
  }
}
```

On Windows, if the client cannot start `npx`, use `"command": "cmd"` with
`"args": ["/c", "npx", "-y", "sap-fiori-timesheet-mcp@latest"]`. Where each client keeps its file:
[Other MCP clients](https://arno-vel-bept.github.io/sap-fiori-timesheet-mcp/install/other-mcp-clients/).

### Sign in

Ask your assistant _"Sign me in to my timesheet"_, or run `xflow-timesheet sso`. A browser window
opens on your company's sign-in page; you type your password and approve the two-factor prompt
there, so the tool never sees them. After that, expired SAP sessions are renewed silently in the
background for as long as the identity provider remembers the browser.

Then ask, for example, _"Which days of this month are still empty?"_ or _"Book the 15th as
holiday, full day. Do a dry run first."_

### Not on the xflow portal?

Point the tool at your own Fiori launchpad with `XFLOW_LAUNCHPAD_URL`, for example in the server
entry:

```json
"env": { "XFLOW_LAUNCHPAD_URL": "https://your-fiori-host.example/sap/bc/ui2/flp#Shell-home" }
```

What your system must provide: [Another SAP system](https://arno-vel-bept.github.io/sap-fiori-timesheet-mcp/install/other-sap-systems/).

## Install the CLI

The `xflow-timesheet` command does everything the assistants can do. Try it without installing:

```bash
npx -y -p sap-fiori-timesheet-mcp xflow-timesheet sso
```

or put it on your PATH from a clone:

```bash
git clone https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp.git
cd sap-fiori-timesheet-mcp
npm install
npm run build
npm link        # puts xflow-timesheet and xflow-timesheet-mcp on your PATH
```

> `npm install -g git+https://…` is deliberately not the documented path: npm's global install of a
> git dependency can leave a dangling symlink into a temporary directory (npm/cli#2919). A tarball
> also works if you would rather hand someone a single file: `npm run build`, `npm pack`, then
> `npm install -g sap-fiori-timesheet-mcp-<version>.tgz` on the target machine.

Then, once:

```bash
xflow-timesheet sso              # sign in once in a real browser window
xflow-timesheet doctor           # checks Node, session, browser profile and the MCP registrations
xflow-timesheet install-mcp --client claude-code     # optional; or claude-desktop | cursor | vscode | opencode
```

`install-mcp` writes the server entry into the client's own configuration file at its standard
location on macOS, Windows or Linux, and keeps a `.bak` copy. Add `--npx` for an npx-based entry,
`--print` to only print the snippet, or `--config-path <file>` for a project-level file.

## CLI commands

All commands use the stored session; add `--json` for machine-readable output. Dates are
`YYYY-MM-DD`; `--from` / `--to` default to the current month. Every writing command accepts
`--dry-run` (print the plan, write nothing). The codes below (`0077`, `0081`, `900140`, …) are
xflow's; list your own with `std attendance-types`, `std chargeable-orders` and
`std non-chargeable-orders`.

### Standard timesheet (`std`)

```bash
xflow-timesheet std days                            # every working day: filled / MISSING, hours, entries
xflow-timesheet std open-days                       # only the days still missing hours
xflow-timesheet std jobcodes [0010 900140]          # which jobcodes the range contains (days, hours, share)
xflow-timesheet std staffing [--apply]              # MDS staffing plan; --apply books it on open days
xflow-timesheet std entries --from 2026-09-01 --to 2026-09-30
xflow-timesheet std calendar                        # target hours / period status per day
xflow-timesheet std info                            # profile, release settings
xflow-timesheet std favorites
xflow-timesheet std attendance-types [Holiday]      # AWART codes (query = case-sensitive substring)
xflow-timesheet std chargeable-orders [Globex]      # sales orders (RKDAUF) with client/partner/manager
xflow-timesheet std non-chargeable-orders [NovaLabs]   # receiver orders (RAUFNR)
xflow-timesheet std sales-order-items 3141993       # items (RKDPOS) of a sales order
xflow-timesheet std worklist

# book 8h on several days: non-chargeable order + attendance type
xflow-timesheet std fill 2026-09-03 2026-09-04 --order 900140 --attendance-type 0081 --hours 8 --short-text "dev"
# a working-day range, from a favorite (its default hours)
xflow-timesheet std fill 2026-09-08..2026-09-12 --favorite Holiday
# chargeable work
xflow-timesheet std fill 2026-09-15 --sales-order 3141993 --sales-order-item 000401 --attendance-type 0800 --hours 8
# make days contain exactly one item (existing entries on them are deleted first)
xflow-timesheet std set 2026-09-08..2026-09-12 --order 900140 --attendance-type 0081
# fill every open day of the range with its missing hours
xflow-timesheet std fill-open --attendance-type 0077

xflow-timesheet std update 000054598801 2026-09-01 --attendance-type 0800 --sales-order 3136787 --sales-order-item 000401 --hours 4
xflow-timesheet std remove 000054598801 000054598802   # by counter (see `std entries`)
xflow-timesheet std favorite add "Admin day" --attendance-type 0077 --hours 8
xflow-timesheet std favorite remove <id>
```

`--no-release` omits the release flag; profiles that approve directly approve on save anyway.

### Multiproject timesheet (`mp`)

```bash
xflow-timesheet mp months                 # months with status / totals
xflow-timesheet mp month 2026-09          # projects x days grid
xflow-timesheet mp favorites
xflow-timesheet mp stats 2026-09 [--from --to]   # projects in a day/range/month with hours and %
# allocate hours per day to a project (column created if new; 0 clears a day)
xflow-timesheet mp allocate 2026-09 --order 900140 --attendance-type 0081 --day 2026-09-03=4 --day 2026-09-04=8 --text "dev"
xflow-timesheet mp allocate 2026-09 --attendance-type 0077 --range 2026-09-08..2026-09-12 --hours 2
# several projects per day over a range in one save
xflow-timesheet mp plan 2026-09 --range 2026-09-08..2026-09-12 --slot order=900140,attendance=0081:2 --slot attendance=0077:6
# rewrite a range to proportions of the target hours (--mode whole-days | every-day; preview with --dry-run)
xflow-timesheet mp balance 2026-09 --range 2026-09-01..2026-09-12 --slot order=900140,attendance=0081:60% --slot attendance=0077:40% --dry-run
xflow-timesheet mp clear 2026-09 --order 900140 --attendance-type 0081 --dates 2026-09-03,2026-09-04
```

### Session and exploration

```bash
xflow-timesheet sso                       # sign in in a browser window
xflow-timesheet sso --no-interactive      # renew without a window (exit 3 if a sign-in is needed)
xflow-timesheet session status            # what is stored, and whether the identity is remembered
xflow-timesheet logout                    # delete the SAP session, keep the remembered identity
xflow-timesheet logout --forget-identity  # also delete the browser profile (full sign-in next time)
xflow-timesheet whoami                    # checks the session against SAP
xflow-timesheet http get '/sap/opu/odata/sap/ZHCM_TIMESHEET_MAN_SRV/$metadata'
```

### Exit codes

| Code | Meaning                                                                                       |
| ---- | --------------------------------------------------------------------------------------------- |
| `0`  | Success.                                                                                      |
| `1`  | Usage error, or no session stored.                                                            |
| `2`  | The identity provider rejected the login (bad email or password, cancelled, timed out).      |
| `3`  | The session expired and could not be renewed silently: run `xflow-timesheet sso`.             |
| `4`  | SAP rejected something. Details are printed; per-day commands still print the days that worked. |

## MCP server

`npx sap-fiori-timesheet-mcp` starts the server over stdio with no subcommand (the package's `bin`
carries that name, the same pattern as `@playwright/mcp`). `xflow-timesheet-mcp` is the same
launcher for local installs.

Tools: `session_status`, `sso_login`, `login_start` / `login_submit_otp` / `login_wait`,
`logout`, `std_info`, `std_days`, `std_open_days`, `std_calendar`, `std_entries`,
`std_jobcodes`, `std_staffing`, `std_staffing_apply`, `std_favorites`,
`std_favorite_add`, `std_favorite_remove`, `std_attendance_types`,
`std_chargeable_orders`, `std_non_chargeable_orders`, `std_sales_order_items`,
`std_worklist`, `std_fill`, `std_set`, `std_fill_open`, `std_update`, `std_remove`,
`mp_months`, `mp_month`, `mp_stats`, `mp_favorites`, `mp_allocate`,
`mp_allocate_many`, `mp_balance`, `mp_clear`. Every one is described in the
[MCP tools reference](https://arno-vel-bept.github.io/sap-fiori-timesheet-mcp/reference/mcp-tools/).

`sso_login` is the normal way to sign in. For unattended setups there is also a credential mode:
`login_start {email, password}` drives the Microsoft sign-in form headlessly and returns
`otp_required` (answer with `login_submit_otp {code}`), `number_match` (approve in the
Authenticator app, then `login_wait`) or `done`. `email` and `password` can come from
`XFLOW_EMAIL` / `XFLOW_PASSWORD` in the server's `env` block instead; the second factor always comes
from a live prompt. Credentials are never written to disk, only the resulting SAP cookies. Read
[Security](https://arno-vel-bept.github.io/sap-fiori-timesheet-mcp/explanation/security/) before
using it.

## Configuration

Everything is optional.

| Variable                         | Purpose                                                                                                                                    | Default                                  |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| `XFLOW_LAUNCHPAD_URL`            | Fiori launchpad URL (also determines the SAP host)                                                                                         | the xflow portal's launchpad             |
| `XFLOW_SAP_CLIENT`               | SAP client (`sap-client`), if your system needs one pinned, e.g. `006`                                                                     | none                                     |
| `XFLOW_LANGUAGE`                 | SAP logon language                                                                                                                         | `EN`                                     |
| `XFLOW_SESSION_FILE`             | where the SAP session cookies are stored                                                                                                   | `~/.config/xflow-timesheet/session.json` |
| `XFLOW_PROFILE_DIR`              | persistent browser profile that remembers the identity-provider sign-in                                                                    | `~/.config/xflow-timesheet/profile`      |
| `XFLOW_BROWSER_CHANNEL`          | `chromium` (bundled) or `chrome` (your installed Google Chrome; some identity providers throttle automation-flavoured Chromium)           | `chromium`                               |
| `XFLOW_EMAIL` / `XFLOW_PASSWORD` | credentials for the credential mode (`login`, `login_start`)                                                                               | prompted                                 |

`~` is your home folder on every platform; on Windows that is `%USERPROFILE%\.config\xflow-timesheet\`.
MCP clients take the variables from the server entry's `env` block. For the CLI, set them in your
shell (`export VAR="…"` in zsh or bash, `$env:VAR = "…"` in PowerShell); the tool does not read a
`.env` file (`.env.example` only lists the variables). How to make them permanent on each system:
[Configuration](https://arno-vel-bept.github.io/sap-fiori-timesheet-mcp/reference/configuration/).

## Where things are stored

- The short-lived **SAP session cookies**: `~/.config/xflow-timesheet/session.json` (mode 0600).
- The long-lived **identity-provider sign-in**: only inside a dedicated Chromium profile at
  `~/.config/xflow-timesheet/profile` (mode 0700). It is what lets the identity provider issue a new
  SAP session without showing a form.
- The **sign-in browser** (about 150 MB): Playwright's cache, `~/Library/Caches/ms-playwright`
  (macOS), `%LOCALAPPDATA%\ms-playwright` (Windows) or `~/.cache/ms-playwright` (Linux).

Passwords, one-time codes and cookie values are never logged. Why the design keeps these apart:
[How sign-in works](https://arno-vel-bept.github.io/sap-fiori-timesheet-mcp/explanation/how-authentication-works/).

## Troubleshooting and reporting a bug

Start with `xflow-timesheet doctor`. Common cases (all covered in
[Troubleshoot](https://arno-vel-bept.github.io/sap-fiori-timesheet-mcp/how-to/troubleshoot/)):

- **The first sign-in times out in Claude Desktop.** The browser download (about 150 MB) can take
  longer than one tool call. Ask again a minute later.
- **The client cannot find `npx`.** On macOS and Linux with Node from `nvm` or similar, apps started
  from the Dock or menu do not see it: put the full path from `which npx` in `"command"`. On
  Windows, run it through `cmd /c` (see the quick start).
- **"fetch failed" or `UNABLE_TO_VERIFY_LEAF_SIGNATURE`.** The SAP host sends an incomplete
  certificate chain. Node 22.19+ or 24.5+ fetches the missing intermediate itself, with verification
  left on. On older Node, save the intermediate as PEM and set `NODE_EXTRA_CA_CERTS` to its path in
  the server's environment.
- **Linux: the sign-in browser does not start.** Install Chromium's system libraries once with
  `npx playwright install-deps chromium`. Signing in also needs a desktop for the window (WSLg works
  on Windows).

Every failure is meant to be reportable as it is: MCP tools return the message followed by a
`Diagnostics: {…}` object (`diagnostics.kind` is one of `no_cookies`, `redirect`, `unauthorized`,
`login_page`, `cookies_rejected`, `needs_sign_in` or `network`), and the CLI prints the same as a
`Diagnostics:` line on stderr. The server logs one line per tool call and every step of the session
check (`auth: …`) to stderr; Claude Desktop keeps that log in `~/Library/Logs/Claude/` (macOS) or
`%APPDATA%\Claude\logs\` (Windows), in `mcp-server-SAP Fiori Timesheet (xflow).log`.

A useful [issue](https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/issues) contains the
`Diagnostics` object, the `auth:` and `tool …` log lines around the failure, the version
(`xflow-timesheet --version`), your operating system, and how you signed in. Do not include cookie
values, passwords or one-time codes.

## More documentation in this package

- [docs/user-guide.md](docs/user-guide.md): every user flow with concrete CLI and MCP examples.
- [docs/mcpb.md](docs/mcpb.md): the Claude Desktop bundle, its settings, and how it is built.
- [docs/api-notes.md](docs/api-notes.md): the recorded OData protocol of both apps (entity sets,
  filters, the `$batch` write format, the CATS lock).

## Development

Test-driven: every feature starts with a failing test. No real credentials are needed to run the
suite.

```bash
pnpm install
pnpm test          # all tests (fake identity provider, fake SAP services, CLI, MCP)
pnpm typecheck
pnpm lint
pnpm build:mcpb    # the Claude Desktop bundle, in build/
pnpm --dir website dev   # the documentation site
```

The sign-in flow is tested against `test/fixtures/fake-idp.ts`, a small HTTP server that reproduces
the Entra ID pages and element ids (`loginfmt`, `passwd`, `otc`, `idSIButton9`,
`idRichContext_DisplaySign`, …) and a fake launchpad that sets cookies once the handshake
completes. `test/fixtures/fake-xflow.ts` is an in-memory imitation of the three SAP services, used by
the domain, CLI and MCP tests. More in the
[testing reference](https://arno-vel-bept.github.io/sap-fiori-timesheet-mcp/reference/testing/).

```
src/auth/sso-login.ts         Playwright state machine for the Entra ID handshake
src/auth/login-flow.ts        step-wise wrapper (start / submitOtp) for MCP clients
src/auth/prompts.ts           terminal CredentialProvider (hidden password input)
src/auth/session-store.ts     cookie persistence + Cookie header builder
src/sap/client.ts             cookie-authenticated HTTP client (CSRF, OData errors, expiry)
src/sap/odata.ts              OData v2 helpers ($filter, dates, $batch)
src/timesheet/standard.ts     Standard timesheet domain client
src/timesheet/multiproject.ts Multiproject timesheet domain client (+ lock.ts)
src/cli/main.ts               commander CLI (runCli() is testable in-process)
src/cli/timesheet-commands.ts std / mp commands
src/mcp/server.ts             MCP tools (createMcpServer()), run.ts = stdio entry
src/config.ts                 env/flag resolution
```
