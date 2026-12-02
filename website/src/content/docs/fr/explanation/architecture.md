---
title: Architecture
description: Comment le code est organisé, comment la CLI et le serveur MCP partagent un même moteur, comment le bundle est construit et comment l'ensemble est testé.
---

## Un moteur, deux interfaces

```
src/auth/sso-login.ts         machine à états Playwright pour l'échange avec le fournisseur d'identité
src/auth/session-manager.ts   cached → silent → credentials → interactive ; single-flight, verrou du profil
src/auth/browser.ts           profil Chromium persistant, installation du navigateur au premier lancement
src/auth/login-flow.ts        enveloppe pas à pas (start / submitOtp / wait) pour les outils MCP de connexion
src/auth/session-store.ts     session.json (0600) et construction de l'en-tête Cookie
src/sap/client.ts             client HTTP authentifié par cookies : jeton CSRF, erreurs OData, détection d'expiration
src/sap/odata.ts              fonctions utilitaires OData v2 ($filter, dates, $batch)
src/timesheet/standard.ts     client métier de Standard Timesheet
src/timesheet/multiproject.ts client métier de Multiproject Timesheet (+ lock.ts)
src/cli/main.ts               CLI Commander ; runCli() est testable dans le même processus
src/cli/timesheet-commands.ts commandes std et mp
src/mcp/server.ts             outils MCP (createMcpServer()) ; run.ts est le point d'entrée stdio
src/config.ts                 résolution des variables d'environnement et des options
```

La CLI et le serveur MCP sont de simples façades : tous deux résolvent la configuration, obtiennent une session auprès du `SessionManager`, construisent un `SapClient` et appellent les mêmes classes métier. Une commande de la CLI et l'outil MCP correspondant renvoient donc la même structure (l'option `--json` de la CLI permet de la voir). La seule différence voulue porte sur qui a le droit d'ouvrir une fenêtre de connexion : la commande `sso` de la CLI et l'outil MCP `sso_login`, et rien d'autre.

## Frontières du code

Les dossiers de `src/` sont des couches. Un module peut importer depuis sa propre couche et depuis les couches inférieures, jamais depuis une couche supérieure, et la CLI et le serveur MCP ne s'importent jamais l'un l'autre.

| Couche | Dossier | Responsabilité | Peut importer |
|---|---|---|---|
| Points d'entrée | `src/cli`, `src/mcp` | Analyse des arguments, schémas des outils, mise en forme de la sortie, codes de sortie | Tout ce qui est en dessous, mais pas l'un l'autre. `src/mcp` n'importe pas `src/install`. |
| Configuration des clients | `src/install` | Enregistrement du serveur MCP dans le fichier de configuration d'un client MCP | Rien dans `src` |
| Métier | `src/timesheet` | Les applications Standard Timesheet et Multiproject Timesheet : recherches, plans d'imputation, validation | `src/sap` |
| Connexion | `src/auth` | L'échange SSO, le profil de navigateur, le fichier de session | `src/sap` |
| Accès SAP | `src/sap` | HTTP authentifié par cookies, CSRF, fonctions utilitaires OData, détection de l'expiration de session | Uniquement le type `Session` de `src/auth/session-store.ts` |
| Modules feuilles | `src/config.ts`, `src/version.ts` | Résolution de la configuration et numéro de version | Rien dans `src` |

`pnpm lint` fait respecter ces règles. Elles sont écrites sous forme de motifs `noRestrictedImports` dans les `overrides` de `biome.json`, et `noImportCycles` rejette les cycles d'import. Si une modification semble exiger un import interdit, descendez le code partagé d'une couche.

## Le client SAP

`SapClient` envoie les cookies enregistrés, ajoute `sap-language` et `sap-client` lorsqu'ils sont configurés, récupère un jeton CSRF avant toute modification et réessaie une fois lorsque SAP répond `403` avec `x-csrf-token: Required`. Il conclut qu'une session a expiré d'après le **résultat** de l'appel, et non d'après la date d'expiration des cookies : une redirection vers le fournisseur d'identité, une réponse `401` ou un corps HTML qui ressemble à une page de connexion lèvent tous une `SessionExpiredError`, que le gestionnaire de session transforme en renouvellement silencieux. Les lectures sont alors réessayées une fois ; les écritures ne le sont pas, pour ne pas appliquer deux fois un batch à moitié traité.

