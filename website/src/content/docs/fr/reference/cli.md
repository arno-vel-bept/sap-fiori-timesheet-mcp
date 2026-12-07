---
title: Commandes de la CLI
description: Toutes les commandes xflow-timesheet, avec leurs arguments, leurs options et leurs valeurs par défaut.
---

La commande s'appelle `xflow-timesheet` (ou `npx -y -p sap-fiori-timesheet-mcp xflow-timesheet …` sans installation). `xflow-timesheet --help` et `xflow-timesheet <command> --help` affichent les mêmes informations.

## Options globales

| Option | Effet |
| --- | --- |
| `--launchpad-url <url>` | URL du launchpad Fiori (variable `XFLOW_LAUNCHPAD_URL`). L'hôte SAP en est déduit. |
| `--session-file <path>` | Emplacement où la session SAP est enregistrée (variable `XFLOW_SESSION_FILE`). |
| `--profile-dir <path>` | Le profil de navigateur qui mémorise la connexion auprès du fournisseur d'identité (variable `XFLOW_PROFILE_DIR`). |
| `-v, --version` | Affiche la version. |

Conventions communes aux commandes ci-dessous :

- Les dates s'écrivent `YYYY-MM-DD`. Quand une commande accepte `<dates...>`, chaque argument peut être un jour, une plage `a..b` (jours ouvrés uniquement, sauf avec `--include-weekends`) ou une liste séparée par des virgules.
- `--from <date>` / `--to <date>` valent par défaut le premier et le dernier jour du mois en cours.
- `--json` affiche la même structure que celle renvoyée par l'outil MCP correspondant.
- `--dry-run` affiche ce qui serait imputé, sans rien écrire. Disponible sur `std set`, `std fill-open`, `std staffing --apply`, `mp plan` et `mp balance`.
- Options d'élément d'imputation (sur toutes les commandes qui imputent) : `-a, --attendance-type <code>`, `-o, --order <code>`, `-s, --sales-order <code>`, `-i, --sales-order-item <code>` ; `-f, --favorite <name-or-id>` là où c'est indiqué. Voir [Jobcodes et codes](/sap-fiori-timesheet-mcp/fr/reference/jobcodes/).
- Toute commande qui interroge SAP renouvelle d'abord silencieusement une session expirée, et échoue avec le code de sortie 3 quand une fenêtre de connexion serait nécessaire. Voir [Fichiers et codes de sortie](/sap-fiori-timesheet-mcp/fr/reference/files-and-exit-codes/).

## Session

