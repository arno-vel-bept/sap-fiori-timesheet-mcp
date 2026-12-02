---
title: Releases and versioning
description: How versions are numbered, what each commit type does to the version, and how a release reaches GitHub, the .mcpb bundle and npm.
sidebar:
  order: 7
---

<span class="doc-kind">Reference</span>

Every release ships three things from one workflow run: a GitHub release tagged `v<version>`, the Claude Desktop bundle `sap-fiori-timesheet-mcp-<version>.mcpb` attached to it, and the `sap-fiori-timesheet-mcp` package on npm. They always carry the same version. Release notes for each version are in [`CHANGELOG.md`](https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/blob/main/CHANGELOG.md). The contributor-facing version of this page is [`CONTRIBUTING.md`](https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/blob/main/CONTRIBUTING.md).

## Where to get a release

| Artifact | Where | Used by |
| --- | --- | --- |
| `.mcpb` bundle | Assets of the [GitHub release](https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/releases) | [Claude Desktop](/sap-fiori-timesheet-mcp/install/claude-desktop/) |
| npm package | [`sap-fiori-timesheet-mcp`](https://www.npmjs.com/package/sap-fiori-timesheet-mcp), dist-tag `latest` | [The CLI](/sap-fiori-timesheet-mcp/install/cli/) and [other MCP clients](/sap-fiori-timesheet-mcp/install/other-mcp-clients/) |
| Pre-release | GitHub release flagged *Pre-release*; npm dist-tag `next` (`npm install sap-fiori-timesheet-mcp@next`) | Testers |

npm packages are published with [provenance](https://docs.npmjs.com/generating-provenance-statements): the npm page links each version to the workflow run and commit that built it.

## Version numbers

Versions follow [Semantic Versioning](https://semver.org/). The version is stored in four files, which release-please bumps together and CI checks against each other (`scripts/check-versions.mjs`, then `test/mcpb-manifest.test.ts`):

| File | Field |
| --- | --- |
| `package.json` | `"version"` |
| `manifest.json` (the MCPB manifest) | `"version"` |
| `src/version.ts` | `VERSION`, on the line annotated `x-release-please-version` |
| `.release-please-manifest.json` | `"."` |

## What each commit type does

Commits on `main` follow [Conventional Commits](https://www.conventionalcommits.org/). The next version is the largest bump among the commits since the last release.

| Commit | Bump while `0.x` | Bump from `1.0.0` | Changelog section |
| --- | --- | --- | --- |
| `feat:` | minor | minor | Features |
| `fix:` | patch | patch | Bug Fixes |
| `perf:` | patch | patch | Performance Improvements |
| `revert:` | patch | patch | Reverts |
| `!` after the type, or a `BREAKING CHANGE:` footer | minor | major | ⚠ BREAKING CHANGES |
| `docs:`, `refactor:`, `test:`, `build:`, `ci:`, `chore:`, `style:` | none on their own | none on their own | hidden |
| A `Release-As: <version>` footer | exactly `<version>` | exactly `<version>` | none of its own |

## Release pipeline

`.github/workflows/release.yml` runs on every push to `main`:

1. **release-please** compares `main` with the last release. If releasable commits have landed, it opens or updates a release PR (`chore(main): release <version>`) that bumps the four version files and prepends the new section to `CHANGELOG.md`.
2. **Merging the release PR** makes release-please tag the merge commit `v<version>` and create the GitHub release, with the changelog section as its notes.
3. **publish** runs only when step 2 created a release. It checks out the tag, builds `dist/` and the `.mcpb`, attaches the bundle to the release, flags the release as a pre-release if the version has a suffix such as `-rc.1`, and runs `npm publish --provenance --access public`, using dist-tag `next` for pre-releases. It authenticates to npm with [trusted publishing](https://docs.npmjs.com/trusted-publishers) (OIDC), so no npm token is stored in the repository.

Each publish step skips work that is already done: an attached bundle is not uploaded again and a version already on npm is not republished. Re-running a release run is therefore a no-op for the parts that succeeded.

`.github/workflows/ci.yml` (lint, type-check, unit and end-to-end tests, and a test build of the bundle) runs on pull requests and pushes that change code. It does not release anything, and `publish` does not wait for it: on the merge commit the two run side by side.

## Pre-releases and forced versions

A `Release-As:` footer in the body of a commit on `main` sets the next version explicitly, whatever the commit types say:

```bash
git commit --allow-empty -m "chore: release 0.6.0-rc.1" -m "Release-As: 0.6.0-rc.1"
```

A version with a pre-release suffix is published as a pre-release, as described above. While the current version is a pre-release, set each following version with `Release-As:` as well (the next candidate, then the final version). Without a footer, release-please keeps the suffix and would propose, for example, `0.6.1-rc.1` after `0.6.0-rc.1`.

## One-time repository setup

These settings live outside the repository; [`CONTRIBUTING.md`](https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/blob/main/CONTRIBUTING.md#one-time-setup-for-maintainers) has the step-by-step version.

| Setting | Where | Value |
| --- | --- | --- |
| Let Actions open the release PR | GitHub → Settings → Actions → General | **Allow GitHub Actions to create and approve pull requests** |
| npm trusted publisher | npmjs.com → package → Settings → Trusted publishing → GitHub Actions | `arno-vel-bept` / `sap-fiori-timesheet-mcp` / `release.yml`, no environment, allowed action **npm publish** |
| Token lockdown (after the first trusted publish) | npmjs.com → package → Settings → Publishing access | **Require two-factor authentication and disallow tokens** |
| CI on the release PR (needed to merge it, as `main` requires the test checks) | GitHub → Settings → Secrets → Actions | `RELEASE_PLEASE_TOKEN`: a fine-grained token with Contents and Pull requests write. Without it, close and reopen the release PR to start CI. |