## Le serveur MCP

`createMcpServer()` enregistre les outils avec des schémas d'entrée zod (les mêmes définitions que celles décrites dans la page [Outils MCP](/sap-fiori-timesheet-mcp/fr/reference/mcp-tools/)) ainsi qu'un court texte d'instructions qui indique aux assistants le workflow prévu. La sortie standard sert de canal JSON-RPC : tout le reste, y compris la barre de progression du téléchargement du navigateur par Playwright, est donc redirigé vers la sortie d'erreur. Un test pilote le point d'entrée du bundle directement sur stdio et vérifie que la sortie standard ne contient que du JSON-RPC bien formé.

## Le bundle MCPB

`scripts/build-mcpb.mjs` produit l'extension Claude Desktop :

1. esbuild regroupe `src/mcp/run.ts` en un seul fichier ESM, `server/index.js`, dans lequel tout est intégré sauf Playwright.
2. Un `package.json` qui fixe la version exacte de Playwright est écrit à côté, puis `npm install --omit=dev` y est exécuté : le bundle embarque ainsi un vrai `node_modules` à plat pour Playwright (qui lance sa propre CLI et ne peut donc pas être intégré au fichier unique). `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` évite d'inclure dans l'archive le navigateur de 150 Mo.
3. `manifest.json`, `icon.png`, `LICENSE` et `.mcpbignore` sont copiés.
4. `mcpb validate`, puis `mcpb pack`.

Le manifeste déclare le formulaire de paramètres (URL du launchpad, adresse e-mail et mot de passe facultatifs, mandant SAP, langue) et associe chaque champ à une variable d'environnement. Claude Desktop transmet tous les champs, si bien qu'un champ vide arrive sous forme de chaîne vide ; le code de configuration traite de la même façon une valeur vide et une valeur absente. `manifest.json`, `package.json` et `src/version.ts` doivent porter la même version, et la liste des outils du manifeste doit correspondre exactement à ceux qu'enregistre le serveur ; un test vérifie ces deux points.

Le bundle ne dépend pas de la plateforme (du JavaScript pur, plus le paquet Playwright, lui aussi en JavaScript pur) : la CI ne le construit donc qu'une fois, sous Linux.

## CI et publication des versions

`.github/workflows/ci.yml` exécute le lint et la vérification des types, les tests unitaires (les tests de connexion pilotent un vrai Chromium headless) et les suites de bout en bout sous Linux et Windows, puis construit le bundle ; macOS s'exécute après le merge, ainsi que sur les pull requests qui touchent des fichiers sensibles à la plateforme. `.github/workflows/release.yml` s'appuie sur release-please : le merge de sa PR de release crée le tag de la version, publie la release GitHub avec le `.mcpb` joint et publie le paquet sur npm avec provenance. Voir [Tests](/sap-fiori-timesheet-mcp/fr/reference/testing/) et [Publication des versions](/sap-fiori-timesheet-mcp/fr/reference/releases/).

## Tests

Le développement est piloté par les tests : chaque fonctionnalité commence par un test qui échoue. Deux fixtures rendent cela possible sans aucun véritable identifiant :

- `test/fixtures/fake-idp.ts` : un petit serveur HTTP qui reproduit les pages Entra ID et leurs identifiants d'éléments (`loginfmt`, `passwd`, `otc`, `idSIButton9`, `idRichContext_DisplaySign`, …), ainsi qu'un faux launchpad qui pose les cookies une fois l'échange terminé.
- `test/fixtures/fake-xflow.ts` : une imitation en mémoire des trois services SAP, avec des structures de données réalistes, utilisée par les tests du métier, de la CLI et du serveur MCP.

```bash
pnpm test        # tous les tests
pnpm test:unit   # sans les tests de bout en bout qui nécessitent un vrai système
pnpm typecheck
```

`test/e2e/real-xflow.test.ts` s'exécute contre le vrai portail lorsqu'une session est disponible et est exclu de la CI.