| Commande | Options | Description |
| --- | --- | --- |
| `sso` | `--no-interactive`, `--timeout <seconds>` (240) | Établit une session via le profil de navigateur : sans aucune interaction quand le fournisseur d'identité reconnaît encore le navigateur, sinon dans une fenêtre où vous vous connectez vous-même. Avec `--no-interactive`, aucune fenêtre ne s'ouvre et la commande se termine avec le code 3. |
| `login` | `-e, --email <email>`, `-p, --password <password>`, `-o, --otp <code>`, `--headed`, `--timeout <seconds>` (240), `--debug-dir <dir>` | Connexion par identifiants, conservée pour compatibilité (variables `XFLOW_EMAIL` / `XFLOW_PASSWORD`, sinon demandés à l'invite ; la saisie du mot de passe est masquée). Demande le code de double authentification si nécessaire. `--headed` affiche le navigateur ; en cas d'échec, `--debug-dir` enregistre une capture d'écran et le HTML de la page du fournisseur d'identité. |
| `logout` | `--forget-identity` | Supprime la session SAP enregistrée ; avec l'option, supprime aussi le profil de navigateur. |
| `session status` | | Indique si une session est enregistrée, quels cookies elle contient et quand ils expirent, et si l'identité est mémorisée. Code de sortie 1 en l'absence de session. |
| `whoami` | | Demande à SAP qui vous êtes (utilisateur, nom, mandant, langue, hôte). Permet de vérifier que la session fonctionne. |
| `doctor` | | Vérifie Node, la session, l'identité, le navigateur, le lanceur MCP et l'enregistrement dans chaque client, ainsi qu'un `opencode.json` dans le dépôt git courant, qui y remplace la configuration globale d'OpenCode. Code de sortie 1 en cas de problème. |
| `install-mcp` | `-c, --client <client>` (obligatoire : `claude-code`, `claude-desktop`, `cursor`, `vscode`, `opencode`), `--config-path <file>`, `--print`, `--session-file-env`, `--npx` | Enregistre le serveur MCP dans le fichier de configuration du client (une copie `.bak` est conservée). Voir [Autres clients MCP](/sap-fiori-timesheet-mcp/fr/install/other-mcp-clients/). |
| `http get <path>` | `-H, --header <Name:Value...>` | `GET` authentifié sur l'hôte SAP, pour l'exploration. |

## Standard Timesheet : `std`

### Lecture

| Commande | Options | Description |
| --- | --- | --- |
| `std days` | plage, `--json` | Chaque jour ouvré de la plage : rempli ou `MISSING`, heures théoriques, imputées et manquantes, entrées. |
| `std open-days` | plage, `--json` | Uniquement les jours ouvrés des périodes ouvertes auxquels il manque encore des heures, avec ce qui y est déjà imputé. |
| `std entries` | plage, `--json` | Les entrées, avec compteur, date, heures, statut et élément d'imputation. |
| `std calendar` | plage, `--json` | Les jours du calendrier, avec heures théoriques, indicateur de jour ouvré et statut de la période. |
| `std info` | `--json` | Matricule, profil de saisie, paramètres de libération. |
| `std jobcodes [codes...]` | plage, `--json` | Les jobcodes présents dans la plage, avec jours, heures, part et dates ; avec des codes, uniquement ceux-là (vide = absent). |
| `std staffing` | plage, `--apply`, `--dates <d1,d2>`, `--no-release`, `--dry-run`, `--json` | Le plan de staffing MDS. `--apply` l'impute sur les jours ouverts auxquels il manque encore les heures planifiées ; `--dates` limite les jours concernés. |
| `std worklist` | plage, `--json` | Liste de travail (affectations). |
| `std favorites` | `--json` | Les favoris, avec nom, id, heures par défaut et élément d'imputation. |
| `std attendance-types [query]` | plage, `--top <n>`, `--json` | Types de présence / d'absence (AWART). |
| `std chargeable-orders [query]` | plage, `--top <n>`, `--json` | Commandes client facturables (RKDAUF), avec client, partenaire et manager. |
| `std non-chargeable-orders [query]` | plage, `--top <n>`, `--json` | Ordres récepteurs non facturables (RAUFNR). |
| `std sales-order-items <salesOrder>` | plage, `--json` | Postes (RKDPOS) d'une commande client. |

La recherche des trois commandes d'aide à la saisie porte sur le texte de la description, en respectant la casse ; une recherche qui ressemble à un code est résolue par code, même quand ce code ne figure pas sur la première page.

### Écriture

| Commande | Options | Description |
| --- | --- | --- |
| `std fill <dates...>` | options d'élément d'imputation, `-f, --favorite`, `-h, --hours <n>`, `-t, --short-text <text>`, `-n, --notes <text>`, `--include-weekends`, `--no-release`, `--json` | Impute le même élément sur chaque jour, en plus de ce qui s'y trouve déjà. Par défaut, les heures du favori, sinon 8. |
| `std set <dates...>` | options d'élément d'imputation, `-f, --favorite`, `-h, --hours <n>`, `-t, --short-text <text>`, `--include-weekends`, `--no-release`, `--dry-run`, `--json` | Fait en sorte que chaque jour contienne exactement cet élément : les entrées existantes du jour sont d'abord supprimées. |
| `std fill-open` | plage, options d'élément d'imputation, `-f, --favorite`, `--max-hours <n>`, `-t, --short-text <text>`, `--no-release`, `--dry-run`, `--json` | Impute l'élément sur chaque jour encore ouvert de la plage, à hauteur des heures manquantes de chaque jour (plafonnées par `--max-hours`). |
| `std update <counter> <date>` | options d'élément d'imputation, `-h, --hours <n>`, `-t, --short-text <text>`, `--no-release`, `--json` | Modifie les heures et l'élément d'imputation d'une entrée existante. |
| `std remove <counters...>` | plage, `--json` | Supprime des entrées par compteur ; elles doivent se trouver dans la plage. |
| `std favorite add <name>` | options d'élément d'imputation, `-h, --hours <n>`, `--json` | Crée un favori. |
| `std favorite remove <id>` | | Supprime un favori. |

Les commandes d'écriture affichent une ligne par jour, avec le résultat et le nouveau compteur. Code de sortie 4 quand SAP a refusé au moins un jour.

## Multiproject Timesheet : `mp`

Les mois s'écrivent `YYYY-MM`.

| Commande | Options | Description |
| --- | --- | --- |
| `mp months` | `--json` | Les mois, avec leur statut et le total des heures. |
| `mp month <yyyy-mm>` | `--json` | La grille projets × jours d'un mois. |
| `mp favorites` | `--json` | Les favoris tels que les voit l'application Multiproject Timesheet. |
| `mp stats <yyyy-mm>` | plage, `--json` | Les projets présents sur un jour, une plage ou un mois, avec heures, jours et proportion. |
| `mp allocate <yyyy-mm>` | options d'élément d'imputation, `-d, --day <date=hours...>`, `-r, --range <from..to>`, `-h, --hours <n>`, `-t, --text <text>`, `--json` | Fixe les heures par jour pour un projet (la colonne est créée si elle n'existe pas ; `=0` vide un jour). `--range` impute chaque jour ouvré à hauteur de `--hours`. |
| `mp plan <yyyy-mm>` | `-r, --range <from..to>` (obligatoire), `-s, --slot <spec...>` (obligatoire), `-t, --text <text>`, `--dry-run`, `--json` | Plusieurs projets par jour sur une plage, en un seul enregistrement. Ligne de répartition : `key=value[,key=value]:hours`, avec les clés `attendance` / `att`, `order`, `salesOrder[/item]`. |
| `mp balance <yyyy-mm>` | `-r, --range <from..to>` (obligatoire), `-s, --slot <spec...>` (obligatoire, `…:share%`), `-m, --mode <whole-days\|every-day>` (whole-days), `--dry-run`, `--json` | Réécrit les jours ouvrés de la plage pour que les projets reçoivent les parts indiquées des heures théoriques ; les heures des autres projets sur ces jours sont effacées. |
| `mp clear <yyyy-mm>` | options d'élément d'imputation, `--dates <d1,d2>`, `--json` | Retire les heures d'un projet sur les jours indiqués (tout le mois s'ils sont omis). |

Chaque écriture `mp` prend le verrou de l'application le temps de l'enregistrement, puis le libère.

## Exploration

```bash
xflow-timesheet http get '/sap/opu/odata/sap/ZHCM_TIMESHEET_MAN_SRV/$metadata'
pnpm exec tsx scripts/record-traffic.ts '#StandardTimesheet-manage' out.json   # enregistre le trafic OData d'une application (depuis un clone du dépôt)
```
