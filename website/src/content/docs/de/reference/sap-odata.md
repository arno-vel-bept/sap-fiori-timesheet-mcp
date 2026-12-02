---
title: SAP-OData-Services
description: Das aufgezeichnete Protokoll der beiden Arbeitszeitblatt-Apps – Entitätsmengen, Filter, das $batch-Schreibformat und der Sperr-Service.
---

Feldnotizen, aufgezeichnet am 9. September 2026 auf dem System von BearingPoint mit `scripts/record-traffic.ts` und durch Lesen der Controller der beiden UI5-Apps. Host `https://xflow.bearingpoint.com`, SAP-Mandant `006`. Datumsangaben in OData-Filtern haben das Format `yyyymmdd`, Datumsangaben in der Nutzlast beim Anlegen von Einträgen das Format `YYYY-MM-DDT00:00:00`. Diese Seite richtet sich an alle, die das Tool verstehen oder erweitern wollen; um es zu benutzen, brauchen Sie nichts davon.

## Launchpad-Intents

| Kachel | Intent | UI5-App | OData-Service |
| --- | --- | --- | --- |
| Standard Timesheet | `#StandardTimesheet-manage` | `zhcm_tme_man` (`zhcm.mytimesheet`) | `/sap/opu/odata/sap/ZHCM_TIMESHEET_MAN_SRV/` |
| Multiproject Timesheet | `#MultiprojectTimesheet-manage` | `zhcm_tme_man_v2` (`timesheet2ns`) | `/sap/opu/odata/sap/ZHCM_TIMESHEET_MAN_V2_SRV_01/` |
| (Sperre, vom Multiprojekt-Arbeitszeitblatt genutzt) | | | `/sap/opu/odata/sap/ZB_LOCK_SRV/` |

`GET /sap/bc/ui2/start_up` liefert den Benutzer (`id`, `fullName`, `client`, `language`). Der Endpunkt authentifiziert allein anhand des SSO-Tickets; das Tool entscheidet deshalb **nicht** damit, ob eine Sitzung noch lebt, sondern prüft stattdessen die Stamm-URL des Service für das Standard-Arbeitszeitblatt.

## Standard-Arbeitszeitblatt (`ZHCM_TIMESHEET_MAN_SRV`)

### Lesen

- `ConcurrentEmploymentSet` → `Pernr`.
- `InitialInfos?$filter=Pernr eq 'P' and StartDate eq 'D' and EndDate eq 'D'` → `ProfileID`, `ReleaseDirectly`, `ReleaseFuture`, `FavoriteAvailable`, `Country`, `CompanyCode`.
- `WorkCalendars?$filter=Pernr … StartDate … EndDate …` → eine Zeile pro Tag: `Status` (`YACTION` offen, `PER_CLOSED`), `TargetHours`, `WorkingDay`.
- `TimeDataList?$filter=Pernr … StartDate … EndDate …` → **flache Zeilen** (`FieldName`, `FieldValue`, `FieldValueText`, `Level`). Ein neuer Eintrag beginnt bei jeder `WORKDATE`-Zeile, gefolgt von `MEINH`, den Auftragsfeldern, `AWART`, `ZZTEXT`, `TIME` (Stunden, `8.000`), `NOTES`, `STARTTIME`, `ENDTIME`, `COUNTER` (12 Ziffern), `REASON`, `STATUS` (`MSAVE`, `DONE` = Approved / CATS 30, `REJECTED`, `PER_CLOSED`, `Planned`). Alle drei Filterfelder sind Pflicht, sonst antwortet der Server mit HTTP 500. Im Profil `MA-FACHL` (`ReleaseDirectly = TRUE`) wird ein neuer Eintrag sofort genehmigt, auch wenn `TimeEntryRelease` fehlt.
- `WorkListCollection?$filter=…` → Zeilen des Arbeitsvorrats, gruppiert nach `RecordNumber` (Level 0 = Hauptzeile).
- `ValueHelpList?$filter=Pernr eq 'P' and FieldName eq 'AWART|RKDAUF|RAUFNR|RKDPOS|ZZLAND' and StartDate … and EndDate … [and substringof('txt', FieldValue)] [and FieldRelated eq 'RKDAUF = 3136787']&$top=&$skip=` → `FieldId` (Code), `FieldValue` (Text), dazu `Client`, `PartnerName`, `ManagerName`, `CostCenterResp`. Die `substringof`-Suche unterscheidet zwischen Groß- und Kleinschreibung und durchsucht nur den Text.
  - Bei einer Abfrage, die wie ein Code aussieht, versucht das Tool zuerst `(substringof('code', FieldValue) or FieldId eq 'code' or FieldId eq '<zero-padded>')`; lehnt der Server einen `FieldId`-Filter ab oder liefert nichts, blättert es durch die ungefilterte Liste und gleicht den Code clientseitig ab, wobei führende Nullen ignoriert werden. Aufgefüllte Längen: `RKDAUF` 10, `RAUFNR` 12, `RKDPOS` 6.
  - Ohne explizites `$top` blättert das Tool mit `$top=500`, erhöht `$skip` jeweils um die Zahl der tatsächlich gelieferten Zeilen und hört bei einer leeren Seite oder einer Seite mit wiederholten Zeilen auf.
  - Ein `salesOrder` ohne `salesOrderItem` wird über `salesOrderItems(order, range)` ergänzt: genau eine Zeile → wird verwendet; mehrere → Fehler, der sie auflistet; keine → Fehler.
