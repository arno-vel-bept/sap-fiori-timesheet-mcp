---
title: MCP-Tools
description: Alle Tools, die der MCP-Server bereitstellt, mit ihren Parametern und Rückgabewerten.
---

Der Server heißt `xflow-timesheet` und spricht MCP über stdio. Gestartet wird er mit `npx sap-fiori-timesheet-mcp`, über das Programm `xflow-timesheet-mcp` oder durch die Claude-Desktop-Erweiterung. Jedes Tool liefert JSON als Textinhalt zurück; Fehler kommen mit `isError: true` und einer Meldung zurück.

## Konventionen

| Element | Bedeutung |
| --- | --- |
| `from`, `to` | Datumsangaben `YYYY-MM-DD`. Beide optional; standardmäßig erster und letzter Tag des aktuellen Monats. |
| `dates` | Array aus `YYYY-MM-DD`. |
| `year`, `month` | Ganzzahlen, für die Multiprojekt-Tools (`2026`, `9`). |
| `item` / `project` | Objekt `{attendanceType?, order?, salesOrder?, salesOrderItem?, shortText?}`. Mindestens eines von `attendanceType`, `order`, `salesOrder`. Siehe [Jobcodes und Codes](/sap-fiori-timesheet-mcp/de/reference/jobcodes/). |
| `favorite` | Name des Favoriten (ohne Beachtung der Groß- und Kleinschreibung) oder seine ID; wird anstelle von `item` verwendet. Es gelten die Standardstunden des Favoriten, sofern `hours` nicht angegeben ist. |
| `dryRun` | `true` liefert zurück, was gebucht würde, und schreibt nichts. |
| `release` | Standardwert `true`. `false` lässt das Freigabekennzeichen weg; Profile mit automatischer Genehmigung ignorieren es. |

Sitzungsverwaltung: Vor jedem Tool wird die gespeicherte SAP-Sitzung geprüft und, falls abgelaufen, im Hintergrund über das Browserprofil verlängert. **Lesende** Tools versuchen es nach einer solchen Verlängerung einmal erneut; **schreibende** Tools nicht. Ein Schreibvorgang, der auf eine abgelaufene Sitzung trifft, schlägt also mit einer Meldung fehl und muss erneut gesendet werden. Nur `sso_login` öffnet überhaupt ein Fenster.

## Sitzung

| Tool | Eingabe | Rückgabe |
| --- | --- | --- |
| `session_status` | keine | `{loggedIn: true, method, identityRemembered, createdAt, user: {id, fullName, client, language}}` oder `{loggedIn: false, identityRemembered, sessionFile, profileDir, reason, hint}`. `method` ist `cached`, `silent`, `credentials` oder `interactive`. |
| `sso_login` | keine | Baut eine Sitzung auf: `cached`, wenn die gespeicherte noch funktioniert, `silent`, wenn der Identitätsanbieter sie ohne Rückfrage neu ausgestellt hat, andernfalls öffnet sich für den Benutzer ein Browserfenster (bis zu 4 Minuten). Liefert `{state: "done", method, cookies, sessionFile, profileDir}`. |
| `login_start` | `email?`, `password?` (Standardwerte aus `XFLOW_EMAIL` / `XFLOW_PASSWORD`) | Kompatibilitätsanmeldung mit Zugangsdaten. `{state: "done"}`, `{state: "otp_required", prompt}` oder `{state: "number_match", number}`. |
| `login_submit_otp` | `code` | Setzt eine Anmeldung fort, die `otp_required` zurückgegeben hat. |
| `login_wait` | keine | Setzt eine Anmeldung fort, die `number_match` zurückgegeben hat. |
| `logout` | `forgetIdentity?` | Löscht die gespeicherte SAP-Sitzung, mit `forgetIdentity: true` zusätzlich das Browserprofil. `{loggedOut, identityForgotten}`. |

## Standard Timesheet: lesen

| Tool | Eingabe | Rückgabe |
| --- | --- | --- |
| `std_info` | keine | Personalnummer, Datenerfassungsprofil, ob Einträge direkt freigegeben werden. |
| `std_days` | `from?`, `to?` | Jeder Arbeitstag: `date`, `filled`, `targetHours`, `bookedHours`, `missingHours`, `entries[]`. |
| `std_open_days` | `from?`, `to?` | Nur Arbeitstage in offenen Perioden, denen noch Stunden fehlen, samt ihren Einträgen. |
| `std_calendar` | `from?`, `to?` | Kalendertage mit Sollstunden, Arbeitstag-Kennzeichen und Periodenstatus. |
| `std_entries` | `from?`, `to?` | Einträge mit `counter`, `date`, `hours`, `status`, `item`. |
| `std_jobcodes` | `from?`, `to?`, `codes?` | Eine Zeile pro Kontierungsobjekt mit `days`, `hours`, `dates`, `share`. Mit `codes` nur diese (leer = nicht vorhanden). |
| `std_staffing` | `from?`, `to?` | Der MDS-Staffing-Plan (geplante Einträge). |
| `std_worklist` | `from?`, `to?` | Arbeitsvorrat (zugeordnete Aufträge). |
| `std_favorites` | keine | Favoriten: `id`, `name`, `hours`, `item`. |
| `std_attendance_types` | `query?`, `top?`, `from?`, `to?` | Anwesenheits- und Abwesenheitsarten (AWART). |
| `std_chargeable_orders` | `query?`, `top?`, `from?`, `to?` | Abrechenbare Kundenaufträge (RKDAUF) mit Kunde, Partner und Manager. |
| `std_non_chargeable_orders` | `query?`, `top?`, `from?`, `to?` | Nicht abrechenbare Empfängeraufträge (RAUFNR). |
| `std_sales_order_items` | `salesOrder`, `from?`, `to?` | Positionen (RKDPOS) eines Kundenauftrags. |

