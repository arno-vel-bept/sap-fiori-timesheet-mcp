---
title: Releases und Versionierung
description: Wie Versionen nummeriert werden, was jeder Commit-Typ mit der Version macht und wie ein Release zu GitHub, ins .mcpb-Bundle und auf npm gelangt.
---

Jedes Release liefert aus einem einzigen Workflow-Lauf drei Dinge aus: ein GitHub-Release mit dem Tag `v<version>`, das daran angehängte Claude-Desktop-Bundle `sap-fiori-timesheet-mcp-<version>.mcpb` und das Paket `sap-fiori-timesheet-mcp` auf npm. Alle drei tragen immer dieselbe Version. Die Release Notes jeder Version stehen in [`CHANGELOG.md`](https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/blob/main/CHANGELOG.md). Die Fassung dieser Seite für Mitwirkende ist [`CONTRIBUTING.md`](https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/blob/main/CONTRIBUTING.md).

## Wo Sie ein Release bekommen

| Artefakt | Wo | Für |
| --- | --- | --- |
| `.mcpb`-Bundle | Assets des [GitHub-Release](https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/releases) | [Claude Desktop](/sap-fiori-timesheet-mcp/de/install/claude-desktop/) |
| npm-Paket | [`sap-fiori-timesheet-mcp`](https://www.npmjs.com/package/sap-fiori-timesheet-mcp), Dist-Tag `latest` | [Die CLI](/sap-fiori-timesheet-mcp/de/install/cli/) und [andere MCP-Clients](/sap-fiori-timesheet-mcp/de/install/other-mcp-clients/) |
| Vorabversion | GitHub-Release mit der Markierung *Pre-release*; npm-Dist-Tag `next` (`npm install sap-fiori-timesheet-mcp@next`) | Tester |

npm-Pakete werden mit [Provenance](https://docs.npmjs.com/generating-provenance-statements) veröffentlicht: Die npm-Seite verknüpft jede Version mit dem Workflow-Lauf und dem Commit, aus dem sie gebaut wurde.

## Versionsnummern

Die Versionen folgen [Semantic Versioning](https://semver.org/). Die Version steht in vier Dateien, die release-please gemeinsam anhebt und die die CI gegeneinander prüft (`scripts/check-versions.mjs`, dann `test/mcpb-manifest.test.ts`):

| Datei | Feld |
| --- | --- |
| `package.json` | `"version"` |
| `manifest.json` (das MCPB-Manifest) | `"version"` |
| `src/version.ts` | `VERSION`, in der mit `x-release-please-version` markierten Zeile |
| `.release-please-manifest.json` | `"."` |

## Was jeder Commit-Typ bewirkt

Commits auf `main` folgen den [Conventional Commits](https://www.conventionalcommits.org/). Die nächste Version ergibt sich aus dem größten Versionssprung unter den Commits seit dem letzten Release.

| Commit | Sprung bei `0.x` | Sprung ab `1.0.0` | Abschnitt im Changelog |
| --- | --- | --- | --- |
| `feat:` | Minor | Minor | Features |
| `fix:` | Patch | Patch | Bug Fixes |
| `perf:` | Patch | Patch | Performance Improvements |
| `revert:` | Patch | Patch | Reverts |
| `!` nach dem Typ oder eine Fußzeile `BREAKING CHANGE:` | Minor | Major | ⚠ BREAKING CHANGES |
| `docs:`, `refactor:`, `test:`, `build:`, `ci:`, `chore:`, `style:` | für sich allein keiner | für sich allein keiner | ausgeblendet |
| Eine Fußzeile `Release-As: <version>` | genau `<version>` | genau `<version>` | kein eigener |

## Release-Pipeline

`.github/workflows/release.yml` läuft bei jedem Push auf `main`:

1. **release-please** vergleicht `main` mit dem letzten Release. Sind seitdem Commits hinzugekommen, die ein Release auslösen, öffnet oder aktualisiert es einen Release-PR (`chore(main): release <version>`), der die vier Versionsdateien anhebt und den neuen Abschnitt oben in `CHANGELOG.md` einfügt.
2. **Das Mergen des Release-PR** veranlasst release-please, den Merge-Commit mit `v<version>` zu taggen und das GitHub-Release anzulegen, mit dem Changelog-Abschnitt als Release Notes.
3. **publish** läuft nur, wenn Schritt 2 ein Release angelegt hat. Der Job checkt den Tag aus, baut `dist/` und die `.mcpb`, hängt das Bundle an das Release an, markiert das Release als Vorabversion, wenn die Version ein Suffix wie `-rc.1` hat, und führt `npm publish --provenance --access public` aus, bei Vorabversionen mit dem Dist-Tag `next`. Bei npm authentifiziert er sich per [Trusted Publishing](https://docs.npmjs.com/trusted-publishers) (OIDC), sodass kein npm-Token im Repository gespeichert ist.

Jeder Veröffentlichungsschritt überspringt bereits erledigte Arbeit: Ein schon angehängtes Bundle wird nicht erneut hochgeladen, und eine Version, die schon auf npm liegt, wird nicht noch einmal veröffentlicht. Einen Release-Lauf erneut zu starten, ändert an den bereits erfolgreichen Teilen also nichts.

`.github/workflows/ci.yml` (Lint, Typprüfung, Unit- und End-to-End-Tests sowie ein Testbuild des Bundles) läuft bei Pull Requests und Pushes, die Code ändern. Dieser Workflow veröffentlicht nichts, und `publish` wartet nicht auf ihn: Auf dem Merge-Commit laufen beide parallel.

## Vorabversionen und erzwungene Versionen

Eine Fußzeile `Release-As:` im Text eines Commits auf `main` legt die nächste Version ausdrücklich fest, ganz gleich, was die Commit-Typen sagen:

```bash
git commit --allow-empty -m "chore: release 0.6.0-rc.1" -m "Release-As: 0.6.0-rc.1"
```

Eine Version mit Vorabversions-Suffix wird, wie oben beschrieben, als Vorabversion veröffentlicht. Solange die aktuelle Version eine Vorabversion ist, legen Sie auch jede folgende Version per `Release-As:` fest (den nächsten Kandidaten, dann die endgültige Version). Ohne Fußzeile behält release-please das Suffix bei und würde z. B. nach `0.6.0-rc.1` die Version `0.6.1-rc.1` vorschlagen.

## Einmalige Einrichtung des Repositorys

Diese Einstellungen liegen außerhalb des Repositorys; [`CONTRIBUTING.md`](https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/blob/main/CONTRIBUTING.md#one-time-setup-for-maintainers) enthält die Schritt-für-Schritt-Anleitung.

| Einstellung | Wo | Wert |
| --- | --- | --- |
| Actions den Release-PR öffnen lassen | GitHub → Settings → Actions → General | **Allow GitHub Actions to create and approve pull requests** |
| Trusted Publisher bei npm | npmjs.com → Paket → Settings → Trusted publishing → GitHub Actions | `arno-vel-bept` / `sap-fiori-timesheet-mcp` / `release.yml`, kein Environment, erlaubte Aktion **npm publish** |
| Tokens sperren (nach der ersten Veröffentlichung per Trusted Publishing) | npmjs.com → Paket → Settings → Publishing access | **Require two-factor authentication and disallow tokens** |
| CI auf dem Release-PR (nötig, um ihn zu mergen, da `main` die Testchecks verlangt) | GitHub → Settings → Secrets → Actions | `RELEASE_PLEASE_TOKEN`: ein Fine-grained Token mit Schreibrechten für Contents und Pull requests. Ohne dieses Token schließen Sie den Release-PR und öffnen ihn wieder, um die CI zu starten. |
