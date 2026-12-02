---
title: Sécurité
description: Ce qui quitte votre machine, ce qui y reste, ce que pourrait faire quelqu'un qui y a accès, et comment limiter le risque.
---

## Ce qui quitte votre machine

Deux destinations, et seulement deux : votre hôte SAP et, pendant une connexion, votre fournisseur d'identité. Ce sont les mêmes hôtes que ceux que contacte votre navigateur quand vous ouvrez le portail. Il n'y a ni télémétrie, ni relais, ni service tiers. Lorsque vous utilisez le serveur MCP avec un assistant IA hébergé, les *résultats* des appels d'outils (vos entrées, vos heures, les noms des ordres) sont transmis à cet assistant comme n'importe quel autre message de la conversation ; l'outil lui-même n'envoie rien au fournisseur de l'assistant.

## Ce qui reste sur votre machine

| Quoi | Où | Sensibilité |
| --- | --- | --- |
| Cookies de session SAP | `~/.config/xflow-timesheet/session.json`, mode 0600 | Quiconque lit ce fichier peut agir en votre nom dans SAP jusqu'à l'expiration de la session (quelques heures). |
| Session du fournisseur d'identité, dans un profil de navigateur | `~/.config/xflow-timesheet/profile/`, mode 0700 | Quiconque copie ce dossier dispose d'un navigateur connecté en votre nom auprès du fournisseur d'identité, aussi longtemps que dure cette session (de quelques jours à quelques semaines). C'est la même exposition que celle de votre propre profil de navigateur. |
| Votre mot de passe | nulle part, avec le parcours `sso` par défaut | |

Recommandations qui en découlent :

- Conservez le profil sur un disque local dont le chiffrement intégral est activé. Jamais dans un dossier synchronisé (iCloud Drive, OneDrive, Dropbox), et jamais dans un dépôt.
- Sur une machine partagée ou empruntée, exécutez `xflow-timesheet logout --forget-identity` (ou demandez à l'assistant de vous déconnecter et d'oublier l'identité) quand vous avez terminé. Cette commande supprime les deux fichiers.
- Déplacez ces deux emplacements avec `XFLOW_SESSION_FILE` et `XFLOW_PROFILE_DIR` si votre organisation a une politique pour ce type de données.

L'outil n'écrit jamais dans ses journaux les cookies, les jetons ni les URL de redirection complètes (les paramètres SAML et les identifiants de session circulent dans les URL) ; les messages d'erreur ne mentionnent que les hôtes et les codes de statut.

## Mode identifiants

La commande `login` et l'outil `login_start` acceptent une adresse e-mail et un mot de passe et remplissent eux-mêmes le formulaire du fournisseur d'identité. Il s'agit d'une voie de compatibilité, conservée pour les utilisations sans intervention humaine. Ce qu'il en coûte :

- Le mot de passe transite par la mémoire du processus de l'outil et, lorsqu'il est fourni dans un bloc `env` MCP, se trouve **en clair dans le fichier de configuration JSON du client**. Les paramètres d'extension de Claude Desktop font exception : le champ du mot de passe y est marqué comme sensible, et Claude Desktop le conserve dans le trousseau du système d'exploitation, ne le transmettant au serveur que sous forme de variable d'environnement au démarrage.
- Le second facteur vient toujours de vous, en direct, à chaque fois ; rien le concernant n'est enregistré.
- L'outil n'écrit jamais le mot de passe sur le disque, et le profil de navigateur ne le contient pas non plus (le fournisseur d'identité ne pose que des cookies de session).

Si vous pouvez utiliser `sso`, utilisez `sso`. Le document de conception du dépôt (`specs/mcp-sso-design.md`) l'indique clairement : la voie par identifiants est appelée à être dépréciée.

## L'utiliser via un assistant IA

Le serveur MCP fait ce que demande l'assistant, et l'assistant fait ce que vous lui demandez, dans cet ordre. Deux habitudes permettent de rester en sécurité :

- **Demandez une simulation avant toute écriture**, et lisez-la. Les outils d'écriture qui remanient plusieurs jours en proposent une (`std_set`, `std_fill_open`, `std_staffing_apply`, `mp_allocate_many`, `mp_balance`) ; `std_fill` ne fait qu'ajouter et n'en a pas, alors consultez d'abord `std_days`. L'assistant fera volontiers la simulation d'abord si vous le lui demandez une fois par conversation.
- **Considérez ce que lit l'assistant comme de simples données.** Tout ce que renvoie l'outil provient de votre propre système SAP et est donc fiable en pratique ; mais un assistant qui lit aussi des e-mails ou des pages web dans la même conversation pourrait être influencé par ce contenu. Consacrez la conversation à la feuille de temps, et validez vous-même les écritures.

L'outil n'agit que sur des appels d'outils. Il n'exécute jamais quoi que ce soit qui figurerait dans le contenu d'une page, la description d'un ordre ou des notes.

## Le logiciel lui-même

- Le bundle `.mcpb` n'est pas signé ; Claude Desktop affiche une mention « non vérifié ». Le bundle est construit par la CI du projet à partir des sources taguées, et vous pouvez le construire vous-même avec `pnpm build:mcpb` pour comparer.
- La forme `npx -y sap-fiori-timesheet-mcp@latest` récupère la dernière version publiée à chaque démarrage du client. Fixez une version (`sap-fiori-timesheet-mcp@0.5.1`) si votre organisation préfère des mises à jour relues. Une installation locale à partir d'un clone du dépôt vous donne le même contrôle.
- Le navigateur headless est le Chromium empaqueté par Playwright, téléchargé depuis le CDN de Playwright lors de la première connexion. Définissez `XFLOW_BROWSER_CHANNEL=chrome` pour utiliser à la place le Google Chrome déjà installé et éviter ce téléchargement.
- Les dépendances sont volontairement peu nombreuses : le SDK MCP, Commander, Playwright, tough-cookie et zod.

## Signaler un problème

Ouvrez une issue sur le dépôt GitHub du projet. Pour tout ce qui ressemble à une faille de sécurité, contactez directement le mainteneur plutôt que de le signaler publiquement.
