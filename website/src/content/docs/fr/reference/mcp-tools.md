---
title: Outils MCP
description: Tous les outils exposés par le serveur MCP, avec leurs paramètres et ce qu'ils renvoient.
---

Le serveur s'appelle `xflow-timesheet` et communique en MCP sur stdio. Il est lancé par `npx sap-fiori-timesheet-mcp`, par le binaire `xflow-timesheet-mcp` ou par l'extension Claude Desktop. Chaque outil renvoie du JSON sous forme de contenu texte ; les échecs sont renvoyés avec `isError: true` et un message.

## Conventions

| Élément | Signification |
| --- | --- |
| `from`, `to` | Dates `YYYY-MM-DD`. Toutes deux facultatives ; par défaut, le premier et le dernier jour du mois en cours. |
| `dates` | Tableau de `YYYY-MM-DD`. |
| `year`, `month` | Entiers, pour les outils multiprojet (`2026`, `9`). |
| `item` / `project` | Objet `{attendanceType?, order?, salesOrder?, salesOrderItem?, shortText?}`. Au moins l'un de `attendanceType`, `order`, `salesOrder`. Voir [Jobcodes et codes](/sap-fiori-timesheet-mcp/fr/reference/jobcodes/). |
| `favorite` | Nom du favori (sans tenir compte de la casse) ou id ; s'utilise à la place de `item`. Les heures par défaut du favori s'appliquent, sauf si `hours` est fourni. |
| `dryRun` | `true` renvoie ce qui serait imputé, sans rien écrire. |
| `release` | `true` par défaut. `false` omet l'indicateur de libération ; les profils à approbation automatique l'ignorent. |

Gestion de la session : avant chaque outil, la session SAP enregistrée est vérifiée et, si elle a expiré, renouvelée silencieusement via le profil de navigateur. Les outils de **lecture** réessaient une fois après un tel renouvellement ; les outils d'**écriture** non : une écriture qui tombe sur une session expirée échoue avec un message et doit être renvoyée. Seul `sso_login` peut ouvrir une fenêtre.

## Session

