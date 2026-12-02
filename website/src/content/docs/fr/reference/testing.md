---
title: Tests
description: Les suites de tests, ce que chacune couvre, et comment les lancer en local et en CI.
---

Le dépôt contient trois sortes de tests. Chacune a sa propre commande, et seules les deux premières tournent en CI.

| Commande | Ce qu'elle lance | Prérequis | En CI |
| --- | --- | --- | --- |
| `pnpm test` (ou `pnpm test:unit`) | Les tests unitaires et d'intégration de `test/*.test.ts`. Ils importent directement les sources et s'exécutent contre les fakes intégrés au processus. | Le Chromium de Playwright pour les tests de connexion | `ci.yml`, sous Linux et Windows (macOS : voir plus bas) |
| `pnpm test:e2e` | Les suites de bout en bout en boîte noire de `test/e2e/` (configuration : `vitest.e2e.config.ts`). Elles s'exécutent contre les artefacts livrés. | npm ; Chromium pour la suite SSO ; un `.mcpb` construit pour la suite du bundle | `ci.yml` |
| `pnpm test:e2e:real` | `test/e2e/real-xflow.test.ts` contre le système SAP réel (configuration : `vitest.e2e-real.config.ts`) | Une session enregistrée à la suite d'une connexion faite par une personne | Jamais |

Un simple `pnpm test` ne lance aucune des suites de bout en bout.

## Les suites de bout en bout compatibles avec la CI

Les tests de bout en bout n'importent jamais rien depuis `src/`. Chaque test démarre un serveur comme le ferait un hôte (une commande, des arguments et un environnement) et dialogue avec lui en MCP sur stdio. Derrière le serveur se trouvent les fakes HTTP de `test/fixtures/` : `fake-xflow.ts` imite les services OData SAP des deux applications, Standard Timesheet et Multiproject Timesheet, et `fake-idp.ts` imite un fournisseur d'identité de type Entra. Chaque serveur tourne avec un `HOME` jetable, et la session enregistrée est écrite à l'emplacement par défaut sous ce dossier. Les tests ne touchent jamais à votre vrai `~/.config/xflow-timesheet/`. Toutes les données de test sont fictives : Acme, Globex et NovaLabs, et le matricule 08765432.

Une préparation globale (`test/e2e/helpers/global-setup.ts`) prépare les artefacts une fois par exécution :

- **repo build** : `pnpm build`, lancé via `bin/xflow-timesheet-mcp.js`.
- **npm-installed** : `npm pack`, puis `npm install -g --prefix <tmp>`, puis le `xflow-timesheet-mcp` installé.
- **mcpb** : `build/*.mcpb`, décompressé avec `mcpb unpack`. Il est lancé à partir de `manifest.json`, comme le fait Claude Desktop : la commande et les arguments de `server.mcp_config`, avec `${__dirname}` substitué, et l'environnement construit à partir de `user_config`.

| Fichier | Couvre |
| --- | --- |
| `install.test.ts` | Le tarball empaqueté installe les trois binaires. Ensuite, `doctor`, `install-mcp --client claude-desktop` et `whoami` s'exécutent, et le serveur MCP installé mène à bien un parcours de lecture (`session_status`, `std_days`) et un parcours d'écriture (une simulation, puis `std_fill`, puis `std_entries`). |
| `mcpb.test.ts` | La structure du bundle, avec Playwright en dépendance externe et aucun navigateur à l'intérieur. La liste des outils correspond exactement au tableau `tools` du manifeste. Les mêmes parcours de lecture et d'écriture s'exécutent avec les champs facultatifs vides transmis à la fois sous la forme `""` et sous la forme littérale `${user_config.X}`, et aucune valeur vide ne doit se retrouver dans une requête. Un mandant SAP configuré est fixé sur chaque requête. |
| `user-flows.test.ts` | Les scénarios de `specs/user-flows-timesheets.md`, exécutés contre chaque serveur préparé : voir les jours manquants, remplir la période ouverte, vérifier ; imputer une commande client facturable par son code, son unique poste étant renseigné automatiquement ; répartir des journées entre deux projets dans la grille de Multiproject Timesheet et relire les proportions ; appliquer le plan de staffing. |
| `sso-renewal.test.ts` | Une connexion par identifiants avec un code à usage unique, qui laisse un profil de navigateur derrière elle. Ensuite, la session SAP expire, le serveur redémarre, et l'appel suivant renouvelle la session silencieusement, sans qu'aucun formulaire soit soumis. Si le fournisseur d'identité a lui aussi oublié le navigateur, les outils demandent plutôt `sso_login`. Utilise un vrai Chromium headless. |