`query` ist ein Teilstring des Beschreibungstexts; Groß- und Kleinschreibung werden beachtet. Eine numerische `query` wird als Code behandelt und aufgelöst, auch wenn der Treffer nicht auf der ersten Ergebnisseite steht.

## Standard Timesheet: schreiben

| Tool | Eingabe | Wirkung |
| --- | --- | --- |
| `std_fill` | `dates`, `item?` oder `favorite?`, `hours?`, `shortText?`, `notes?`, `release?` | Bucht an jedem Tag dasselbe Kontierungsobjekt (ein Eintrag pro Tag, zusätzlich zu dem, was schon da ist). Ohne Angabe gelten die Stunden des Favoriten, sonst 8. Liefert ein Ergebnis pro Tag mit dem Zähler; `isError`, sobald ein Tag abgelehnt wurde. |
| `std_set` | `dates`, `item?` oder `favorite?`, `hours?`, `shortText?`, `release?`, `dryRun?` | Sorgt dafür, dass jeder Tag genau dieses Kontierungsobjekt enthält: Vorhandene Einträge des Tages werden gelöscht, dann wird das Kontierungsobjekt gebucht. Liefert `{removed[], created[]}`, mit `dryRun` den Plan. |
| `std_fill_open` | `from?`, `to?`, `item?` oder `favorite?`, `maxHours?`, `shortText?`, `release?`, `dryRun?` | Bucht das Kontierungsobjekt auf jeden offenen Tag des Zeitraums, jeweils mit den fehlenden Stunden dieses Tages, begrenzt durch `maxHours`. |
| `std_staffing_apply` | `from?`, `to?`, `dates?`, `release?`, `dryRun?` | Bucht den Staffing-Plan auf offene Tage, denen die geplanten Stunden noch fehlen. Liefert `{created[], skipped[]}` mit Begründungen. |
| `std_update` | `counter`, `date`, `item`, `hours`, `shortText?`, `release?` | Ändert einen vorhandenen Eintrag. |
| `std_remove` | `counters`, `from?`, `to?` | Löscht Einträge anhand ihres Zählers; sie müssen im Zeitraum liegen. |
| `std_favorite_add` | `name`, `item`, `hours?` | Legt einen Favoriten an. |
| `std_favorite_remove` | `id` | Löscht einen Favoriten. |

## Multiproject Timesheet

| Tool | Eingabe | Wirkung |
| --- | --- | --- |
| `mp_months` | keine | Monate mit Status (`YACTION` offen, `PER_CLOSED`) und Summen. |
| `mp_month` | `year`, `month` | Das Raster: Projekte (Spalten) und Tage mit den Stunden pro Projekt. |
| `mp_favorites` | keine | Favoriten, wie die App Multiproject Timesheet sie auflistet. |
| `mp_stats` | `year`, `month`, `from?`, `to?` | `{totalHours, targetHours, projects: [{project, hours, days, share}], perDay}`. |
| `mp_allocate` | `year`, `month`, `project`, `days: [{date, hours, text?}]` | Setzt die Stunden pro Tag für ein Projekt (die Spalte wird bei Bedarf angelegt; `hours: 0` leert den Tag). Liefert den aktualisierten Monat. |
| `mp_allocate_many` | `year`, `month`, `slots: [{project, days?, range?: {from, to}, hours?, text?}]`, `dryRun?` | Mehrere Projekte in einem einzigen Speichervorgang; ein `range` deckt seine Arbeitstage mit `hours` pro Tag ab. |
| `mp_balance` | `year`, `month`, `range: {from, to}`, `slots: [{project, share}]`, `mode?`, `dryRun?` | Schreibt die Arbeitstage so um, dass die Projekte die angegebenen Anteile (Summe 100) an den Sollstunden erhalten. `mode` ist `whole-days` (Standard) oder `every-day`. Liefert den Plan (`dryRun`) oder die resultierende Statistik. |
| `mp_clear` | `year`, `month`, `project`, `dates?` | Entfernt die Stunden des Projekts an den angegebenen Tagen (ohne Angabe im ganzen Monat). |

Alle schreibenden Multiprojekt-Tools setzen für die Dauer des Speichervorgangs die Sperre der App und geben sie danach wieder frei.

## Server-Anweisungen

Der Server teilt dem Client einen kurzen Arbeitsablauf mit: `session_status` prüfen, bei Bedarf `sso_login` aufrufen, mit `std_days` / `std_open_days` nachsehen, Codes mit den Tools `std_*_orders` und `std_attendance_types` finden und dann mit `std_fill` / `std_set` / `std_fill_open` / `std_staffing_apply` oder den `mp_*`-Tools buchen. Assistenten halten sich in der Regel daran, ohne dass man es ihnen sagen muss.
