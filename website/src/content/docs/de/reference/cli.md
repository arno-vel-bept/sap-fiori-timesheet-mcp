---
title: CLI-Befehle
description: Alle xflow-timesheet-Befehle mit ihren Argumenten, Optionen und Standardwerten.
---

Der Befehl heißt `xflow-timesheet` (ohne Installation: `npx -y -p sap-fiori-timesheet-mcp xflow-timesheet …`). `xflow-timesheet --help` und `xflow-timesheet <command> --help` geben dieselben Informationen aus.

## Globale Optionen

| Option | Wirkung |
| --- | --- |
| `--launchpad-url <url>` | URL des Fiori-Launchpads (Umgebungsvariable `XFLOW_LAUNCHPAD_URL`). Der SAP-Host wird daraus abgeleitet. |
| `--session-file <path>` | Speicherort der SAP-Sitzung (Umgebungsvariable `XFLOW_SESSION_FILE`). |
| `--profile-dir <path>` | Das Browserprofil, das sich die Anmeldung beim Identitätsanbieter merkt (Umgebungsvariable `XFLOW_PROFILE_DIR`). |
| `-v, --version` | Gibt die Version aus. |

Für alle folgenden Befehle gelten diese Konventionen:

- Datumsangaben haben die Form `YYYY-MM-DD`. Wo ein Befehl `<dates...>` erwartet, darf jedes Argument ein einzelner Tag sein, ein Zeitraum `a..b` (nur Arbeitstage, außer mit `--include-weekends`) oder eine kommagetrennte Liste.
- `--from <date>` / `--to <date>` stehen standardmäßig auf dem ersten und letzten Tag des aktuellen Monats.
- `--json` gibt dieselbe Struktur aus, die das entsprechende MCP-Tool zurückliefert.
- `--dry-run` zeigt, was gebucht würde, und schreibt nichts. Verfügbar bei `std set`, `std fill-open`, `std staffing --apply`, `mp plan` und `mp balance`.
- Kontierungsoptionen (bei jedem Befehl, der bucht): `-a, --attendance-type <code>`, `-o, --order <code>`, `-s, --sales-order <code>`, `-i, --sales-order-item <code>`; wo angegeben zusätzlich `-f, --favorite <name-or-id>`. Siehe [Jobcodes und Codes](/sap-fiori-timesheet-mcp/de/reference/jobcodes/).
- Jeder Befehl, der mit SAP spricht, verlängert eine abgelaufene Sitzung zuerst im Hintergrund und bricht mit Exit-Code 3 ab, wenn dafür ein Anmeldefenster nötig wäre. Siehe [Dateien und Exit-Codes](/sap-fiori-timesheet-mcp/de/reference/files-and-exit-codes/).

## Sitzung

| Befehl | Optionen | Beschreibung |
| --- | --- | --- |
| `sso` | `--no-interactive`, `--timeout <seconds>` (240) | Baut über das Browserprofil eine Sitzung auf: im Hintergrund, wenn der Identitätsanbieter den Browser noch kennt, sonst in einem Fenster, in dem Sie sich selbst anmelden. Mit `--no-interactive` öffnet sich nie ein Fenster; stattdessen endet der Befehl mit Exit-Code 3. |
| `login` | `-e, --email <email>`, `-p, --password <password>`, `-o, --otp <code>`, `--headed`, `--timeout <seconds>` (240), `--debug-dir <dir>` | Kompatibilitätsanmeldung mit Zugangsdaten (Umgebungsvariablen `XFLOW_EMAIL` / `XFLOW_PASSWORD`, sonst werden sie abgefragt; die Passworteingabe bleibt verborgen). Fragt bei Bedarf nach dem 2FA-Code. `--headed` zeigt den Browser an; `--debug-dir` speichert bei einem Fehler einen Screenshot und das HTML der Seite des Identitätsanbieters. |
| `logout` | `--forget-identity` | Löscht die gespeicherte SAP-Sitzung, mit der Option zusätzlich das Browserprofil. |
| `session status` | | Ob eine Sitzung gespeichert ist, welche Cookies sie enthält und wann sie ablaufen, und ob die Identität gespeichert ist. Exit-Code 1, wenn keine Sitzung vorhanden ist. |
| `whoami` | | Fragt SAP, wer Sie sind (Benutzer, Name, Mandant, Sprache, Host). Prüft so, ob die Sitzung funktioniert. |
| `doctor` | | Prüft Node, die Sitzung, die Identität, den Browser, den MCP-Launcher und die Registrierung in jedem Client, dazu eine `opencode.json` im aktuellen Git-Repository, die dort die globale OpenCode-Konfiguration ersetzt. Exit-Code 1, wenn etwas nicht stimmt. |
| `install-mcp` | `-c, --client <client>` (Pflicht: `claude-code`, `claude-desktop`, `cursor`, `vscode`, `opencode`), `--config-path <file>`, `--print`, `--session-file-env`, `--npx` | Registriert den MCP-Server in der Konfigurationsdatei des Clients (eine `.bak`-Kopie bleibt erhalten). Siehe [Andere MCP-Clients](/sap-fiori-timesheet-mcp/de/install/other-mcp-clients/). |
| `http get <path>` | `-H, --header <Name:Value...>` | Authentifizierter `GET` auf den SAP-Host, zum Erkunden. |

