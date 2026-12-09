---
title: Mit einem anderen SAP-System nutzen
description: Richten Sie das Tool auf Ihr eigenes SAP-Fiori-Launchpad statt auf das xflow-Portal aus, und erfahren Sie, welche Voraussetzungen dafür gelten müssen.
---

Standardmäßig arbeitet das Tool mit dem xflow-Portal, für das es gebaut wurde, aber alles, was für dieses System spezifisch ist, lässt sich einstellen. So nutzen Sie es mit einer anderen SAP-Fiori-Installation:

## 1. Launchpad-URL festlegen

Der SAP-Host wird aus der Launchpad-URL abgeleitet. Geben Sie die vollständige URL Ihres Fiori-Launchpads an, einschließlich des Fragments `#Shell-home`, falls Ihr System eines verwendet.

| Wo Sie es ausführen | Wie Sie es festlegen |
| --- | --- |
| Claude Desktop (`.mcpb`) | Das Feld **Fiori launchpad URL** in den Einstellungen der Erweiterung. |
| Jeder andere MCP-Client | Ein `env`-Block im Servereintrag: `"env": { "XFLOW_LAUNCHPAD_URL": "https://fiori.example.com/sap/bc/ui2/flp#Shell-home" }` |
| CLI | Eine Umgebungsvariable (`export XFLOW_LAUNCHPAD_URL="…"` in zsh oder bash, `$env:XFLOW_LAUNCHPAD_URL = "…"` in PowerShell; siehe [wie Sie sie dauerhaft setzen](/sap-fiori-timesheet-mcp/de/reference/configuration/#eine-variable-für-die-cli-setzen)) oder die Option `--launchpad-url` bei jedem Befehl. Das Tool liest keine `.env`-Datei. |

## 2. Optional Mandant und Sprache festlegen

Wenn Ihr System einen bestimmten Mandanten (`sap-client`) oder eine bestimmte Anmeldesprache erfordert, setzen Sie auf dieselbe Weise `XFLOW_SAP_CLIENT` (z. B. `006`) und `XFLOW_LANGUAGE` (Standard `EN`). Beide werden als Query-Parameter an jede Anfrage angehängt.

## 3. Anmelden und prüfen

```bash
xflow-timesheet sso
xflow-timesheet whoami
xflow-timesheet std info
```

`whoami` gibt den Host aus, mit dem der Befehl verbunden war; `std info` zeigt die Personalnummer und das Datenerfassungsprofil, das SAP Ihnen zugewiesen hat.

## Was gegeben sein muss

Das Tool funktioniert überall, wo die *Apps* laufen – nicht auf jedem beliebigen SAP-System. Es setzt voraus:

- Das Fiori-Launchpad stellt die App **Standard Timesheet** bereit (`#StandardTimesheet-manage`, OData-Service `ZHCM_TIMESHEET_MAN_SRV`) und, für die `mp`-Befehle, die App **Multiproject Timesheet** (`#MultiprojectTimesheet-manage`, Service `ZHCM_TIMESHEET_MAN_V2_SRV_01` samt Sperrservice `ZB_LOCK_SRV`). Das sind kundeneigene Services (`Z`), ein System ohne sie funktioniert also nicht. Siehe die [OData-Referenz](/sap-fiori-timesheet-mcp/de/reference/sap-odata/).
- Die Anmeldung läuft über eine Browserseite, die das Tool erkennen kann. Der interaktive `sso`-Ablauf funktioniert mit **jedem** Identitätsanbieter, weil Sie selbst tippen. Die Verlängerung im Hintergrund und der Befehl `login` mit Zugangsdaten erkennen Microsoft Entra ID und Formulare im ADFS-Stil. Was das für andere Identitätsanbieter bedeutet, wird unter [Was heute unterstützt wird](/sap-fiori-timesheet-mcp/de/explanation/supported-today/) erläutert.

Die Codes für Anwesenheitsarten und Aufträge sind Ihre eigenen, nicht die aus den Beispielen auf diesen Seiten. Sie finden sie mit `std attendance-types`, `std chargeable-orders` und `std non-chargeable-orders` (siehe [Jobcodes und Codes](/sap-fiori-timesheet-mcp/de/reference/jobcodes/)).
