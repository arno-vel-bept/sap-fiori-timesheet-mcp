---
title: Architektur
description: Wie der Code aufgebaut ist, wie sich CLI und MCP-Server eine gemeinsame Engine teilen, wie das Bundle gebaut und wie alles getestet wird.
---

## Eine Engine, zwei Frontends

```
src/auth/sso-login.ts         Playwright-Zustandsautomat für den Handshake mit dem Identitätsanbieter
src/auth/session-manager.ts   cached → silent → credentials → interactive; Single-Flight, Profilsperre
src/auth/browser.ts           persistentes Chromium-Profil, Browserinstallation beim ersten Start
src/auth/login-flow.ts        schrittweiser Wrapper (start / submitOtp / wait) für die MCP-Anmelde-Tools
src/auth/session-store.ts     session.json (0600) und Aufbau des Cookie-Headers
src/sap/client.ts             Cookie-authentifizierter HTTP-Client: CSRF-Token, OData-Fehler, Ablauferkennung
src/sap/odata.ts              OData-v2-Hilfsfunktionen ($filter, Datumswerte, $batch)
src/timesheet/standard.ts     Domänen-Client für Standard Timesheet
src/timesheet/multiproject.ts Domänen-Client für Multiproject Timesheet (+ lock.ts)
src/cli/main.ts               Commander-CLI; runCli() ist im selben Prozess testbar
src/cli/timesheet-commands.ts std- und mp-Befehle
src/mcp/server.ts             MCP-Tools (createMcpServer()); run.ts ist der stdio-Einstiegspunkt
src/config.ts                 Auflösung von Umgebungsvariablen und Optionen
```

Die CLI und der MCP-Server sind bewusst schlank: Beide lösen die Konfiguration auf, holen sich eine Sitzung vom `SessionManager`, erzeugen einen `SapClient` und rufen dieselben Domänenklassen auf. Ein CLI-Befehl und das zugehörige MCP-Tool liefern deshalb dieselbe Struktur zurück (mit `--json` zeigt die CLI sie an). Der einzige gewollte Unterschied betrifft die Frage, wer ein Anmeldefenster öffnen darf: der `sso`-Befehl der CLI und das MCP-Tool `sso_login`, sonst nichts.

## Schichtgrenzen im Code

Die Ordner unter `src/` sind Schichten. Ein Modul darf aus seiner eigenen Schicht und aus den darunterliegenden importieren, nie aus einer darüberliegenden, und die CLI und der MCP-Server importieren nie voneinander.

| Schicht | Ordner | Zuständig für | Darf importieren |
|---|---|---|---|
| Einstiegspunkte | `src/cli`, `src/mcp` | Argument-Parsing, Tool-Schemas, Ausgabeformatierung, Exit-Codes | Alles darunter, aber nicht voneinander. `src/mcp` importiert nicht aus `src/install`. |
| Client-Konfiguration | `src/install` | Registrierung des MCP-Servers in der Konfigurationsdatei eines MCP-Clients | Nichts aus `src` |
| Domäne | `src/timesheet` | Die Apps Standard Timesheet und Multiproject Timesheet: Abfragen, Buchungspläne, Validierung | `src/sap` |
| Anmeldung | `src/auth` | Der SSO-Handshake, das Browserprofil, die Sitzungsdatei | `src/sap` |
| SAP-Zugriff | `src/sap` | Cookie-authentifiziertes HTTP, CSRF, OData-Hilfsfunktionen, Erkennung abgelaufener Sitzungen | Nur den Typ `Session` aus `src/auth/session-store.ts` |
| Blattmodule | `src/config.ts`, `src/version.ts` | Auflösung der Konfiguration und die Version | Nichts aus `src` |

`pnpm lint` setzt diese Regeln durch. Sie stehen als `noRestrictedImports`-Muster in den `overrides` der `biome.json`, und `noImportCycles` weist Importzyklen zurück. Scheint eine Änderung einen verbotenen Import zu brauchen, verschieben Sie den gemeinsam genutzten Code eine Schicht nach unten.

## Der SAP-Client

`SapClient` sendet die gespeicherten Cookies, hängt `sap-language` und `sap-client` an, sofern konfiguriert, holt vor schreibenden Anfragen ein CSRF-Token und versucht es einmal erneut, wenn SAP mit `403` und `x-csrf-token: Required` antwortet. Ob eine Sitzung abgelaufen ist, entscheidet er am **Ergebnis**, nicht am Ablaufdatum der Cookies: Eine Weiterleitung zum Identitätsanbieter, ein `401` oder ein HTML-Body, der wie eine Anmeldeseite aussieht, lösen jeweils einen `SessionExpiredError` aus, den der Session-Manager in eine Verlängerung im Hintergrund umsetzt. Lesezugriffe werden danach einmal wiederholt, Schreibzugriffe nicht, damit ein halb verarbeiteter Batch nicht doppelt angewendet wird.

