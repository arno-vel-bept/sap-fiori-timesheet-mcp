---
title: Konfiguration
description: Alle Einstellungen, ihre Standardwerte und wo Sie sie je nach Betriebsart des Tools festlegen.
---

Das Tool liest beim Start Umgebungsvariablen. Keine davon ist Pflicht: Die Standardwerte zeigen auf das xflow-Portal und für lokale Dateien auf `~/.config/xflow-timesheet/`. Eine Variable, die gesetzt, aber leer ist – oder als nicht ersetzter Platzhalter `${user_config.…}` übrig bleibt –, gilt als nicht gesetzt. (Die Claude-Desktop-Erweiterung übergibt jedes Formularfeld, ob ausgefüllt oder nicht, und je nach Version kommt ein leeres optionales Feld in der einen oder der anderen Form an.)

## Variablen

| Variable | Zweck | Standardwert |
| --- | --- | --- |
| `XFLOW_LAUNCHPAD_URL` | URL des Fiori-Launchpads. Der SAP-Host (Origin) wird daraus abgeleitet. | Das Launchpad des xflow-Portals (`https://<xflow host>/fiori/shells/abap/FioriLaunchpad.html#Shell-home`) |
| `XFLOW_SESSION_FILE` | Speicherort der SAP-Sitzungscookies (Modus 0600). | `~/.config/xflow-timesheet/session.json` |
| `XFLOW_PROFILE_DIR` | Das eigene Browserprofil, das sich die Anmeldung beim Identitätsanbieter merkt (Modus 0700). Legen Sie es auf einen lokalen, verschlüsselten Datenträger. | `~/.config/xflow-timesheet/profile` |
| `XFLOW_BROWSER_CHANNEL` | Playwright-Browserkanal: `chromium` (mitgeliefert, wird bei der ersten Anmeldung heruntergeladen) oder `chrome` (das installierte Google Chrome; manche Identitätsanbieter bremsen ein nach Automatisierung aussehendes Chromium aus). | `chromium` |
| `XFLOW_EMAIL` | E-Mail-Adresse des Kontos für die Anmeldung mit Zugangsdaten über `login` / `login_start`. | wird abgefragt / muss übergeben werden |
| `XFLOW_PASSWORD` | Passwort des Kontos für dieselbe Anmeldung. Das Tool schreibt es nie auf die Festplatte. Siehe [Sicherheit](/sap-fiori-timesheet-mcp/de/explanation/security/#modus-mit-zugangsdaten). | wird abgefragt / muss übergeben werden |
| `XFLOW_SAP_CLIENT` | SAP-Mandant (Query-Parameter `sap-client`), falls das System einen fest vorgegebenen Mandanten braucht, z. B. `006`. | keiner |
| `XFLOW_LANGUAGE` | SAP-Anmeldesprache (`sap-language`), zweistelliger Code. | `EN` |

Mit der Playwright-eigenen Variable `PLAYWRIGHT_BROWSERS_PATH` verlegen Sie den Cache des heruntergeladenen Browsers.

Das Verzeichnis `~/.config/xflow-timesheet/` wird auf jeder Plattform verwendet. Unter Windows steht `~` für Ihren Benutzerordner, die Dateien liegen dort also in `%USERPROFILE%\.config\xflow-timesheet\` (z. B. `C:\Users\you\.config\xflow-timesheet\`).

## Rangfolge

CLI-Optionen (`--launchpad-url`, `--session-file`, `--profile-dir`) haben Vorrang vor der Umgebung, die Umgebung hat Vorrang vor den Standardwerten.

## Wo Sie die Variablen setzen

| So nutzen Sie das Tool | Hier gehören die Variablen hin |
| --- | --- |
| CLI | In Ihre Shell (siehe unten [Eine Variable für die CLI setzen](#eine-variable-für-die-cli-setzen)) oder auf die Befehlszeile. Das Tool liest **keine** `.env`-Datei; die `.env.example` im Repository ist nur eine Vorlage, die die Variablen auflistet. |
| MCP-Client mit JSON-Konfiguration | In den Block `"env": { … }` des Servereintrags. |
| Claude-Desktop-Erweiterung (`.mcpb`) | In das Einstellungsformular der Erweiterung; jedes Feld entspricht einer Variable (siehe unten). |

## Eine Variable für die CLI setzen

Wie Sie eine Variable setzen, hängt von Ihrer Shell ab. So setzen Sie `XFLOW_LAUNCHPAD_URL` dauerhaft, sodass jedes neue Terminal sie übernimmt:

| Shell | Befehl |
| --- | --- |
| macOS / Linux (zsh, bash) | Fügen Sie `export XFLOW_LAUNCHPAD_URL="https://…"` in `~/.zshrc` (Standard unter macOS) oder `~/.bashrc` ein und öffnen Sie danach ein neues Terminal. |
| Windows PowerShell | `[Environment]::SetEnvironmentVariable("XFLOW_LAUNCHPAD_URL", "https://…", "User")`, danach ein neues Terminal öffnen. |
| Windows-Eingabeaufforderung | `setx XFLOW_LAUNCHPAD_URL "https://…"`, danach ein neues Terminal öffnen. |

Nur für das aktuelle Terminal verwenden Sie `export XFLOW_LAUNCHPAD_URL="https://…"` (zsh, bash), `$env:XFLOW_LAUNCHPAD_URL = "https://…"` (PowerShell) oder `set "XFLOW_LAUNCHPAD_URL=https://…"` (Eingabeaufforderung). Setzen Sie die URL in Anführungszeichen: Das `#` in `#Shell-home` leitet in zsh und bash sonst einen Kommentar ein.

So gesetzte Variablen erreichen nur die CLI. MCP-Clients starten den Server selbst und lesen Ihr Shell-Profil nicht; tragen Sie die Variable für sie in den `env`-Block des Servereintrags ein.

## Einstellungen der Claude-Desktop-Erweiterung

| Formularfeld | Variable | Pflicht | Hinweise |
| --- | --- | --- | --- |
| Fiori launchpad URL | `XFLOW_LAUNCHPAD_URL` | ja | Mit dem Launchpad des xflow-Portals vorbelegt. |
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
