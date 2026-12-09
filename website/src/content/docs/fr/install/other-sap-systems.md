---
title: Utiliser l'outil avec un autre système SAP
description: Faites pointer l'outil vers votre propre launchpad SAP Fiori au lieu du portail xflow, et découvrez les conditions à remplir pour que cela fonctionne.
---

Par défaut, l'outil cible le portail « xflow » pour lequel il a été conçu, mais tout ce qui est propre à ce système est paramétrable. Pour l'utiliser avec un autre déploiement SAP Fiori :

## 1. Définir l'URL du launchpad

L'hôte SAP est déduit de l'URL du launchpad. Indiquez l'URL complète de votre launchpad Fiori, y compris le fragment `#Shell-home` si votre système en utilise un.

| Où vous l'utilisez | Comment la définir |
| --- | --- |
| Claude Desktop (`.mcpb`) | Le champ **Fiori launchpad URL** des paramètres de l'extension. |
| Tout autre client MCP | Un bloc `env` dans l'entrée du serveur : `"env": { "XFLOW_LAUNCHPAD_URL": "https://fiori.example.com/sap/bc/ui2/flp#Shell-home" }` |
| CLI | Une variable d'environnement (`export XFLOW_LAUNCHPAD_URL="…"` dans zsh ou bash, `$env:XFLOW_LAUNCHPAD_URL = "…"` dans PowerShell ; voir [comment la rendre permanente](/sap-fiori-timesheet-mcp/fr/reference/configuration/#définir-une-variable-pour-la-cli)), ou l'option `--launchpad-url` sur n'importe quelle commande. L'outil ne lit pas de fichier `.env`. |

## 2. Fixer si besoin le mandant SAP et la langue

Si votre système exige un mandant précis (`sap-client`) ou une langue de connexion particulière, définissez de la même façon `XFLOW_SAP_CLIENT` (par exemple `006`) et `XFLOW_LANGUAGE` (`EN` par défaut). Les deux sont ajoutés comme paramètres de requête à chaque appel.

## 3. Se connecter et vérifier

```bash
xflow-timesheet sso
xflow-timesheet whoami
xflow-timesheet std info
```

`whoami` affiche l'hôte contacté ; `std info` indique le matricule et le profil de saisie que SAP vous a attribués.

## Conditions requises

L'outil est générique au niveau des *applications*, pas de tous les systèmes SAP. Il suppose :

- que le launchpad Fiori héberge l'application **Standard Timesheet** (`#StandardTimesheet-manage`, service OData `ZHCM_TIMESHEET_MAN_SRV`) et, pour les commandes `mp`, l'application **Multiproject Timesheet** (`#MultiprojectTimesheet-manage`, service `ZHCM_TIMESHEET_MAN_V2_SRV_01` plus le service de verrouillage `ZB_LOCK_SRV`). Ce sont des services spécifiques (`Z`) : un système qui ne les possède pas ne fonctionnera pas. Voir [Services OData SAP](/sap-fiori-timesheet-mcp/fr/reference/sap-odata/) ;
- une connexion via une page de navigateur que l'outil sait reconnaître. Le flux interactif `sso` fonctionne avec **n'importe quel** fournisseur d'identité, puisque c'est vous qui tapez vos identifiants. Le renouvellement silencieux et la commande `login` basée sur les identifiants reconnaissent Microsoft Entra ID et les formulaires de type ADFS. Ce que cela implique pour les autres fournisseurs d'identité est abordé dans [Ce qui est pris en charge aujourd'hui](/sap-fiori-timesheet-mcp/fr/explanation/supported-today/).

Les codes de type de présence et d'ordre sont les vôtres, pas ceux des exemples de ces pages. Retrouvez-les avec `std attendance-types`, `std chargeable-orders` et `std non-chargeable-orders` (voir [Jobcodes et codes](/sap-fiori-timesheet-mcp/fr/reference/jobcodes/)).
