---
title: Tests
description: Die Testsuites, was jede abdeckt und wie Sie sie lokal und in der CI ausführen.
---

Das Repository kennt drei Arten von Tests. Jede hat ihren eigenen Befehl, und nur die ersten beiden laufen in der CI.

| Befehl | Was ausgeführt wird | Voraussetzungen | In der CI |
| --- | --- | --- | --- |
| `pnpm test` (oder `pnpm test:unit`) | Unit- und Integrationstests in `test/*.test.ts`. Sie importieren die Quellen direkt und laufen gegen die In-Process-Fakes. | Das Chromium von Playwright für die Anmeldetests | `ci.yml`, unter Linux und Windows (macOS: siehe unten) |
| `pnpm test:e2e` | Black-Box-End-to-End-Suites in `test/e2e/` (Konfiguration: `vitest.e2e.config.ts`). Sie laufen gegen die ausgelieferten Artefakte. | npm; Chromium für die SSO-Suite; ein gebautes `.mcpb` für die Bundle-Suite | `ci.yml` |
| `pnpm test:e2e:real` | `test/e2e/real-xflow.test.ts` gegen das echte SAP-System (Konfiguration: `vitest.e2e-real.config.ts`) | Eine gespeicherte Sitzung aus einer Anmeldung durch einen Menschen | Nie |

Ein einfaches `pnpm test` führt keine der beiden End-to-End-Suites aus.

## Die CI-tauglichen End-to-End-Suites

Die End-to-End-Tests importieren nie aus `src/`. Jeder Test startet einen Server so, wie es ein Host tun würde (ein Befehl plus Argumente und Umgebung), und spricht über stdio MCP mit ihm. Hinter dem Server stehen die HTTP-Fakes in `test/fixtures/`: `fake-xflow.ts` imitiert die SAP-OData-Services beider Timesheet-Apps, `fake-idp.ts` einen Identitätsanbieter nach Art von Entra. Jeder Server läuft mit einem Wegwerf-`HOME`, und die gespeicherte Sitzung landet am Standardort darunter. Ihr echtes `~/.config/xflow-timesheet/` berühren die Tests nie. Alle Fixture-Daten sind erfunden: Acme, Globex und NovaLabs sowie die Personalnummer 08765432.

Ein globales Setup (`test/e2e/helpers/global-setup.ts`) bereitet die Artefakte einmal pro Lauf vor:

- **repo build**: `pnpm build`, gestartet über `bin/xflow-timesheet-mcp.js`.
- **npm-installed**: `npm pack`, dann `npm install -g --prefix <tmp>`, dann das installierte `xflow-timesheet-mcp`.
- **mcpb**: `build/*.mcpb`, entpackt mit `mcpb unpack`. Gestartet wird es aus `manifest.json` heraus, so wie Claude Desktop es startet: Befehl und Argumente aus `server.mcp_config` mit ersetztem `${__dirname}`, die Umgebung aufgebaut aus `user_config`.

| Datei | Deckt ab |
| --- | --- |
| `install.test.ts` | Der gepackte Tarball installiert alle drei Programme. Danach laufen `doctor`, `install-mcp --client claude-desktop` und `whoami`, und der installierte MCP-Server durchläuft einen Lese-Ablauf (`session_status`, `std_days`) und einen Schreib-Ablauf (ein Probelauf, dann `std_fill`, dann `std_entries`). |
| `mcpb.test.ts` | Der Aufbau des Bundles, mit Playwright als externer Abhängigkeit und ohne Browser darin. Die Tool-Liste entspricht exakt dem `tools`-Array des Manifests. Dieselben Lese- und Schreib-Abläufe laufen mit leeren optionalen Feldern, die sowohl als `""` als auch als wörtliches `${user_config.X}` übergeben werden, und kein leerer Wert darf in eine Anfrage durchsickern. Ein konfigurierter SAP-Mandant wird bei jeder Anfrage fest mitgegeben. |
| `user-flows.test.ts` | Die Szenarien aus `specs/user-flows-timesheets.md`, ausgeführt gegen jeden vorbereiteten Server: die fehlenden Tage ansehen, die offene Periode ausfüllen, prüfen; einen abrechenbaren Kundenauftrag über seinen Code buchen, wobei die einzige Position automatisch ergänzt wird; Tage im Raster von Multiproject Timesheet auf zwei Projekte aufteilen und die Anteile zurücklesen; den Staffing-Plan übernehmen. |
| `sso-renewal.test.ts` | Einmal mit Zugangsdaten und einem Einmalcode anmelden, was ein Browserprofil hinterlässt. Dann läuft die SAP-Sitzung ab, der Server startet neu, und der nächste Aufruf verlängert die Sitzung im Hintergrund, ohne dass ein Formular abgeschickt wird. Hat auch der Identitätsanbieter den Browser vergessen, verlangen die Tools stattdessen nach `sso_login`. Verwendet ein echtes Headless-Chromium. |

