---
title: Ce qui est pris en charge aujourd'hui
description: L'environnement pour lequel l'outil a été conçu, ce qui est générique, ce qui est propre à BearingPoint et ce qu'il faudrait modifier pour un autre fournisseur d'identité.
---

L'outil a été conçu pour le portail « xflow » de BearingPoint et vérifié sur celui-ci. Cette page distingue ce qui est commun aux applications SAP Fiori de saisie des temps de ce qui est propre à ce déploiement, afin que quiconque souhaite l'adapter à un autre système sache à quoi s'attendre.

## L'environnement pour lequel il a été conçu

| Aspect | Chez BearingPoint |
| --- | --- |
| Système SAP | `https://xflow.bearingpoint.com`, mandant `006`, launchpad Fiori `…/fiori/shells/abap/FioriLaunchpad.html#Shell-home` |
| Applications | Standard Timesheet (`ZHCM_TIMESHEET_MAN_SRV`) et Multiproject Timesheet (`ZHCM_TIMESHEET_MAN_V2_SRV_01` + `ZB_LOCK_SRV`) |
| Profil de saisie | `MA-FACHL` (France, société 0810) : les entrées sont approuvées dès l'enregistrement, l'option `--no-release` ne change donc rien de visible |
| Fournisseur d'identité | Microsoft Entra ID avec double authentification (code de l'application d'authentification, code par SMS ou correspondance de nombres) ; « Rester connecté ? » (*Stay signed in?*) proposé |
| Codes | `0077` administration, `0010` congés, `0800` heures facturables, `0081` heures sur ordre non facturable, `F035` RTT |
| Plateformes clientes | macOS et Windows pour le bundle Claude Desktop ; macOS, Windows et Linux pour la CLI et le paquet npm (la CI exécute la suite de tests sur les trois) |

## Ce qui est générique

- **Le côté SAP.** Tout est piloté par l'URL du launchpad (`XFLOW_LAUNCHPAD_URL`), le mandant SAP et la langue. Tout système qui fait tourner les deux mêmes applications spécifiques, avec les mêmes services OData et les mêmes entity sets, fonctionne. Les codes de champ (`AWART`, `RAUFNR`, `RKDAUF`, `RKDPOS`) sont ceux de CATS standard ; les *valeurs* de ces codes sont lues dans le système, jamais codées en dur. Les exemples de cette documentation utilisent les valeurs de BearingPoint, et les instructions intégrées au serveur MCP les mentionnent comme indications pour l'assistant, ce qui est sans conséquence ailleurs.
- **La connexion interactive.** `sso` / `sso_login` ouvre une fenêtre sur l'URL du launchpad et attend que la page arrive sur l'hôte SAP sans qu'aucun formulaire de connexion ne soit affiché. C'est vous qui vous connectez. Cela fonctionne avec **n'importe quel** fournisseur d'identité, n'importe quel second facteur et n'importe quelle langue.
- **Le renouvellement silencieux.** L'aller-retour en mode headless ne connaît pas davantage le fournisseur d'identité : il se rend sur le launchpad et attend SAP. Il abandonne plus tôt lorsqu'il voit un formulaire de connexion qu'il reconnaît (éléments Entra ID ou ADFS) ; avec un fournisseur inconnu qui affiche un formulaire, il attend simplement les vingt secondes complètes avant de passer à l'étape interactive. C'est plus lent dans ce seul cas, mais correct.
- **La gestion de session** (vérification, export, détection de l'expiration d'après le résultat des appels plutôt que d'après l'expiration des cookies, échange du jeton CSRF, nouvelle tentative des lectures) est générique à SAP.

## Ce qui est propre à Entra ID

La **connexion par identifiants** (`login`, `login_start`) est une machine à états écrite pour les pages de connexion Microsoft. Elle reconnaît, par identifiant d'élément :

