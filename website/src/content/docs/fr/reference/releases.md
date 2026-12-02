---
title: Versions et publication
description: Comment les versions sont numérotées, l'effet de chaque type de commit sur la version, et comment une version arrive sur GitHub, dans le bundle .mcpb et sur npm.
---

Chaque version publie trois éléments à partir d'une seule exécution de workflow : une release GitHub taguée `v<version>`, le bundle Claude Desktop `sap-fiori-timesheet-mcp-<version>.mcpb` qui y est joint, et le paquet `sap-fiori-timesheet-mcp` sur npm. Ils portent toujours la même version. Les notes de chaque version se trouvent dans [`CHANGELOG.md`](https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/blob/main/CHANGELOG.md). La version de cette page destinée aux contributeurs est [`CONTRIBUTING.md`](https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/blob/main/CONTRIBUTING.md).

## Où récupérer une version

| Livrable | Où | Utilisé par |
| --- | --- | --- |
| Bundle `.mcpb` | Fichiers joints (Assets) de la [release GitHub](https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/releases) | [Claude Desktop](/sap-fiori-timesheet-mcp/fr/install/claude-desktop/) |
| Paquet npm | [`sap-fiori-timesheet-mcp`](https://www.npmjs.com/package/sap-fiori-timesheet-mcp), dist-tag `latest` | [La CLI](/sap-fiori-timesheet-mcp/fr/install/cli/) et [les autres clients MCP](/sap-fiori-timesheet-mcp/fr/install/other-mcp-clients/) |
| Préversion | Release GitHub marquée *Pre-release* ; dist-tag npm `next` (`npm install sap-fiori-timesheet-mcp@next`) | Testeurs |

Les paquets npm sont publiés avec [provenance](https://docs.npmjs.com/generating-provenance-statements) : la page npm relie chaque version à l'exécution de workflow et au commit qui l'ont construite.

## Numéros de version

Les versions suivent le [versionnage sémantique](https://semver.org/). La version est stockée dans quatre fichiers, que release-please incrémente ensemble et que la CI compare entre eux (`scripts/check-versions.mjs`, puis `test/mcpb-manifest.test.ts`) :

| Fichier | Champ |
| --- | --- |
| `package.json` | `"version"` |
| `manifest.json` (le manifeste MCPB) | `"version"` |
| `src/version.ts` | `VERSION`, sur la ligne annotée `x-release-please-version` |
| `.release-please-manifest.json` | `"."` |

## L'effet de chaque type de commit

Les commits sur `main` suivent les [Conventional Commits](https://www.conventionalcommits.org/). La version suivante correspond au plus grand incrément parmi les commits intervenus depuis la dernière version.

| Commit | Incrément tant que `0.x` | Incrément à partir de `1.0.0` | Section du changelog |
| --- | --- | --- | --- |
| `feat:` | mineur | mineur | Features |
| `fix:` | correctif (patch) | correctif (patch) | Bug Fixes |
| `perf:` | correctif (patch) | correctif (patch) | Performance Improvements |
| `revert:` | correctif (patch) | correctif (patch) | Reverts |
| `!` après le type, ou un pied de commit `BREAKING CHANGE:` | mineur | majeur | ⚠ BREAKING CHANGES |
| `docs:`, `refactor:`, `test:`, `build:`, `ci:`, `chore:`, `style:` | aucun à eux seuls | aucun à eux seuls | masquée |
| Un pied de commit `Release-As: <version>` | exactement `<version>` | exactement `<version>` | aucune en propre |

## Chaîne de publication

`.github/workflows/release.yml` s'exécute à chaque push sur `main` :

1. **release-please** compare `main` avec la dernière version. Si des commits publiables ont été intégrés, il ouvre ou met à jour une PR de release (`chore(main): release <version>`) qui incrémente les quatre fichiers de version et ajoute la nouvelle section en tête de `CHANGELOG.md`.
2. **Le merge de la PR de release** amène release-please à taguer le commit de merge `v<version>` et à créer la release GitHub, avec la section du changelog comme notes.
3. **publish** ne s'exécute que lorsque l'étape 2 a créé une release. Il récupère le tag, construit `dist/` et le `.mcpb`, joint le bundle à la release, marque la release comme préversion si la version porte un suffixe tel que `-rc.1`, et exécute `npm publish --provenance --access public`, avec le dist-tag `next` pour les préversions. Il s'authentifie auprès de npm par [publication de confiance](https://docs.npmjs.com/trusted-publishers) (OIDC) : aucun jeton npm n'est donc stocké dans le dépôt.

Chaque étape de publication saute le travail déjà fait : un bundle déjà joint n'est pas renvoyé et une version déjà présente sur npm n'est pas republiée. Relancer une exécution de publication n'a donc aucun effet sur les parties qui ont réussi.

`.github/workflows/ci.yml` (lint, vérification des types, tests unitaires et de bout en bout, et construction de test du bundle) s'exécute sur les pull requests et les push qui modifient du code. Il ne publie rien, et `publish` ne l'attend pas : sur le commit de merge, les deux s'exécutent en parallèle.

## Préversions et versions forcées

Un pied de commit `Release-As:` dans le corps d'un commit sur `main` fixe explicitement la version suivante, quels que soient les types de commit :

```bash
git commit --allow-empty -m "chore: release 0.6.0-rc.1" -m "Release-As: 0.6.0-rc.1"
```

Une version qui porte un suffixe de préversion est publiée comme préversion, comme décrit plus haut. Tant que la version courante est une préversion, fixez également chacune des versions suivantes avec `Release-As:` (la candidate suivante, puis la version finale). Sans pied de commit, release-please conserve le suffixe et proposerait par exemple `0.6.1-rc.1` après `0.6.0-rc.1`.

## Configuration initiale du dépôt

Ces paramètres se trouvent en dehors du dépôt ; [`CONTRIBUTING.md`](https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/blob/main/CONTRIBUTING.md#one-time-setup-for-maintainers) en donne la version pas à pas.

| Paramètre | Où | Valeur |
| --- | --- | --- |
| Autoriser Actions à ouvrir la PR de release | GitHub → Settings → Actions → General | **Allow GitHub Actions to create and approve pull requests** |
| Éditeur de confiance npm | npmjs.com → package → Settings → Trusted publishing → GitHub Actions | `arno-vel-bept` / `sap-fiori-timesheet-mcp` / `release.yml`, aucun environnement, action autorisée **npm publish** |
| Verrouillage des jetons (après la première publication de confiance) | npmjs.com → package → Settings → Publishing access | **Require two-factor authentication and disallow tokens** |
| CI sur la PR de release (nécessaire pour la merger, car `main` exige les vérifications de tests) | GitHub → Settings → Secrets → Actions | `RELEASE_PLEASE_TOKEN` : un jeton d'accès fine-grained avec les droits d'écriture Contents et Pull requests. Sans lui, fermez puis rouvrez la PR de release pour lancer la CI. |