## Der MCP-Server

`createMcpServer()` registriert die Tools mit zod-Eingabeschemas (dieselben Definitionen, die die [Referenz der MCP-Tools](/sap-fiori-timesheet-mcp/de/reference/mcp-tools/) beschreibt) und einem kurzen Anweisungstext, der Assistenten den vorgesehenen Ablauf erklärt. Stdout ist der JSON-RPC-Kanal, deshalb wird alles andere nach stderr umgeleitet, auch die Fortschrittsanzeige von Playwright beim Herunterladen des Browsers. Ein Test steuert den gebündelten Einstiegspunkt über rohes stdio an und prüft, dass stdout ausschließlich wohlgeformtes JSON-RPC enthält.

## Das MCPB-Bundle

`scripts/build-mcpb.mjs` erzeugt die Erweiterung für Claude Desktop:

1. esbuild bündelt `src/mcp/run.ts` zu einer einzigen ESM-Datei, `server/index.js`, in die alles außer Playwright eingebettet wird.
2. Daneben wird eine `package.json` geschrieben, die die exakte Playwright-Version festschreibt, und dort läuft `npm install --omit=dev`. So enthält das Bundle ein echtes, flaches `node_modules` für Playwright (Playwright startet seine eigene CLI und lässt sich nicht einbetten). `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` hält den 150 MB großen Browser aus dem Archiv heraus.
3. `manifest.json`, `icon.png`, `LICENSE` und `.mcpbignore` werden kopiert.
4. `mcpb validate`, dann `mcpb pack`.

Das Manifest beschreibt das Einstellungsformular (Launchpad-URL, optional E-Mail-Adresse und Passwort, SAP-Mandant, Sprache) und ordnet jedem Feld eine Umgebungsvariable zu. Claude Desktop übergibt jedes Feld, ein leeres kommt also als leere Zeichenkette an; der Konfigurationscode behandelt leer und nicht gesetzt gleich. `manifest.json`, `package.json` und `src/version.ts` müssen dieselbe Version tragen, und die Tool-Liste im Manifest muss genau dem entsprechen, was der Server registriert; ein Test stellt beides sicher.

Das Bundle ist plattformunabhängig (reines JavaScript plus das ebenfalls reine JavaScript-Paket von Playwright), daher baut die CI es nur einmal unter Linux.

## CI und Releases

`.github/workflows/ci.yml` führt Lint und Typprüfung, die Unit-Tests (die Anmeldetests steuern ein echtes Headless-Chromium) und die End-to-End-Suites unter Linux und Windows aus und baut das Bundle; macOS läuft nach dem Merge sowie bei Pull Requests, die plattformabhängige Dateien ändern. `.github/workflows/release.yml` nutzt release-please: Das Mergen seines Release-PRs taggt die Version, erstellt das GitHub-Release mit angehängter `.mcpb` und veröffentlicht das Paket mit Provenance auf npm. Siehe [Tests](/sap-fiori-timesheet-mcp/de/reference/testing/) und [Releases](/sap-fiori-timesheet-mcp/de/reference/releases/).

## Tests

Die Entwicklung ist testgetrieben; jedes Feature beginnt mit einem fehlschlagenden Test. Zwei Fixtures machen das ganz ohne echte Zugangsdaten möglich:

- `test/fixtures/fake-idp.ts`: ein kleiner HTTP-Server, der die Entra-ID-Seiten samt Element-IDs (`loginfmt`, `passwd`, `otc`, `idSIButton9`, `idRichContext_DisplaySign`, …) nachbildet, dazu ein nachgebautes Launchpad, das Cookies setzt, sobald der Handshake abgeschlossen ist.
- `test/fixtures/fake-xflow.ts`: eine In-Memory-Nachbildung der drei SAP-Services mit realistischen Datenstrukturen, die die Domänen-, CLI- und MCP-Tests verwenden.

```bash
pnpm test        # alles
pnpm test:unit   # ohne die End-to-End-Tests, die ein echtes System brauchen
pnpm typecheck
```

`test/e2e/real-xflow.test.ts` läuft gegen das echte Portal, wenn eine Sitzung verfügbar ist, und ist von der CI ausgenommen.
