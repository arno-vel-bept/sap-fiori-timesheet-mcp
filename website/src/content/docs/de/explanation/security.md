---
title: Sicherheit
description: Was Ihren Rechner verlässt, was darauf bleibt, was jemand mit Zugriff darauf tun könnte und wie Sie das Risiko klein halten.
---

## Was Ihren Rechner verlässt

Genau zwei Ziele: Ihr SAP-Host und, während einer Anmeldung, Ihr Identitätsanbieter. Es sind dieselben Hosts, mit denen auch Ihr Browser spricht, wenn Sie das Portal öffnen. Es gibt keine Telemetrie, keinen Zwischenserver, keine Drittanbieterdienste. Wenn Sie den MCP-Server mit einem gehosteten KI-Assistenten nutzen, gehen die *Ergebnisse* der Tool-Aufrufe (Ihre Einträge, Ihre Stunden, Auftragsbezeichnungen) wie jede andere Nachricht im Gespräch an diesen Assistenten; das Tool selbst schickt nichts an den Anbieter des Assistenten.

## Was auf Ihrem Rechner bleibt

| Was | Wo | Wie sensibel |
| --- | --- | --- |
| SAP-Sitzungscookies | `~/.config/xflow-timesheet/session.json`, Modus 0600 | Wer diese Datei lesen kann, kann in SAP in Ihrem Namen handeln, bis die Sitzung abläuft (Stunden). |
| Sitzung beim Identitätsanbieter, in einem Browserprofil | `~/.config/xflow-timesheet/profile/`, Modus 0700 | Wer dieses Verzeichnis kopiert, hat einen Browser, der beim Identitätsanbieter als Sie angemeldet ist, solange diese Sitzung gilt (Tage bis Wochen). Das ist dasselbe Risiko wie bei Ihrem eigenen Browserprofil. |
| Ihr Passwort | nirgends, im Standardablauf `sso` | |

Daraus ergeben sich folgende Empfehlungen:

- Bewahren Sie das Profil auf einem lokalen Laufwerk mit vollständiger Festplattenverschlüsselung auf. Nie in einem synchronisierten Ordner (iCloud Drive, OneDrive, Dropbox) und nie in einem Repository.
- Führen Sie auf einem gemeinsam genutzten oder geliehenen Rechner zum Schluss `xflow-timesheet logout --forget-identity` aus (oder bitten Sie den Assistenten, Sie abzumelden und die Identität zu vergessen). Das löscht beide Dateien.
- Verlegen Sie die beiden Pfade mit `XFLOW_SESSION_FILE` und `XFLOW_PROFILE_DIR`, falls Ihr Unternehmen Vorgaben für solche Daten hat.

Das Tool protokolliert nie Cookies, Tokens oder vollständige Weiterleitungs-URLs (SAML-Parameter und Sitzungs-IDs stecken in URLs); Fehlermeldungen nennen nur Hosts und Statuscodes.

## Modus mit Zugangsdaten

Der Befehl `login` und das Tool `login_start` nehmen E-Mail-Adresse und Passwort entgegen und füllen das Formular des Identitätsanbieters selbst aus. Das ist ein Kompatibilitätsweg, der für unbeaufsichtigte Umgebungen erhalten bleibt. Er hat seinen Preis:

- Das Passwort durchläuft den Arbeitsspeicher des Tool-Prozesses und steht, wenn es über einen `env`-Block des MCP-Clients übergeben wird, **im Klartext in der JSON-Konfigurationsdatei des Clients**. Eine Ausnahme sind die Erweiterungseinstellungen von Claude Desktop: Das Passwortfeld ist als sensibel markiert, Claude Desktop legt es im Schlüsselbund des Betriebssystems ab und übergibt es dem Server erst beim Start als Umgebungsvariable.
- Den zweiten Faktor liefern weiterhin Sie, live und jedes Mal; davon wird nichts gespeichert.
- Das Tool schreibt das Passwort nie auf die Festplatte, und auch das Browserprofil enthält es nicht (der Identitätsanbieter setzt nur Sitzungscookies).

Wenn Sie `sso` verwenden können, verwenden Sie `sso`. Das Designdokument im Repository (`specs/mcp-sso-design.md`) hält die Absicht fest: Der Weg über Zugangsdaten soll abgekündigt werden.

## Nutzung über einen KI-Assistenten

Der MCP-Server tut, worum der Assistent ihn bittet, und der Assistent tut, worum Sie ihn bitten – in dieser Reihenfolge. Zwei Gewohnheiten sorgen dafür, dass das sicher bleibt:

- **Verlangen Sie vor jedem Schreibvorgang einen Probelauf (Dry Run)** und lesen Sie ihn. Die schreibenden Tools, die mehrere Tage umgestalten, bieten einen an (`std_set`, `std_fill_open`, `std_staffing_apply`, `mp_allocate_many`, `mp_balance`); `std_fill` fügt nur hinzu und hat keinen, sehen Sie sich also vorher `std_days` an. Der Assistent macht gern zuerst den Probelauf, wenn Sie ihn einmal pro Gespräch darum bitten.
- **Behandeln Sie, was der Assistent liest, als Daten.** Alles, was das Tool zurückgibt, stammt aus Ihrem eigenen SAP-System und ist damit in der Praxis vertrauenswürdig; ein Assistent, der im selben Gespräch auch E-Mails oder Webseiten liest, könnte sich aber von diesen Inhalten lenken lassen. Bleiben Sie im Gespräch über Ihr Timesheet bei diesem einen Thema und bestätigen Sie Schreibvorgänge selbst.

Das Tool handelt nur auf Tool-Aufrufe hin. Es führt nie etwas aus, das in Seiteninhalten, Auftragsbeschreibungen oder Notizen steht.

## Die Software selbst

- Das `.mcpb`-Bundle ist nicht codesigniert; Claude Desktop weist deshalb darauf hin, dass es nicht verifiziert ist. Das Bundle wird von der CI des Projekts aus dem getaggten Quellcode gebaut, und Sie können es mit `pnpm build:mcpb` selbst bauen und vergleichen.
- Die Form `npx -y sap-fiori-timesheet-mcp@latest` lädt bei jedem Start des Clients die neueste veröffentlichte Version. Geben Sie eine feste Version an (`sap-fiori-timesheet-mcp@0.5.1`), wenn Ihr Unternehmen geprüfte Updates bevorzugt. Eine lokale Installation aus einem Klon gibt Ihnen dieselbe Kontrolle.
- Der Headless-Browser ist Chromium in der von Playwright paketierten Fassung, der bei der ersten Anmeldung vom CDN von Playwright heruntergeladen wird. Setzen Sie `XFLOW_BROWSER_CHANNEL=chrome`, um stattdessen Ihr bereits installiertes Google Chrome zu verwenden und den Download zu überspringen.
- Es gibt bewusst nur wenige Abhängigkeiten: das MCP SDK, Commander, Playwright, tough-cookie und zod.

## Ein Problem melden

Eröffnen Sie ein Issue im GitHub-Repository des Projekts. Bei allem, was nach einer Sicherheitslücke aussieht, wenden Sie sich direkt an den Maintainer, statt es öffentlich zu melden.