- `Favorites?$filter=Pernr eq 'P'` → `ID`, `Name`, `ObjType` (`F` / `FW`), `Field_Text`, `FavoriteDataFields{AWART, RAUFNR, RKDAUF, RKDPOS, CATSHOURS, …}`.

### Schreiben

Die App holt ein CSRF-Token (`GET` mit `x-csrf-token: Fetch`) und sendet dann einen `$batch` mit einem Changeset pro Eintrag:

```http
POST TimeEntries
{ "Counter": "" | "<12 digits>",           // "" beim Anlegen
  "TimeEntryOperation": "C" | "U" | "D",
  "TimeEntryRelease": "X",                  // bei D weggelassen; gibt direkt frei
  "Line_Count": "<number of entries in the batch>",
  "TimeEntryDataFields": {
    "WORKDATE": "2026-09-03T00:00:00", "CATSAMOUNT": "8", "BEGUZ": "", "ENDUZ": "",
    "RAUFNR": "900140", "AWART": "0081", "LTXA1": "…",
    "LONGTEXT_DATA": "notes", "LONGTEXT": "X" } }
```

Fehler zu einzelnen Einträgen kommen als OData-Fehlerbodys innerhalb des jeweiligen Batch-Teils zurück (`error.message.value`, `error.innererror.errordetails[]`).

Favoriten: `POST Favorites {Name, Pernr, FavoriteDataFields{…}}`, `PUT|DELETE Favorites(ID='…',Pernr='…')`.

## Multiprojekt-Arbeitszeitblatt (`ZHCM_TIMESHEET_MAN_V2_SRV_01`)

- `GetMasterListSet` → Monate: `Gjahr`, `Perio`, `Status`, `TotalHours`, `MissingHours`, `ChargeableHours`.
- `InitialInfos`, `ConcurrentEmploymentSet`, `ProfileFields`, `Favorites`, `ValueHelpList` (kein `Pernr`-Filter nötig).
- `WorkCalendars?$filter=StartDate eq 'yyyymm01' and EndDate eq 'yyyymmdd'`.
- `GetTimeDataSet?$filter=Gjahr eq '2026' and Perio eq '09'` → eine Zeile mit zwei JSON-Strings:
  - `ColumnData`: `{"DATA":[{"COLNAME":"PROJECT1","COLINFO":{"RAUFNR","AWART","RKDAUF","RKDPOS","ZZTEXT","ZZLAND","ZZBLAND"}}]}`
  - `RowData`: `{"DATA":[{"DATE":"2026-08-01","PROJECT1":{"HOURS":"8.00","COUNTER":"0000…","TEXT":"","LONGTEXT":""},"TOTAL_HOURS":"8"}]}`
- Sichern = `POST UpdateTimeDataSet {ColumnData, RowData}`, wobei beides JSON-**Strings mit nackten Arrays** sind (ohne `DATA`-Hülle): die Projektspalten (`ZZTEXT` geleert) und die Tageszeilen. Ein leeres `HOURS` in einer Zelle mit `COUNTER` löscht diesen Eintrag; eine neue Spalte heißt `PROJECT<n+1>`.
- Sperren (`ZB_LOCK_SRV`): `GET CatsLock` → `LockObject: "X"`, wenn die Sperre gesetzt wurde (alles andere = anderswo gesperrt); `GET CatsRelock` alle 60 s während der Bearbeitung; `GET CatsUnlock` zum Abschluss. Das Tool sperrt vor dem Sichern und entsperrt danach, genau wie die App.

## Das eigene System aufzeichnen

```bash
pnpm exec tsx scripts/record-traffic.ts '#StandardTimesheet-manage' out.json
xflow-timesheet http get '/sap/opu/odata/sap/ZHCM_TIMESHEET_MAN_SRV/$metadata'
```

Der erste Befehl zeichnet den OData-Verkehr einer App auf; der zweite bietet direkten, authentifizierten Zugriff auf jeden beliebigen Pfad des SAP-Hosts.