Un test qui documente un bug connu du produit est marqué `it.fails` ou `it.todo`, avec un commentaire qui explique le bug. Une fois le bug corrigé, un test `it.fails` se met à échouer, pour rappeler de le transformer en test normal.

### Les lancer en local

```bash
pnpm install
pnpm exec playwright install chromium
pnpm test:e2e
```

S'il n'y a pas de `build/*.mcpb`, la préparation globale en construit un avec `pnpm build:mcpb`. En CI, où `CI` est définie, l'absence de bundle fait au contraire échouer l'exécution. Chaque suite a son interrupteur. Avec `pnpm test:e2e`, tous sont activés ; mettez-en un à `0` pour écarter la suite correspondante :

| Variable | Suite |
| --- | --- |
| `XFLOW_INSTALL_E2E` | npm pack + installation (`install.test.ts`, et la cible npm-installed des parcours utilisateur) |
| `XFLOW_MCPB_E2E` | Le `.mcpb` (`mcpb.test.ts`, et la cible mcpb des parcours utilisateur et du renouvellement SSO) |
| `XFLOW_BROWSER_E2E` | Renouvellement SSO silencieux (nécessite Chromium) |

Par exemple, pour itérer sur les parcours utilisateur avec le build du dépôt seulement :

```bash
XFLOW_INSTALL_E2E=0 XFLOW_MCPB_E2E=0 pnpm test:e2e test/e2e/user-flows.test.ts
```

### En CI

`.github/workflows/ci.yml` regroupe toutes les vérifications du code dans un seul workflow : lint et vérification des types, tests unitaires et suites de bout en bout. Sous Linux, le job de bout en bout lance `pnpm build`, puis `pnpm build:mcpb`, puis `pnpm test:e2e` avec toutes les suites activées, et publie le `.mcpb` comme artefact de build. Sous Windows, il lance l'installation du paquet npm et les parcours utilisateur, sans le bundle ni navigateur.

Ce qui s'exécute dépend de ce qui a changé :

- Une pull request qui ne touche que la documentation (`website/`, `docs/`, fichiers Markdown) saute tous les jobs.
- Linux et Windows s'exécutent sur toutes les autres pull requests.
- macOS (tests unitaires et suites de bout en bout sur le paquet npm, dans un seul job) s'exécute sur les push vers `main`, chaque lundi, lors des lancements manuels et sur les pull requests qui touchent des fichiers sensibles à la plateforme : `src/install/`, `scripts/`, `bin/`, `test/e2e/helpers/`, `package.json` ou `pnpm-lock.yaml`. Pour le lancer sur n'importe quelle branche : `gh workflow run ci.yml --ref <branch>`.

La protection de branche n'exige qu'une seule vérification, `ci-ok`. Elle réussit quand chaque job a réussi ou a été sauté, et échoue si un job a échoué ou a été annulé.

## La suite real-xflow

`test/e2e/real-xflow.test.ts` interroge le système SAP réel avec la session enregistrée lors d'une connexion. Elle nécessite qu'une personne se connecte par SSO avec double authentification : elle est donc facultative et ne tourne jamais en CI.

1. Connectez-vous une fois : `xflow-timesheet sso`, ou `pnpm cli login` depuis un clone du dépôt. Voir [Connexion et déconnexion](/sap-fiori-timesheet-mcp/fr/how-to/sign-in/).
2. Lancez les vérifications en lecture seule :

   ```bash
   pnpm test:e2e:real
   ```

   Ces vérifications lisent l'utilisateur, le profil, le calendrier, les entrées, les jours ouverts, les aides à la saisie et les mois de Multiproject Timesheet. Elles ne modifient rien.

3. Pour tester aussi les écritures, activez-les explicitement :

   ```bash
   XFLOW_E2E_WRITE=1 pnpm test:e2e:real
   ```

   Les tests d'écriture ne touchent qu'au mois ouvert en cours. Ils imputent une heure d'administration (`0077`) sur un jour ouvré auquel il manque encore des heures. Ils ne libèrent jamais d'entrées standard vers votre manager, et suppriment tout ce qu'ils créent.

La suite utilise votre vraie configuration (voir [Configuration](/sap-fiori-timesheet-mcp/fr/reference/configuration/)) : elle s'exécute donc contre ce que désignent `XFLOW_LAUNCHPAD_URL` et `XFLOW_SESSION_FILE`.