| Outil | Entrée | Retour |
| --- | --- | --- |
| `session_status` | aucune | `{loggedIn: true, method, identityRemembered, createdAt, user: {id, fullName, client, language}}`, ou `{loggedIn: false, identityRemembered, sessionFile, profileDir, reason, hint}`. `method` vaut `cached`, `silent`, `credentials` ou `interactive`. |
| `sso_login` | aucune | Établit une session : `cached` quand celle qui est enregistrée fonctionne encore, `silent` quand le fournisseur d'identité l'a renouvelée sans rien demander, sinon une fenêtre de navigateur s'ouvre pour l'utilisateur (jusqu'à 4 minutes). Renvoie `{state: "done", method, cookies, sessionFile, profileDir}`. |
| `login_start` | `email?`, `password?` (par défaut `XFLOW_EMAIL` / `XFLOW_PASSWORD`) | Connexion par identifiants, conservée pour compatibilité. `{state: "done"}`, `{state: "otp_required", prompt}` ou `{state: "number_match", number}`. |
| `login_submit_otp` | `code` | Poursuit une connexion qui a renvoyé `otp_required`. |
| `login_wait` | aucune | Poursuit une connexion qui a renvoyé `number_match`. |
| `logout` | `forgetIdentity?` | Supprime la session SAP enregistrée ; avec `forgetIdentity: true`, supprime aussi le profil de navigateur. `{loggedOut, identityForgotten}`. |

## Feuille de temps standard : lecture

| Outil | Entrée | Retour |
| --- | --- | --- |
| `std_info` | aucune | Matricule, profil de saisie, et si les entrées sont libérées directement. |
| `std_days` | `from?`, `to?` | Chaque jour ouvré : `date`, `filled`, `targetHours`, `bookedHours`, `missingHours`, `entries[]`. |
| `std_open_days` | `from?`, `to?` | Uniquement les jours ouvrés des périodes ouvertes auxquels il manque encore des heures, avec leurs entrées. |
| `std_calendar` | `from?`, `to?` | Les jours du calendrier, avec heures théoriques, indicateur de jour ouvré et statut de la période. |
| `std_entries` | `from?`, `to?` | Les entrées, avec `counter`, `date`, `hours`, `status`, `item`. |
| `std_jobcodes` | `from?`, `to?`, `codes?` | Une ligne par élément d'imputation, avec `days`, `hours`, `dates`, `share`. Avec `codes`, uniquement ceux-là (vide = absent). |
| `std_staffing` | `from?`, `to?` | Le plan de staffing MDS (entrées planifiées). |
| `std_worklist` | `from?`, `to?` | Liste de travail (ordres affectés). |
| `std_favorites` | aucune | Les favoris : `id`, `name`, `hours`, `item`. |
| `std_attendance_types` | `query?`, `top?`, `from?`, `to?` | Types de présence / d'absence (AWART). |
| `std_chargeable_orders` | `query?`, `top?`, `from?`, `to?` | Commandes clients facturables (RKDAUF), avec client, partenaire et manager. |
| `std_non_chargeable_orders` | `query?`, `top?`, `from?`, `to?` | Ordres récepteurs non facturables (RAUFNR). |
| `std_sales_order_items` | `salesOrder`, `from?`, `to?` | Postes (RKDPOS) d'une commande client. |

`query` est une sous-chaîne du texte de la description, sensible à la casse. Une `query` numérique est traitée comme un code et résolue même quand ce code ne figure pas sur la première page.

## Feuille de temps standard : écriture

| Outil | Entrée | Effet |
| --- | --- | --- |
| `std_fill` | `dates`, `item?` ou `favorite?`, `hours?`, `shortText?`, `notes?`, `release?` | Impute le même élément sur chaque jour (une entrée par jour, en plus de ce qui s'y trouve déjà). Par défaut, les heures du favori, sinon 8. Renvoie un résultat par jour avec le compteur ; `isError` si un jour a été refusé. |
| `std_set` | `dates`, `item?` ou `favorite?`, `hours?`, `shortText?`, `release?`, `dryRun?` | Fait en sorte que chaque jour contienne exactement cet élément : les entrées existantes du jour sont supprimées, puis l'élément est imputé. Renvoie `{removed[], created[]}` ; avec `dryRun`, le plan prévu. |
| `std_fill_open` | `from?`, `to?`, `item?` ou `favorite?`, `maxHours?`, `shortText?`, `release?`, `dryRun?` | Impute l'élément sur chaque jour ouvert de la plage, à hauteur des heures manquantes de chaque jour, plafonnées par `maxHours`. |
| `std_staffing_apply` | `from?`, `to?`, `dates?`, `release?`, `dryRun?` | Impute le plan de staffing sur les jours ouverts auxquels il manque encore les heures planifiées. Renvoie `{created[], skipped[]}`, avec les motifs. |
| `std_update` | `counter`, `date`, `item`, `hours`, `shortText?`, `release?` | Modifie une entrée existante. |
| `std_remove` | `counters`, `from?`, `to?` | Supprime des entrées par compteur ; elles doivent se trouver dans la plage. |
| `std_favorite_add` | `name`, `item`, `hours?` | Crée un favori. |
| `std_favorite_remove` | `id` | Supprime un favori. |

## Feuille de temps multiprojet

| Outil | Entrée | Effet |
| --- | --- | --- |
| `mp_months` | aucune | Les mois, avec leur statut (`YACTION` ouvert, `PER_CLOSED`) et leurs totaux. |
| `mp_month` | `year`, `month` | La grille : les projets (colonnes) et les jours, avec les heures par projet. |
| `mp_favorites` | aucune | Les favoris tels que les liste l'application multiprojet. |
| `mp_stats` | `year`, `month`, `from?`, `to?` | `{totalHours, targetHours, projects: [{project, hours, days, share}], perDay}`. |
| `mp_allocate` | `year`, `month`, `project`, `days: [{date, hours, text?}]` | Fixe les heures par jour pour un projet (la colonne est créée si elle n'existe pas ; `hours: 0` vide le jour). Renvoie le mois actualisé. |
| `mp_allocate_many` | `year`, `month`, `slots: [{project, days?, range?: {from, to}, hours?, text?}]`, `dryRun?` | Plusieurs projets en un seul enregistrement ; un `range` couvre ses jours ouvrés à raison de `hours` par jour. |
| `mp_balance` | `year`, `month`, `range: {from, to}`, `slots: [{project, share}]`, `mode?`, `dryRun?` | Réécrit les jours ouvrés pour que les projets reçoivent les parts indiquées (total de 100) des heures théoriques. `mode` vaut `whole-days` (par défaut) ou `every-day`. Renvoie le plan prévu (`dryRun`) ou les statistiques obtenues. |
| `mp_clear` | `year`, `month`, `project`, `dates?` | Retire les heures du projet sur les jours indiqués (tout le mois s'ils sont omis). |

Toutes les écritures multiprojet prennent le verrou de l'application pendant l'enregistrement, puis le libèrent.

## Instructions du serveur

Le serveur annonce au client un court déroulé : vérifier `session_status`, appeler `sso_login` si nécessaire, consulter avec `std_days` / `std_open_days`, trouver les codes avec les outils `std_*_orders` et `std_attendance_types`, puis imputer avec `std_fill` / `std_set` / `std_fill_open` / `std_staffing_apply` ou avec les outils `mp_*`. En général, les assistants le suivent sans qu'on ait à le leur dire.
