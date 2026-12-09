---
title: Dateien und Exit-Codes
description: Was das Tool auf die Festplatte schreibt, wohin, mit welchen Berechtigungen, und was jeder Exit-Code bedeutet.
---

## Dateien auf der Festplatte

| Pfad (Standard) | Inhalt | Modus | Ändern mit |
| --- | --- | --- | --- |
| `~/.config/xflow-timesheet/session.json` | Die SAP-Sitzungscookies (`SAP_SESSIONID_<SID>_<client>` und zugehörige), die Launchpad-URL und der Erstellungszeitpunkt. | `0600` | `XFLOW_SESSION_FILE`, `--session-file` |
| `~/.config/xflow-timesheet/profile/` | Ein eigenes Chromium-Profil. Sein Cookie-Speicher enthält das Sitzungscookie des Identitätsanbieters selbst – genau das ermöglicht die Verlängerung im Hintergrund. | `0700` | `XFLOW_PROFILE_DIR`, `--profile-dir` |
| Browser-Cache von Playwright (macOS `~/Library/Caches/ms-playwright`, Linux `~/.cache/ms-playwright`, Windows `%LOCALAPPDATA%\ms-playwright`) | Der bei der ersten Anmeldung heruntergeladene Chromium-Build; ihn teilen sich alle Installationen auf dem Rechner. | | `PLAYWRIGHT_BROWSERS_PATH` (eine Playwright-Variable) |
| `sso-debug/` (nur mit `login --debug-dir`) | Screenshot und HTML der Seite des Identitätsanbieters, wenn eine Anmeldung mit Zugangsdaten fehlschlägt oder hängen bleibt. | | das Argument von `--debug-dir` |
| Die Konfigurationsdatei des MCP-Clients plus eine `.bak`-Kopie (nur mit `install-mcp`) | Der Servereintrag. | | `--config-path` |

Sonst wird nichts geschrieben. Das Tool führt keine eigene Logdatei: Es protokolliert auf stderr, und manche MCP-Clients speichern diese Ausgabe für Sie (siehe [Logs finden](/sap-fiori-timesheet-mcp/de/how-to/troubleshoot/#logs-finden-und-ein-problem-melden)). Passwörter, Einmalcodes und Cookie-Werte erscheinen nie in der Ausgabe oder im Log; Fehlermeldungen nennen nur Hosts, Statuscodes und Cookie-Namen.

Unter Windows steht `~` für Ihren Benutzerordner: Sitzung und Profil liegen unter `%USERPROFILE%\.config\xflow-timesheet\`.

## Exit-Codes (CLI)

| Code | Bedeutung |
| --- | --- |
| `0` | Erfolg. |
| `1` | Falscher Aufruf oder keine Sitzung gespeichert. |
| `2` | Der Identitätsanbieter hat die Anmeldung abgelehnt (falsche E-Mail-Adresse oder falsches Passwort, abgebrochen, Zeitüberschreitung). |
| `3` | Die SAP-Sitzung ist abgelaufen und konnte nicht im Hintergrund verlängert werden: Eine Anmeldung im Fenster ist nötig (`xflow-timesheet sso`). Wird auch von `sso --no-interactive` zurückgegeben, wenn ein Fenster nötig gewesen wäre. |
| `4` | SAP hat etwas abgelehnt. Die Details werden ausgegeben; bei `std fill` und den anderen tageweisen Befehlen erscheinen die Ergebnisse der erfolgreichen Tage trotzdem. |

## MCP-Fehler

Tools bringen den Server nie zum Absturz. Ein Fehler kommt als Textmeldung mit `isError: true` zurück. Die Meldungen, die Ihnen am ehesten begegnen:

| Meldung beginnt mit | Bedeutung |
| --- | --- |
| `The identity provider needs a fresh sign-in.` | `sso_login` aufrufen; der Benutzer muss sich im Fenster anmelden. |
| `The browser profile … is already in use` | Ein anderer CLI-Lauf oder MCP-Host belegt das Profil; warten Sie oder setzen Sie `XFLOW_PROFILE_DIR` pro Instanz. |
| `A login is already in progress` | Eine Anmeldung mit Zugangsdaten wartet auf `login_submit_otp` oder `login_wait`. |
| `No favorite "…"` | Der Name oder die ID des Favoriten ist unbekannt; die bekannten Namen werden aufgelistet. |
| `Give an item (attendance type or an order) or a favorite.` | Das schreibende Tool hat weder das eine noch das andere erhalten. |
| `SAP error: …` | SAP hat die Anfrage abgelehnt; der OData-Fehlertext folgt. |
| Ein JSON-Array mit Ergebnissen pro Tag | Ein Schreibvorgang über mehrere Tage, bei dem mindestens ein Tag abgelehnt wurde; jedes Element gibt `ok` und den Grund an. |
