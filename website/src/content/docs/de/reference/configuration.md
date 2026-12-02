---
title: Konfiguration
description: Alle Einstellungen, ihre Standardwerte und wo Sie sie je nach Betriebsart des Tools festlegen.
---

Das Tool liest beim Start Umgebungsvariablen. Keine davon ist Pflicht: Die Standardwerte zeigen auf das Portal von BearingPoint und für lokale Dateien auf `~/.config/xflow-timesheet/`. Eine Variable, die gesetzt, aber leer ist – oder als nicht ersetzter Platzhalter `${user_config.…}` übrig bleibt –, gilt als nicht gesetzt. (Die Claude-Desktop-Erweiterung übergibt jedes Formularfeld, ob ausgefüllt oder nicht, und je nach Version kommt ein leeres optionales Feld in der einen oder der anderen Form an.)

## Variablen

| Variable | Zweck | Standardwert |
| --- | --- | --- |
| `XFLOW_LAUNCHPAD_URL` | URL des Fiori-Launchpads. Der SAP-Host (Origin) wird daraus abgeleitet. | `https://xflow.bearingpoint.com/fiori/shells/abap/FioriLaunchpad.html#Shell-home` |
| `XFLOW_SESSION_FILE` | Speicherort der SAP-Sitzungscookies (Modus 0600). | `~/.config/xflow-timesheet/session.json` |
| `XFLOW_PROFILE_DIR` | Das eigene Browserprofil, das sich die Anmeldung beim Identitätsanbieter merkt (Modus 0700). Legen Sie es auf einen lokalen, verschlüsselten Datenträger. | `~/.config/xflow-timesheet/profile` |
| `XFLOW_BROWSER_CHANNEL` | Playwright-Browserkanal: `chromium` (mitgeliefert, wird bei der ersten Anmeldung heruntergeladen) oder `chrome` (das installierte Google Chrome; manche Identitätsanbieter bremsen ein nach Automatisierung aussehendes Chromium aus). | `chromium` |
| `XFLOW_EMAIL` | E-Mail-Adresse des Kontos für die Anmeldung mit Zugangsdaten über `login` / `login_start`. | wird abgefragt / muss übergeben werden |
| `XFLOW_PASSWORD` | Passwort des Kontos für dieselbe Anmeldung. Das Tool schreibt es nie auf die Festplatte. Siehe [Sicherheit](/sap-fiori-timesheet-mcp/de/explanation/security/#modus-mit-zugangsdaten). | wird abgefragt / muss übergeben werden |
| `XFLOW_SAP_CLIENT` | SAP-Mandant (Query-Parameter `sap-client`), falls das System einen fest vorgegebenen Mandanten braucht, z. B. `006`. | keiner |
| `XFLOW_LANGUAGE` | SAP-Anmeldesprache (`sap-language`), zweistelliger Code. | `EN` |

Mit der Playwright-eigenen Variable `PLAYWRIGHT_BROWSERS_PATH` verlegen Sie den Cache des heruntergeladenen Browsers.

Das Verzeichnis `~/.config/xflow-timesheet/` wird auf jeder Plattform verwendet, auch unter macOS und Windows.

## Rangfolge

CLI-Optionen (`--launchpad-url`, `--session-file`, `--profile-dir`) haben Vorrang vor der Umgebung, die Umgebung hat Vorrang vor den Standardwerten.

## Wo Sie die Variablen setzen

| So nutzen Sie das Tool | Hier gehören die Variablen hin |
| --- | --- |
| CLI | In Ihr Shell-Profil (`export XFLOW_LAUNCHPAD_URL=…`) oder auf die Befehlszeile. Das Tool liest **keine** `.env`-Datei; die `.env.example` im Repository ist nur eine Vorlage, die die Variablen auflistet. |
| MCP-Client mit JSON-Konfiguration | In den Block `"env": { … }` des Servereintrags. |
| Claude-Desktop-Erweiterung (`.mcpb`) | In das Einstellungsformular der Erweiterung; jedes Feld entspricht einer Variable (siehe unten). |

## Einstellungen der Claude-Desktop-Erweiterung

| Formularfeld | Variable | Pflicht | Hinweise |
| --- | --- | --- | --- |
| Fiori launchpad URL | `XFLOW_LAUNCHPAD_URL` | ja | Mit dem Portal von BearingPoint vorbelegt. |
| SSO email (optional) | `XFLOW_EMAIL` | nein | Nur für `login_start`. |
| SSO password (optional) | `XFLOW_PASSWORD` | nein | Als vertraulich gekennzeichnet: Claude Desktop legt es im Schlüsselbund des Betriebssystems ab und übergibt es als Umgebungsvariable. |
| SAP client (optional) | `XFLOW_SAP_CLIENT` | nein | |
| Logon language | `XFLOW_LANGUAGE` | nein | Standardwert `EN`. |

Die Erweiterung erklärt sich kompatibel mit Claude Desktop 0.10 oder neuer, unter macOS und Windows, mit Node.js 20 oder neuer.

## Konfigurationsdateien der MCP-Clients

Geschrieben von `xflow-timesheet install-mcp --client <client>` oder von Hand:

| Client | Datei | Aufbau |
| --- | --- | --- |
| Claude Code | `~/.claude.json` | Map `mcpServers` |
| Claude Desktop | macOS `~/Library/Application Support/Claude/claude_desktop_config.json`; Windows `%APPDATA%\Claude\claude_desktop_config.json`; Linux `$XDG_CONFIG_HOME/Claude/claude_desktop_config.json` | Map `mcpServers` |
| Cursor | `~/.cursor/mcp.json` | Map `mcpServers` |
| VS Code | macOS `~/Library/Application Support/Code/User/mcp.json`; Windows `%APPDATA%\Code\User\mcp.json`; Linux `$XDG_CONFIG_HOME/Code/User/mcp.json` | Map `servers`, die Einträge tragen `"type": "stdio"` |
| opencode | `$XDG_CONFIG_HOME/opencode/opencode.json`, standardmäßig `~/.config/opencode/opencode.json` auf jeder Plattform | Map `mcp`, die Einträge haben die Form `{ "type": "local", "command": [command, ...args], "enabled": true }`, Variablen unter `environment` |

Der Servereintrag heißt `xflow-timesheet`. Sein `command` ist entweder `npx` mit `["-y", "sap-fiori-timesheet-mcp@latest"]` (die `--npx`-Variante), das Programm `xflow-timesheet-mcp` im PATH oder `node` mit dem Pfad zu `bin/xflow-timesheet-mcp.js` in einem Checkout. Für OpenCode wird dieselbe Befehlszeile als ein einziges `command`-Array geschrieben.
