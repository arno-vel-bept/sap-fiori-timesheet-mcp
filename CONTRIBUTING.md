# Contributing

## Development

```bash
pnpm install
pnpm typecheck
pnpm test:unit                   # what CI runs on Linux and Windows (macOS after merge)
node scripts/check-versions.mjs  # the version files agree (CI runs this first)
```

Node 22 and pnpm 10 (the version pinned in `package.json`'s `packageManager`). The
documentation site lives in [`website/`](website/README.md). It is published in English, French and
German: a change to an English page goes with the same change to its `fr/` and `de/` twins (see
[`website/TRANSLATING.md`](website/TRANSLATING.md)).

## Commit messages

Every commit that lands on `main` follows [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>[(scope)][!]: <description>

[body]

[footer(s)]
```

The release tooling reads the commits as they land on `main`. With a squash merge that is the
single squashed commit, whose title GitHub takes from the PR title (or from the only commit, for
a one-commit PR), so give the PR a conventional title. With a merge commit or a rebase merge,
every commit of the branch lands on `main`, so each of them needs a conventional message. The
merge commit itself (`Merge pull request …`) is ignored.

The type decides whether a commit triggers a release, how the version moves, and whether it
appears in [`CHANGELOG.md`](CHANGELOG.md):

| Commit | Version bump while `0.x` | Version bump from `1.0.0` | In the changelog |
| --- | --- | --- | --- |
| `feat:` | minor (`0.5.3` → `0.6.0`) | minor | Features |
| `fix:` | patch (`0.5.3` → `0.5.4`) | patch | Bug Fixes |
| `perf:` | patch | patch | Performance Improvements |
| `revert:` | patch | patch | Reverts |
| `feat!:`, `fix!:` …, or a `BREAKING CHANGE:` footer | minor | **major** | listed first, under ⚠ BREAKING CHANGES |
| `docs:`, `refactor:`, `test:`, `build:`, `ci:`, `chore:`, `style:` | none on their own | none on their own | hidden |

When several commits are waiting, the largest bump wins. Commits of the hidden types never
trigger a release on their own, but they ship in the next release that happens. Breaking
changes bump only the minor version before 1.0 (`bump-minor-pre-major` in
[`release-please-config.json`](release-please-config.json)).

## How a release happens

Releases are automated by [release-please](https://github.com/googleapis/release-please) in
[`.github/workflows/release.yml`](.github/workflows/release.yml). Nobody edits a version number
or the changelog by hand.

1. **Every push to `main`** runs release-please. If there are releasable commits since the last
   release, it opens a release PR titled `chore(main): release <version>`, or updates the one
   already open. The PR bumps the version in all four files that carry it (`package.json`,
   `manifest.json`, `src/version.ts` and `.release-please-manifest.json`) and prepends the new
   section to `CHANGELOG.md`.
2. **Merging the release PR** is the decision to release. On that push release-please tags the
   merge commit `v<version>` and creates the GitHub release, with the changelog section as its
   notes.
3. In the same workflow run, a dependent `publish` job checks out the tag and:
   - builds `dist/` and the `.mcpb` bundle (`pnpm build`, `pnpm build:mcpb`);
   - attaches `sap-fiori-timesheet-mcp-<version>.mcpb` to the GitHub release;
   - publishes the package to npm with `npm publish --provenance --access public`,
     authenticated with npm trusted publishing (OIDC).

Both the bundle and the npm package come from the single `release_created` output of the
release-please step, so the GitHub release and the npm version cannot drift apart.

**Re-running is safe.** Each publish step checks first: an `.mcpb` that is already attached is
left alone, and a version that is already on npm is not published again. If a release run fails
half-way (for example because the npm side was not set up yet), fix the cause and use **Re-run
failed jobs** on that workflow run. Re-running only the failed jobs keeps the `release-please`
job's outputs. A fresh run of the whole workflow does not publish anything, because the release
already exists.

### Pre-releases

To publish a release candidate, put a `Release-As:` footer with a pre-release version in the
body of a commit that lands on `main`. That can be the body of a squash merge, or an empty commit
pushed by a maintainer:

```bash
git commit --allow-empty -m "chore: release 0.6.0-rc.1" -m "Release-As: 0.6.0-rc.1"
```

release-please then opens a release PR for `0.6.0-rc.1`. When it is merged, the GitHub release
is flagged as a pre-release and npm gets the version under the `next` dist-tag, so
`npm install sap-fiori-timesheet-mcp` still resolves to the latest stable version. Testers
install the candidate with `npm install sap-fiori-timesheet-mcp@next`.

While the current version is a pre-release, keep using `Release-As:` for every release until
the final one. release-please keeps the pre-release suffix when it bumps on its own (a `fix:`
after `0.6.0-rc.1` would propose `0.6.1-rc.1`). Set the next candidate (`Release-As: 0.6.0-rc.2`)
or the final version (`Release-As: 0.6.0`) explicitly.

### Forcing a version

The same footer forces any version, for example to go to `1.0.0`:

```bash
git commit --allow-empty -m "chore: release 1.0.0" -m "Release-As: 1.0.0"
```

The newest `Release-As:` footer since the last release wins over whatever the commit types
would have produced. It applies once; the release after it is computed from commit types again.

## One-time setup for maintainers

These settings live outside the repository. They are needed once, before the first release
goes through `release.yml`.

1. **Let Actions open the release PR.** In the GitHub repository, open Settings → Actions →
   General → Workflow permissions, and tick **Allow GitHub Actions to create and approve pull
   requests**.
2. **Add npm trusted publishing.** On npmjs.com, open the package → Settings → Trusted
   publishing, choose **GitHub Actions** and fill in:
   - Organization or user: `arno-vel-bept`
   - Repository: `sap-fiori-timesheet-mcp`
   - Workflow filename: `release.yml`
   - Environment name: leave empty
   - Allowed actions: tick **npm publish**. Configurations created after September 2026 allow
     only `npm stage publish` by default. Without `npm publish`, the publish step fails with an
     authentication error.

   npm does not check the configuration when you save it; mistakes show up as `ENEEDAUTH` at
   publish time. A configuration that has not been used for a successful publish within two days
   expires, so add it shortly before merging the first release PR. Provenance comes with
   trusted publishing automatically: the repository is public and `package.json`'s
   `repository.url` points at it.
3. **Lock down tokens** once a release has gone through trusted publishing. In the package's
   Settings → Publishing access, select **Require two-factor authentication and disallow
   tokens**, then delete the old `NPM_TOKEN` repository secret and revoke the token on npm. The
   workflow no longer reads it.
4. **Let CI run on the release PR (needed to merge it).** A PR opened with the workflow's
   default `GITHUB_TOKEN` does not trigger other workflows, and `main` requires the `test`
   checks, so without one of these two fixes the release PR cannot be merged. Either close and reopen the release PR before merging it (a human
   reopening it starts CI; this has to be repeated after release-please updates the PR), or
   add a repository secret `RELEASE_PLEASE_TOKEN` holding a fine-grained personal access token,
   or a GitHub App token, with **Contents** and **Pull requests** read/write on this
   repository only. `release.yml` uses it when it is set and falls back to `GITHUB_TOKEN`
   otherwise.

Without trusted publishing, a granular npm access token with **Bypass 2FA** (the account's 2FA
is passkey-only, so CI can't answer a 2FA prompt) still works as a stopgap: add it as the
`NPM_TOKEN` secret and pass it to the publish step as `NODE_AUTH_TOKEN`. npm is removing direct
publishing with such tokens in January 2027, so trusted publishing is the supported path.
