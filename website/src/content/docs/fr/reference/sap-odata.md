---
title: Services OData SAP
description: Le protocole relevé des applications Standard Timesheet et Multiproject Timesheet, entity sets, filtres, format d'écriture $batch et service de verrouillage.
---

Notes de terrain relevées sur le système de BearingPoint le 9 septembre 2026 avec `scripts/record-traffic.ts` et en lisant les contrôleurs des deux applications UI5. Hôte `https://xflow.bearingpoint.com`, mandant SAP `006`. Dans les filtres OData, les dates sont au format `yyyymmdd` ; dans le contenu des requêtes de création d'entrées, elles sont au format `YYYY-MM-DDT00:00:00`. Cette page s'adresse à ceux qui veulent comprendre ou étendre l'outil ; rien de ce qu'elle contient n'est nécessaire pour l'utiliser.

## Intents du launchpad

| Tuile | Intent | Application UI5 | Service OData |
| --- | --- | --- | --- |
| Standard Timesheet | `#StandardTimesheet-manage` | `zhcm_tme_man` (`zhcm.mytimesheet`) | `/sap/opu/odata/sap/ZHCM_TIMESHEET_MAN_SRV/` |
| Multiproject Timesheet | `#MultiprojectTimesheet-manage` | `zhcm_tme_man_v2` (`timesheet2ns`) | `/sap/opu/odata/sap/ZHCM_TIMESHEET_MAN_V2_SRV_01/` |
| (verrou utilisé par Multiproject Timesheet) | | | `/sap/opu/odata/sap/ZB_LOCK_SRV/` |

`GET /sap/bc/ui2/start_up` renvoie l'utilisateur (`id`, `fullName`, `client`, `language`). Ce point de terminaison s'authentifie sur le seul ticket SSO : l'outil ne s'en sert donc **pas** pour déterminer si une session est encore valide ; il interroge à la place la racine du service de Standard Timesheet.

## Standard Timesheet (`ZHCM_TIMESHEET_MAN_SRV`)

### Lecture

- `ConcurrentEmploymentSet` → `Pernr`.
- `InitialInfos?$filter=Pernr eq 'P' and StartDate eq 'D' and EndDate eq 'D'` → `ProfileID`, `ReleaseDirectly`, `ReleaseFuture`, `FavoriteAvailable`, `Country`, `CompanyCode`.
- `WorkCalendars?$filter=Pernr … StartDate … EndDate …` → une ligne par jour : `Status` (`YACTION` ouvert, `PER_CLOSED`), `TargetHours`, `WorkingDay`.
- `TimeDataList?$filter=Pernr … StartDate … EndDate …` → **lignes à plat** (`FieldName`, `FieldValue`, `FieldValueText`, `Level`). Une nouvelle entrée commence à chaque ligne `WORKDATE`, suivie de `MEINH`, des champs d'ordre, de `AWART`, `ZZTEXT`, `TIME` (heures, `8.000`), `NOTES`, `STARTTIME`, `ENDTIME`, `COUNTER` (12 chiffres), `REASON`, `STATUS` (`MSAVE`, `DONE` = Approved / CATS 30, `REJECTED`, `PER_CLOSED`, `Planned`). Les trois champs du filtre sont obligatoires, sinon le serveur répond HTTP 500. Sur le profil `MA-FACHL` (`ReleaseDirectly = TRUE`), une nouvelle entrée est approuvée immédiatement, même lorsque `TimeEntryRelease` est omis.
- `WorkListCollection?$filter=…` → lignes de la liste de travail regroupées par `RecordNumber` (Level 0 = ligne principale).
- `ValueHelpList?$filter=Pernr eq 'P' and FieldName eq 'AWART|RKDAUF|RAUFNR|RKDPOS|ZZLAND' and StartDate … and EndDate … [and substringof('txt', FieldValue)] [and FieldRelated eq 'RKDAUF = 3136787']&$top=&$skip=` → `FieldId` (code), `FieldValue` (texte), ainsi que `Client`, `PartnerName`, `ManagerName`, `CostCenterResp`. La recherche `substringof` est sensible à la casse et ne porte que sur le texte.
  - Pour une requête qui a la forme d'un code, l'outil essaie d'abord `(substringof('code', FieldValue) or FieldId eq 'code' or FieldId eq '<zero-padded>')` et, si le serveur refuse un filtre sur `FieldId` ou ne renvoie rien, parcourt page par page la liste non filtrée et compare le code côté client, sans tenir compte des zéros non significatifs. Longueurs complétées par des zéros : `RKDAUF` 10, `RAUFNR` 12, `RKDPOS` 6.
  - Sans `$top` explicite, l'outil pagine avec `$top=500`, avance `$skip` du nombre de lignes réellement renvoyées, et s'arrête sur une page vide ou sur une page qui répète des lignes.
  - Un `salesOrder` sans `salesOrderItem` est complété à partir de `salesOrderItems(order, range)` : une seule ligne → elle est utilisée ; plusieurs → erreur qui les liste ; aucune → erreur.