- les champs adresse e-mail et mot de passe, ainsi que le bouton principal (`loginfmt`, `passwd`, `idSIButton9`) ;
- la saisie de code (`otc`) avec son texte d'erreur, et la correspondance de nombres (`idRichContext_DisplaySign`) ;
- le sélecteur de méthode « Verify your identity » et ses vignettes (le code en priorité, sinon la notification push d'Authenticator) ;
- les tenants qui privilégient la connexion sans mot de passe (« Use your password instead »), la vignette « Use another account » et la redirection d'enregistrement « more information required » ;
- les formulaires fédérés de type ADFS (`passwordInput`, `submitButton`, `errorText`), ce qui couvre les tenants qui fédèrent Entra ID vers un ADFS sur site ;
- « Rester connecté ? » par l'identifiant de sa case à cocher, qui ne dépend pas de la langue (vérifié avec un tenant en français).

Toute autre page est signalée comme non reconnue au bout de trois secondes, et peut être enregistrée pour analyse avec `--debug-dir`.

## L'adapter à un autre fournisseur d'identité

Ce qu'il faudrait modifier dépend de la voie dont vous avez besoin.

| Vous avez besoin de | Travail nécessaire |
| --- | --- |
| La connexion interactive et le renouvellement silencieux seulement (la plupart des équipes) | **Rien.** Renseignez l'URL du launchpad. Connectez-vous une fois dans la fenêtre. Le renouvellement fonctionne tant que le fournisseur d'identité conserve un cookie de session dans le navigateur, ce que fait tout fournisseur SAML. |
| Un repli plus rapide lorsque le fournisseur affiche un formulaire | Ajoutez les sélecteurs du formulaire de connexion de ce fournisseur à la liste que l'étape silencieuse considère comme « un formulaire est affiché » (la liste `LOGIN_UI` dans `src/auth/sso-login.ts`), pour qu'elle abandonne en une seconde au lieu de vingt. |
| La connexion par identifiants avec Okta, Ping, Keycloak, la page de connexion propre à SAP, … | Ajoutez les étapes de ce fournisseur à la machine à états de `src/auth/sso-login.ts` (sélecteurs des champs, des boutons, des erreurs et des écrans de second facteur) et une imitation de ses pages dans `test/fixtures/fake-idp.ts`, afin que le parcours soit couvert par la suite de tests. Chaque fournisseur représente quelques dizaines de lignes. |
| Kerberos / l'authentification Windows intégrée (ADFS sur des postes joints au domaine) | Un mécanisme entièrement différent : envoyer un en-tête `Negotiate` à partir du ticket Kerberos de la machine au lieu de piloter un navigateur. Non développé ; esquissé comme piste future dans `specs/mcp-sso-design.md`. Il pourrait cohabiter avec le parcours par navigateur, en tant que première tentative. |
| Une connexion SAP simple sans fournisseur d'identité (authentification basique) | Non pris en charge. Le client HTTP s'authentifie uniquement par cookies. Ajouter un mode d'authentification basique à `src/sap/client.ts`, avec l'option correspondante dans la CLI, serait une modification réduite et autonome. |
| Un fournisseur qui bloque Chromium en mode headless | Définissez `XFLOW_BROWSER_CHANNEL=chrome` pour utiliser le Google Chrome installé ; l'outil utilise déjà le nouveau mode headless de Chromium, qui se comporte comme un navigateur avec fenêtre. |

## Limites connues

- Un profil de navigateur ne peut être ouvert que dans un seul processus à la fois. Deux hôtes qui exécutent l'outil en même temps ont besoin de valeurs `XFLOW_PROFILE_DIR` distinctes.
- Le verrou de Multiproject Timesheet est respecté, jamais contourné : si l'application ou une autre instance le détient, les écritures sont refusées.
- Les recherches dans les aides à la saisie sont sensibles à la casse sur le texte, parce que le service SAP l'est.
- La première connexion télécharge un navigateur (environ 150 Mo). Dans Claude Desktop, cela peut dépasser la durée d'un seul appel d'outil ; la deuxième tentative réussit.
- Les fonctionnalités de saisie des temps que les deux applications n'exposent pas (workflows d'approbation, champs supplémentaires d'autres profils CATS comme le pays et l'État) ne sont pas couvertes.
