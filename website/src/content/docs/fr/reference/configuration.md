---
title: Configuration
description: Chaque paramètre, sa valeur par défaut, et où le définir selon la façon dont vous lancez l'outil.
---

L'outil lit les variables d'environnement au démarrage. Aucune n'est obligatoire : les valeurs par défaut pointent vers le portail xflow et vers `~/.config/xflow-timesheet/` pour les fichiers locaux. Une variable définie mais vide — ou restée sous la forme d'un espace réservé `${user_config.…}` non substitué — est considérée comme non définie (l'extension Claude Desktop transmet chaque champ du formulaire, rempli ou non, et selon la version, un champ facultatif vide arrive sous l'une ou l'autre forme).

## Variables

| Variable | Rôle | Valeur par défaut |
| --- | --- | --- |
| `XFLOW_LAUNCHPAD_URL` | URL du launchpad Fiori. L'hôte SAP (origine) en est déduit. | Le launchpad du portail xflow (`https://<xflow host>/fiori/shells/abap/FioriLaunchpad.html#Shell-home`) |
| `XFLOW_SESSION_FILE` | Emplacement où sont enregistrés les cookies de la session SAP (mode 0600). | `~/.config/xflow-timesheet/session.json` |
| `XFLOW_PROFILE_DIR` | Le profil de navigateur dédié, qui mémorise la connexion auprès du fournisseur d'identité (mode 0700). À conserver sur un disque local chiffré. | `~/.config/xflow-timesheet/profile` |
| `XFLOW_BROWSER_CHANNEL` | Canal de navigateur Playwright : `chromium` (fourni, téléchargé lors de la première connexion) ou `chrome` (le Google Chrome installé ; certains fournisseurs d'identité brident Chromium, trop facilement reconnu comme navigateur automatisé). | `chromium` |
| `XFLOW_EMAIL` | Adresse e-mail du compte, pour `login` / `login_start` par identifiants. | demandée / à fournir |
| `XFLOW_PASSWORD` | Mot de passe du compte, pour la même connexion. L'outil ne l'écrit jamais sur le disque. Voir [Sécurité](/sap-fiori-timesheet-mcp/fr/explanation/security/#mode-identifiants). | demandé / à fournir |
| `XFLOW_SAP_CLIENT` | Mandant SAP (paramètre de requête `sap-client`), si le système exige d'en fixer un, par ex. `006`. | aucune |
| `XFLOW_LANGUAGE` | Langue de connexion SAP (`sap-language`), code à deux lettres. | `EN` |

La variable `PLAYWRIGHT_BROWSERS_PATH`, propre à Playwright, déplace le cache des navigateurs téléchargés.

Le dossier `~/.config/xflow-timesheet/` est utilisé sur toutes les plateformes. Sous Windows, `~` désigne votre dossier utilisateur : les fichiers se trouvent donc dans `%USERPROFILE%\.config\xflow-timesheet\` (par exemple `C:\Users\you\.config\xflow-timesheet\`).

## Ordre de priorité

Les options de la CLI (`--launchpad-url`, `--session-file`, `--profile-dir`) l'emportent sur l'environnement, qui l'emporte sur les valeurs par défaut.

## Où les définir

| Façon de lancer l'outil | Où placer les variables |
| --- | --- |
| CLI | Votre shell (voir [Définir une variable pour la CLI](#définir-une-variable-pour-la-cli) ci-dessous) ou la ligne de commande. L'outil ne lit **pas** de fichier `.env` ; le fichier `.env.example` du dépôt n'est qu'un modèle qui liste les variables. |
| Client MCP configuré par un fichier JSON | Le bloc `"env": { … }` de l'entrée du serveur. |
| Extension Claude Desktop (`.mcpb`) | Le formulaire de paramètres de l'extension ; chaque champ correspond à une variable (voir ci-dessous). |

## Définir une variable pour la CLI

La syntaxe dépend de votre shell. Pour définir `XFLOW_LAUNCHPAD_URL` durablement, afin que chaque nouveau terminal la prenne en compte :

| Shell | Commande |
| --- | --- |
| macOS / Linux (zsh, bash) | Ajoutez `export XFLOW_LAUNCHPAD_URL="https://…"` à `~/.zshrc` (shell par défaut sous macOS) ou à `~/.bashrc`, puis ouvrez un nouveau terminal. |
| Windows PowerShell | `[Environment]::SetEnvironmentVariable("XFLOW_LAUNCHPAD_URL", "https://…", "User")`, puis ouvrez un nouveau terminal. |
| Invite de commandes Windows | `setx XFLOW_LAUNCHPAD_URL "https://…"`, puis ouvrez un nouveau terminal. |

Pour le terminal en cours uniquement, utilisez `export XFLOW_LAUNCHPAD_URL="https://…"` (zsh, bash), `$env:XFLOW_LAUNCHPAD_URL = "https://…"` (PowerShell) ou `set "XFLOW_LAUNCHPAD_URL=https://…"` (invite de commandes). Mettez l'URL entre guillemets : sinon, dans zsh et bash, le `#` de `#Shell-home` ferait commencer un commentaire.

Les variables définies ainsi ne concernent que la CLI. Les clients MCP démarrent eux-mêmes le serveur et ne lisent pas le profil de votre shell : pour eux, placez la variable dans le bloc `env` de l'entrée du serveur.

## Paramètres de l'extension Claude Desktop

| Champ du formulaire | Variable | Obligatoire | Remarques |
| --- | --- | --- | --- |
| Fiori launchpad URL | `XFLOW_LAUNCHPAD_URL` | oui | Prérempli avec le launchpad du portail xflow. |
| SSO email (optional) | `XFLOW_EMAIL` | non | Uniquement pour `login_start`. |
| SSO password (optional) | `XFLOW_PASSWORD` | non | Marqué comme sensible : Claude Desktop le conserve dans le trousseau du système et le transmet sous forme de variable d'environnement. |
| SAP client (optional) | `XFLOW_SAP_CLIENT` | non | |
| Logon language | `XFLOW_LANGUAGE` | non | `EN` par défaut. |

L'extension se déclare compatible avec Claude Desktop 0.10 ou version ultérieure, sous macOS et Windows, avec Node.js 20 ou version ultérieure.

## Fichiers de configuration des clients MCP

Écrits par `xflow-timesheet install-mcp --client <client>`, ou à la main :

| Client | Fichier | Structure |
| --- | --- | --- |
| Claude Code | `~/.claude.json` | table `mcpServers` |
| Claude Desktop | macOS `~/Library/Application Support/Claude/claude_desktop_config.json` ; Windows `%APPDATA%\Claude\claude_desktop_config.json` ; Linux `$XDG_CONFIG_HOME/Claude/claude_desktop_config.json` | table `mcpServers` |
| Cursor | `~/.cursor/mcp.json` | table `mcpServers` |
| VS Code | macOS `~/Library/Application Support/Code/User/mcp.json` ; Windows `%APPDATA%\Code\User\mcp.json` ; Linux `$XDG_CONFIG_HOME/Code/User/mcp.json` | table `servers`, chaque entrée porte `"type": "stdio"` |
| opencode | `$XDG_CONFIG_HOME/opencode/opencode.json`, par défaut `~/.config/opencode/opencode.json` sur toutes les plateformes | table `mcp`, chaque entrée est de la forme `{ "type": "local", "command": [command, ...args], "enabled": true }`, avec les variables sous `environment` |

L'entrée du serveur s'appelle `xflow-timesheet`. Sa `command` est soit `npx` avec `["-y", "sap-fiori-timesheet-mcp@latest"]` (la forme `--npx`), soit le binaire `xflow-timesheet-mcp` présent dans le PATH, soit `node` avec le chemin de `bin/xflow-timesheet-mcp.js` dans un clone du dépôt. Pour OpenCode, la même ligne de commande est écrite sous forme d'un unique tableau `command`.