- `Favorites?$filter=Pernr eq 'P'` → `ID`, `Name`, `ObjType` (`F` / `FW`), `Field_Text`, `FavoriteDataFields{AWART, RAUFNR, RKDAUF, RKDPOS, CATSHOURS, …}`.

### Écriture

L'application récupère un jeton CSRF (`GET` avec `x-csrf-token: Fetch`), puis envoie un `$batch` avec un changeset par entrée :

```http
POST TimeEntries
{ "Counter": "" | "<12 digits>",           // "" pour une création
  "TimeEntryOperation": "C" | "U" | "D",
  "TimeEntryRelease": "X",                  // omis pour D ; libère directement
  "Line_Count": "<number of entries in the batch>",
  "TimeEntryDataFields": {
    "WORKDATE": "2026-09-03T00:00:00", "CATSAMOUNT": "8", "BEGUZ": "", "ENDUZ": "",
    "RAUFNR": "900140", "AWART": "0081", "LTXA1": "…",
    "LONGTEXT_DATA": "notes", "LONGTEXT": "X" } }
```

Les erreurs propres à chaque entrée reviennent sous forme de corps d'erreur OData dans la partie correspondante du batch (`error.message.value`, `error.innererror.errordetails[]`).

Favoris : `POST Favorites {Name, Pernr, FavoriteDataFields{…}}`, `PUT|DELETE Favorites(ID='…',Pernr='…')`.

## Multiproject Timesheet (`ZHCM_TIMESHEET_MAN_V2_SRV_01`)

- `GetMasterListSet` → les mois : `Gjahr`, `Perio`, `Status`, `TotalHours`, `MissingHours`, `ChargeableHours`.
- `InitialInfos`, `ConcurrentEmploymentSet`, `ProfileFields`, `Favorites`, `ValueHelpList` (aucun filtre `Pernr` nécessaire).
- `WorkCalendars?$filter=StartDate eq 'yyyymm01' and EndDate eq 'yyyymmdd'`.
- `GetTimeDataSet?$filter=Gjahr eq '2026' and Perio eq '09'` → une ligne contenant deux chaînes JSON :
  - `ColumnData` : `{"DATA":[{"COLNAME":"PROJECT1","COLINFO":{"RAUFNR","AWART","RKDAUF","RKDPOS","ZZTEXT","ZZLAND","ZZBLAND"}}]}`
  - `RowData` : `{"DATA":[{"DATE":"2026-08-01","PROJECT1":{"HOURS":"8.00","COUNTER":"0000…","TEXT":"","LONGTEXT":""},"TOTAL_HOURS":"8"}]}`
- Enregistrer = `POST UpdateTimeDataSet {ColumnData, RowData}`, où les deux valeurs sont des **chaînes JSON contenant directement des tableaux** (sans enveloppe `DATA`) : les colonnes de projet (avec `ZZTEXT` vidé) et les lignes des jours. Un `HOURS` vide sur une cellule qui a un `COUNTER` supprime l'entrée correspondante ; une nouvelle colonne s'appelle `PROJECT<n+1>`.
- Verrouillage (`ZB_LOCK_SRV`) : `GET CatsLock` → `LockObject: "X"` lorsque le verrou est obtenu (toute autre valeur = verrouillé ailleurs) ; `GET CatsRelock` toutes les 60 s pendant la modification ; `GET CatsUnlock` à la fin. L'outil pose le verrou avant un enregistrement et le libère ensuite, comme l'application.

## Relever le trafic de votre propre système

```bash
pnpm exec tsx scripts/record-traffic.ts '#StandardTimesheet-manage' out.json
xflow-timesheet http get '/sap/opu/odata/sap/ZHCM_TIMESHEET_MAN_SRV/$metadata'
```

La première commande enregistre le trafic OData d'une application ; la seconde donne un accès brut et authentifié à n'importe quel chemin de l'hôte SAP.
