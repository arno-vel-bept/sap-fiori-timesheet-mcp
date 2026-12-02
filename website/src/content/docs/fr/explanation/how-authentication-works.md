---
title: Fonctionnement de l'authentification
description: Pourquoi l'outil n'a jamais besoin de votre mot de passe, ce que signifie « renouvellement silencieux » et à quoi servent les deux fichiers présents sur votre disque.
---

Le portail SAP n'a pas de mots de passe propres. Il se trouve derrière le fournisseur d'identité de l'entreprise (chez BearingPoint : Microsoft Entra ID avec double authentification) et utilise SAML : le navigateur est renvoyé de SAP vers le fournisseur d'identité, vous vous y connectez, puis le fournisseur d'identité renvoie à SAP une assertion signée, et SAP émet alors ses propres cookies de session. Chaque appel OData effectué par l'outil est authentifié par ces cookies SAP.

La vraie question n'est pas d'obtenir les cookies une fois ; c'est de continuer à les obtenir sans vous redemander de vous connecter au bout de quelques heures.

## Deux cookies, deux durées de vie

| Cookie | Hébergé par | Durée de vie habituelle | Rôle |
| --- | --- | --- | --- |
| Session SAP (`SAP_SESSIONID_<SID>_<client>`) | l'hôte SAP | quelques heures | authentifie les appels OData |
| Session du fournisseur d'identité | l'hôte du fournisseur d'identité | de quelques jours à quelques semaines, davantage avec « Rester connecté ? » (*Stay signed in?*) | permet au fournisseur d'identité de réémettre une assertion SAML **sans afficher de formulaire de connexion** |

Lorsque la session SAP expire, un navigateur qui détient encore un cookie valide du fournisseur d'identité peut rejouer toute la série de redirections et revenir sur SAP avec des cookies neufs, sans formulaire ni second facteur. C'est ce que fait votre navigateur habituel quand vous ouvrez le portail le matin. L'outil fait exactement la même chose, dans un navigateur qui lui appartient.

Ce qui mérite d'être conservé, c'est donc le cookie du fournisseur d'identité, pas celui de SAP. Les cookies SAP ne sont qu'un sous-produit que l'on peut régénérer.

## Pourquoi un profil de navigateur plutôt qu'un fichier de cookies

Une première conception tentait de récupérer les cookies dans un fichier pour les réinjecter ensuite dans un navigateur neuf. En pratique, cela ne tient pas : l'état exporté par Playwright ne contient que les cookies des origines effectivement visitées par la page, les attributs `HttpOnly` et la portée limitée à l'hôte sont altérés au passage, et certains fournisseurs d'identité refusent un cookie qui provient de ce qui ressemble à un nouveau client.

L'outil conserve donc sur le disque un **profil** Chromium complet et dédié (`~/.config/xflow-timesheet/profile`, mode 0700) et l'ouvre avec le contexte persistant de Playwright. Les cookies, y compris celui du fournisseur d'identité, sont conservés d'une exécution à l'autre sans rien faire de particulier. L'outil ne gère plus des cookies mais un profil de navigateur, comme le font d'ailleurs les outils d'authentification unique « instantanée ».

Ce profil est réservé à l'outil. Ce n'est jamais votre profil Chrome de tous les jours : l'outil ne peut donc pas toucher à vos autres sessions, et elles ne peuvent pas toucher à la sienne.

## Ce qui se passe à chaque commande

Chaque commande de la CLI et chaque outil MCP passent par les quatre mêmes étapes, et s'arrêtent à la première qui fonctionne :

1. **En cache.** Les cookies de `session.json` sont envoyés au service OData de Standard Timesheet. Si SAP répond avec des données, c'est terminé. Une vérification réussie reste valable une minute avant d'être refaite.
2. **Silencieux.** Le profil est ouvert en mode headless et dirigé vers le launchpad. Si le fournisseur d'identité reconnaît encore son cookie, il renvoie automatiquement une nouvelle assertion et la page arrive sur SAP en une vingtaine de secondes. Les nouveaux cookies SAP sont exportés dans `session.json`, et c'est terminé. Rien ne s'affiche à l'écran. Si un formulaire de connexion apparaît à la place, cette étape abandonne immédiatement.
3. **Identifiants** (seulement si vous avez choisi ce mode). Le formulaire est rempli avec l'adresse e-mail et le mot de passe fournis par l'environnement, et le second facteur vous est demandé en direct.
4. **Interactif.** Le même profil est ouvert dans une fenêtre visible, sur l'URL du launchpad. Vous vous connectez sur la page authentique du fournisseur d'identité ; l'outil ne saisit rien. Lorsque la page arrive sur SAP, les cookies sont exportés et la fenêtre se ferme. La commande `sso` de la CLI et l'outil MCP `sso_login` sont les seuls points d'entrée autorisés à franchir cette étape ; une simple commande de données échoue à la place avec le code de sortie 3, afin que rien ne surgisse au milieu d'un script.

L'étape 4 est la seule que vous voyez, et elle n'a lieu qu'environ une fois par session du fournisseur d'identité, ainsi qu'à chaque changement de mot de passe.

## Deux détails qui comptent

**La validité de la session est mesurée au niveau OData.** Le point de terminaison `/sap/bc/ui2/start_up` de SAP accepte une session que les services OData rejettent encore, car il s'authentifie sur le seul ticket SSO. L'outil interroge donc la racine du service OData de Standard Timesheet et, après une nouvelle connexion, réexporte les cookies plusieurs fois jusqu'à ce qu'ils authentifient un véritable appel de données : une session à moitié émise n'est ainsi jamais enregistrée comme « connectée ».

**La réponse à « Rester connecté ? » est *Oui*.** La case à cocher est détectée par son identifiant d'élément, qui ne change pas avec la langue de la page, et c'est en la cochant que la durée de vie du cookie du fournisseur d'identité passe d'une journée à plusieurs semaines.

## Ce que cela signifie pour vous

- Vous vous connectez une seule fois dans une fenêtre. Ensuite, l'outil fonctionne pendant des semaines sans rien afficher.
- Votre mot de passe n'est saisi que sur la page du fournisseur d'identité lui-même, dans une fenêtre de navigateur affichée sur votre écran. Il ne transite jamais par l'outil, par l'assistant ni par un fichier de configuration (sauf si vous optez pour le mode identifiants).
- Deux éléments de votre disque sont sensibles : le fichier de session SAP et le profil de navigateur. Chacun vaut un navigateur déjà connecté. La page [Sécurité](/sap-fiori-timesheet-mcp/fr/explanation/security/) détaille ce que cela implique.
- Un seul processus à la fois peut utiliser le profil. Deux hôtes qui exécutent l'outil simultanément ont besoin de deux profils.