Ein Test, der einen bekannten Produktfehler dokumentiert, ist mit `it.fails` oder `it.todo` markiert und hat einen Kommentar, der den Fehler erklärt. Sobald der Fehler behoben ist, beginnt ein `it.fails`-Test zu scheitern – als Erinnerung, ihn in einen normalen Test umzuwandeln.

### Lokal ausführen

```bash
pnpm install
pnpm exec playwright install chromium
pnpm test:e2e
```

Gibt es kein `build/*.mcpb`, baut das globale Setup eines mit `pnpm build:mcpb`. In der CI, wo `CI` gesetzt ist, lässt ein fehlendes Bundle den Lauf stattdessen fehlschlagen. Jede Suite hat einen Schalter. Unter `pnpm test:e2e` sind alle eingeschaltet; setzen Sie einen auf `0`, um die betreffende Suite auszulassen:

| Variable | Suite |
| --- | --- |
| `XFLOW_INSTALL_E2E` | npm pack + Installation (`install.test.ts` und das npm-installed-Ziel der User-Flows) |
| `XFLOW_MCPB_E2E` | Das `.mcpb` (`mcpb.test.ts` und das mcpb-Ziel der User-Flows und der SSO-Verlängerung) |
| `XFLOW_BROWSER_E2E` | SSO-Verlängerung im Hintergrund (braucht Chromium) |

Um zum Beispiel die User-Flows nur gegen den Repo-Build zu iterieren:

```bash
XFLOW_INSTALL_E2E=0 XFLOW_MCPB_E2E=0 pnpm test:e2e test/e2e/user-flows.test.ts
```

### In der CI

`.github/workflows/ci.yml` bündelt alle Code-Prüfungen in einem Workflow: Lint und Typprüfung, die Unit-Tests und die End-to-End-Suites. Unter Linux führt der E2E-Job `pnpm build`, dann `pnpm build:mcpb` und dann `pnpm test:e2e` mit allen Suites aus und lädt die `.mcpb` als Build-Artefakt hoch. Unter Windows laufen die Installation über das gepackte npm-Paket und die User-Flows, ohne Bundle und ohne Browser.

Was läuft, hängt davon ab, was sich geändert hat:

- Ein Pull Request, der nur die Dokumentation ändert (`website/`, `docs/`, Markdown-Dateien), überspringt alle Jobs.
- Linux und Windows laufen bei jedem anderen Pull Request.
- macOS (Unit-Tests plus die E2E-Suites für das gepackte npm-Paket, in einem Job) läuft bei Pushes auf `main`, jeden Montag, bei manuellen Läufen und bei Pull Requests, die plattformabhängige Dateien ändern: `src/install/`, `scripts/`, `bin/`, `test/e2e/helpers/`, `package.json` oder `pnpm-lock.yaml`. Auf einem beliebigen Branch starten Sie ihn mit `gh workflow run ci.yml --ref <branch>`.

Der Branch-Schutz verlangt nur einen einzigen Check, `ci-ok`. Er ist grün, wenn jeder Job erfolgreich war oder übersprungen wurde, und schlägt fehl, sobald ein Job fehlgeschlagen ist oder abgebrochen wurde.

## Die real-xflow-Suite

`test/e2e/real-xflow.test.ts` spricht mit dem echten SAP-System, über die Sitzung, die eine Anmeldung gespeichert hat. Dafür muss sich ein Mensch per SSO und Zwei-Faktor-Authentifizierung anmelden. Die Suite läuft deshalb nur auf ausdrücklichen Wunsch und nie in der CI.

1. Einmal anmelden: `xflow-timesheet sso` oder, aus einem Checkout, `pnpm cli login`. Siehe [An- und abmelden](/sap-fiori-timesheet-mcp/de/how-to/sign-in/).
2. Die rein lesenden Prüfungen ausführen:

   ```bash
   pnpm test:e2e:real
   ```

   Diese Prüfungen lesen den Benutzer, das Profil, den Kalender, die Einträge, die offenen Tage, die Wertehilfen und die Multiprojekt-Monate. Sie ändern nichts.

3. Um auch Schreibvorgänge zu testen, schalten Sie sie ausdrücklich ein:

   ```bash
   XFLOW_E2E_WRITE=1 pnpm test:e2e:real
   ```

   Die Schreibtests betreffen nur den aktuellen offenen Monat. Sie buchen eine Stunde Administration (`0077`) auf einen Arbeitstag, dem noch Stunden fehlen. Sie geben Standardeinträge nie zur Genehmigung an Ihre Führungskraft frei und löschen alles, was sie angelegt haben.

Die Suite verwendet Ihre echte Konfiguration (siehe [Konfiguration](/sap-fiori-timesheet-mcp/de/reference/configuration/)) und läuft also gegen das, worauf `XFLOW_LAUNCHPAD_URL` und `XFLOW_SESSION_FILE` zeigen.