## Standard Timesheet: `std`

### Lesen

| Befehl | Optionen | Beschreibung |
| --- | --- | --- |
| `std days` | Zeitraum, `--json` | Jeder Arbeitstag des Zeitraums: ausgefüllt oder `MISSING`, Soll-, gebuchte und fehlende Stunden, Einträge. |
| `std open-days` | Zeitraum, `--json` | Nur Arbeitstage in offenen Perioden, denen noch Stunden fehlen, samt dem, was schon gebucht ist. |
| `std entries` | Zeitraum, `--json` | Einträge mit Zähler, Datum, Stunden, Status und Kontierungsobjekt. |
| `std calendar` | Zeitraum, `--json` | Kalendertage mit Sollstunden, Arbeitstag-Kennzeichen und Periodenstatus. |
| `std info` | `--json` | Personalnummer, Datenerfassungsprofil, Freigabeeinstellungen. |
| `std jobcodes [codes...]` | Zeitraum, `--json` | Welche Jobcodes der Zeitraum enthält, mit Tagen, Stunden, Anteil und Datumsangaben; mit Codes nur diese (leer = nicht vorhanden). |
| `std staffing` | Zeitraum, `--apply`, `--dates <d1,d2>`, `--no-release`, `--dry-run`, `--json` | Der MDS-Staffing-Plan. `--apply` bucht ihn auf offene Tage, denen die geplanten Stunden noch fehlen; `--dates` schränkt die Tage ein. |
| `std worklist` | Zeitraum, `--json` | Arbeitsvorrat (Zuordnungen). |
| `std favorites` | `--json` | Favoriten mit Name, ID, Standardstunden und Kontierungsobjekt. |
| `std attendance-types [query]` | Zeitraum, `--top <n>`, `--json` | Anwesenheits- und Abwesenheitsarten (AWART). |
| `std chargeable-orders [query]` | Zeitraum, `--top <n>`, `--json` | Abrechenbare Kundenaufträge (RKDAUF) mit Kunde, Partner und Manager. |
| `std non-chargeable-orders [query]` | Zeitraum, `--top <n>`, `--json` | Nicht abrechenbare Empfängeraufträge (RAUFNR). |
| `std sales-order-items <salesOrder>` | Zeitraum, `--json` | Positionen (RKDPOS) eines Kundenauftrags. |

Die Suchanfrage der drei Wertehilfe-Befehle wird mit dem Beschreibungstext verglichen, unter Beachtung der Groß- und Kleinschreibung. Eine Suchanfrage, die wie ein Code aussieht, wird als Code aufgelöst, auch wenn der Treffer nicht auf der ersten Ergebnisseite steht.

### Schreiben

