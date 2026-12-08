---
title: Fichiers et codes de sortie
description: Ce que l'outil écrit sur le disque, où, avec quelles permissions, et ce que signifie chaque code de sortie.
---

## Fichiers sur le disque

| Chemin (par défaut) | Contenu | Mode | Modifiable via |
| --- | --- | --- | --- |
| `~/.config/xflow-timesheet/session.json` | Les cookies de la session SAP (`SAP_SESSIONID_<SID>_<client>` et cookies associés), l'URL du launchpad et l'heure de création. | `0600` | `XFLOW_SESSION_FILE`, `--session-file` |
| `~/.config/xflow-timesheet/profile/` | Un profil Chromium dédié. Ses cookies comprennent le cookie de session propre au fournisseur d'identité : c'est lui qui permet le renouvellement silencieux. | `0700` | `XFLOW_PROFILE_DIR`, `--profile-dir` |
| Le cache des navigateurs de Playwright (macOS `~/Library/Caches/ms-playwright`, Linux `~/.cache/ms-playwright`, Windows `%LOCALAPPDATA%\ms-playwright`) | La version de Chromium téléchargée lors de la première connexion ; partagée par toutes les installations de la machine. | | `PLAYWRIGHT_BROWSERS_PATH` (une variable de Playwright) |
| `sso-debug/` (uniquement avec `login --debug-dir`) | Capture d'écran et HTML de la page du fournisseur d'identité quand une connexion par identifiants échoue ou reste bloquée. | | l'argument `--debug-dir` |
| Le fichier de configuration du client MCP, plus une copie `.bak` (uniquement avec `install-mcp`) | L'entrée du serveur. | | `--config-path` |

Rien d'autre n'est écrit. L'outil ne tient pas de fichier journal à lui : il écrit son journal sur stderr, que certains clients MCP enregistrent pour vous (voir [Trouver les journaux](/sap-fiori-timesheet-mcp/fr/how-to/troubleshoot/#trouver-les-journaux-et-signaler-un-problème)). Aucun mot de passe, code à usage unique ni valeur de cookie n'apparaît jamais dans la sortie ou le journal ; les erreurs ne mentionnent que des hôtes, des codes de statut et des noms de cookies.

Sous Windows, `~` désigne votre dossier utilisateur : la session et le profil se trouvent sous `%USERPROFILE%\.config\xflow-timesheet\`.

## Codes de sortie (CLI)

| Code | Signification |
| --- | --- |
| `0` | Succès. |
| `1` | Erreur d'utilisation, ou aucune session enregistrée. |
| `2` | Le fournisseur d'identité a refusé la connexion (adresse e-mail ou mot de passe incorrects, connexion annulée ou délai dépassé). |
| `3` | La session SAP a expiré et n'a pas pu être renouvelée silencieusement : une connexion dans une fenêtre est nécessaire (`xflow-timesheet sso`). Également renvoyé par `sso --no-interactive` quand une fenêtre aurait été nécessaire. |
| `4` | SAP a refusé quelque chose. Le détail est affiché ; avec `std fill` et les autres commandes jour par jour, les résultats des jours qui ont réussi sont tout de même affichés. |

## Erreurs MCP

Les outils ne font jamais planter le serveur. Un échec est renvoyé sous forme de message texte avec `isError: true`. Les messages que vous risquez le plus de rencontrer :

| Le message commence par | Signification |
| --- | --- |
| `The identity provider needs a fresh sign-in.` | Appelez `sso_login` ; l'utilisateur doit se connecter dans la fenêtre. |
| `The browser profile … is already in use` | Une autre exécution de la CLI ou un autre hôte MCP utilise le profil ; patientez, ou définissez `XFLOW_PROFILE_DIR` pour chaque instance. |
| `A login is already in progress` | Une connexion par identifiants attend `login_submit_otp` ou `login_wait`. |
| `No favorite "…"` | Le nom ou l'id du favori est inconnu ; les noms connus sont listés. |
| `Give an item (attendance type or an order) or a favorite.` | L'outil d'écriture n'a reçu ni l'un ni l'autre. |
| `SAP error: …` | SAP a refusé la requête ; le texte de l'erreur OData suit. |
| Un tableau JSON de résultats par jour | Une écriture sur plusieurs jours dont au moins un a été refusé ; chaque élément indique `ok` et le motif. |