| Befehl | Optionen | Beschreibung |
| --- | --- | --- |
| `std fill <dates...>` | Kontierungsoptionen, `-f, --favorite`, `-h, --hours <n>`, `-t, --short-text <text>`, `-n, --notes <text>`, `--include-weekends`, `--no-release`, `--json` | Bucht an jedem Tag dasselbe Kontierungsobjekt, zusätzlich zu dem, was schon da ist. Ohne Angabe gelten die Stunden des Favoriten, sonst 8. |
| `std set <dates...>` | Kontierungsoptionen, `-f, --favorite`, `-h, --hours <n>`, `-t, --short-text <text>`, `--include-weekends`, `--no-release`, `--dry-run`, `--json` | Sorgt dafür, dass jeder Tag genau dieses Kontierungsobjekt enthält: Vorhandene Einträge des Tages werden zuerst gelöscht. |
| `std fill-open` | Zeitraum, Kontierungsoptionen, `-f, --favorite`, `--max-hours <n>`, `-t, --short-text <text>`, `--no-release`, `--dry-run`, `--json` | Bucht das Kontierungsobjekt auf jeden offenen Tag des Zeitraums, jeweils mit dessen fehlenden Stunden (begrenzt durch `--max-hours`). |
| `std update <counter> <date>` | Kontierungsoptionen, `-h, --hours <n>`, `-t, --short-text <text>`, `--no-release`, `--json` | Ändert Stunden und Kontierungsobjekt eines vorhandenen Eintrags. |
| `std remove <counters...>` | Zeitraum, `--json` | Löscht Einträge anhand ihres Zählers; sie müssen im Zeitraum liegen. |
| `std favorite add <name>` | Kontierungsoptionen, `-h, --hours <n>`, `--json` | Legt einen Favoriten an. |
| `std favorite remove <id>` | | Löscht einen Favoriten. |

Schreibende Befehle geben pro Tag eine Zeile mit dem Ergebnis und dem neuen Zähler aus. Exit-Code 4, wenn SAP mindestens einen Tag abgelehnt hat.

## Multiproject Timesheet: `mp`

Monate werden als `YYYY-MM` geschrieben.

| Befehl | Optionen | Beschreibung |
| --- | --- | --- |
| `mp months` | `--json` | Monate mit Status und Stundensummen. |
| `mp month <yyyy-mm>` | `--json` | Das Raster Projekt × Tag eines Monats. |
| `mp favorites` | `--json` | Favoriten, wie die App Multiproject Timesheet sie sieht. |
| `mp stats <yyyy-mm>` | Zeitraum, `--json` | Projekte, die ein Tag, ein Zeitraum oder ein Monat enthält, mit Stunden, Tagen und Anteil. |
| `mp allocate <yyyy-mm>` | Kontierungsoptionen, `-d, --day <date=hours...>`, `-r, --range <from..to>`, `-h, --hours <n>`, `-t, --text <text>`, `--json` | Setzt die Stunden pro Tag für ein Projekt (die Spalte wird bei Bedarf angelegt; `=0` leert einen Tag). `--range` bucht jeden Arbeitstag mit `--hours`. |
| `mp plan <yyyy-mm>` | `-r, --range <from..to>` (Pflicht), `-s, --slot <spec...>` (Pflicht), `-t, --text <text>`, `--dry-run`, `--json` | Mehrere Projekte pro Tag über einen Zeitraum in einem einzigen Speichervorgang. Slot: `key=value[,key=value]:hours`, Schlüssel `attendance` / `att`, `order`, `salesOrder[/item]`. |
| `mp balance <yyyy-mm>` | `-r, --range <from..to>` (Pflicht), `-s, --slot <spec...>` (Pflicht, `…:share%`), `-m, --mode <whole-days\|every-day>` (whole-days), `--dry-run`, `--json` | Schreibt die Arbeitstage des Zeitraums so um, dass die Projekte die angegebenen Anteile an den Sollstunden erhalten; die Stunden anderer Projekte an diesen Tagen werden gelöscht. |
| `mp clear <yyyy-mm>` | Kontierungsoptionen, `--dates <d1,d2>`, `--json` | Entfernt die Stunden eines Projekts an den angegebenen Tagen (ohne Angabe im ganzen Monat). |

Jeder schreibende `mp`-Befehl setzt für den Speichervorgang die Sperre der App und gibt sie danach wieder frei.

## Erkundung

```bash
xflow-timesheet http get '/sap/opu/odata/sap/ZHCM_TIMESHEET_MAN_SRV/$metadata'
pnpm exec tsx scripts/record-traffic.ts '#StandardTimesheet-manage' out.json   # OData-Verkehr einer App aufzeichnen (aus einem Checkout)
```
