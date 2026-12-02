---
title: Timesheet-Grundbegriffe
description: Das gemeinsame Vokabular des Tools und der SAP-Apps – Standard Timesheet und Multiproject Timesheet, Einträge, Kontierungsobjekte, Favoriten, Perioden, Freigabe und Genehmigung.
---

## Zwei Apps, ein CATS

Beide Timesheet-Apps schreiben in das Cross-Application Time Sheet (CATS) von SAP. Sie sind zwei Sichten auf dieselben Daten:

- **Standard Timesheet** ist eine Liste von Einträgen. Jeder Eintrag besteht aus einem Tag, einem Kontierungsobjekt und einer Stundenzahl und hat einen zwölfstelligen **Zähler**, der ihn eindeutig identifiziert. Ein Tag mit Stunden auf zwei Projekten hat zwei Einträge. Hier sind Abwesenheiten, Staffing-Pläne und Favoriten zu Hause.
- **Multiproject Timesheet** ist ein Raster: Die Zeilen sind die Tage eines Monats, die Spalten sind **Projekte** (ein Auftrag oder ein Kundenauftrag, jeweils plus Anwesenheitsart), die Zellen enthalten Stunden. Beim Speichern des Rasters werden die zugrunde liegenden Einträge in einem Zug angelegt, geändert und gelöscht – unter einer Sperre, damit in der Zwischenzeit niemand sonst den Monat bearbeitet.

Das Tool bildet diese Aufteilung nach: Die `std`-Befehle und `std_*`-Tools arbeiten mit Einträgen und Tagen, die `mp`-Befehle und `mp_*`-Tools mit dem Raster. Beide sehen dieselben Stunden.

## Kontierungsobjekte, Jobcodes, Projekte

Ein **Kontierungsobjekt** ist das, worauf Zeit gebucht wird: eine Anwesenheits- oder Abwesenheitsart, ein nicht abrechenbarer Auftrag oder ein abrechenbarer Kundenauftrag mit Position, gegebenenfalls kombiniert (Auftrag plus Anwesenheitsart `0081` ist die übliche Kombination). „Jobcode“ ist das Alltagswort für dasselbe, „Projekt“ das Wort, das Multiproject Timesheet dafür verwendet. [Jobcodes und Codes](/sap-fiori-timesheet-mcp/de/reference/jobcodes/) listet die Felder und die Syntax auf.

Ein **Favorit** ist ein Kontierungsobjekt mit Standardstunden, das unter einem Namen in SAP gespeichert ist. Er erleichtert Ihnen und dem Assistenten die Arbeit: „Buch Donnerstag mit meinem Favoriten Holiday“ kommt ganz ohne Codes aus.

## Arbeitstage, Sollstunden, Perioden

Der Arbeitszeitkalender von SAP legt für jeden Tag fest, ob er ein Arbeitstag ist und wie viele **Sollstunden** er hat (8 an einem normalen Tag). Ein Tag ist **ausgefüllt**, wenn seine gebuchten Stunden das Soll erreichen; die Differenz nennt das Tool **fehlende Stunden**. Zeiträume der Form `a..b` umfassen nur die Arbeitstage.

Tage gehören zu **Perioden**. Eine offene Periode (`YACTION`) nimmt Buchungen an; eine abgeschlossene (`PER_CLOSED`, typischerweise der Vormonat, sobald die Lohnabrechnung gelaufen ist) ist schreibgeschützt, und jeder Schreibversuch darauf wird abgewiesen.

## Freigabe und Genehmigung

Ein gespeicherter Eintrag kann *freigegeben* (zur Genehmigung eingereicht) und später *genehmigt* werden. Die Apps geben beim Speichern frei, und das Tool tut dasselbe (`--no-release` / `release: false` lässt das Kennzeichen weg). Bei Profilen, die direkt genehmigen – etwa dem von BearingPoint –, ist ein Eintrag in dem Moment genehmigt, in dem er gespeichert wird, und das Freigabekennzeichen macht keinen sichtbaren Unterschied. Die Status, die Ihnen begegnen, sind unter [Jobcodes und Codes](/sap-fiori-timesheet-mcp/de/reference/jobcodes/#status-die-ihnen-begegnen) aufgeführt.

## Fill, set, fill-open, balance

Die schreibenden Operationen unterscheiden sich darin, was sie mit vorhandenen Einträgen machen – das sollte man auseinanderhalten:

| Operation | Vorhandene Einträge des Tages | Stunden |
| --- | --- | --- |
| `fill` | bleiben erhalten; der neue Eintrag kommt hinzu | wie angegeben (oder die des Favoriten, sonst 8) |
| `set` | werden zuerst gelöscht | wie angegeben |
| `fill-open` | bleiben erhalten | genau die fehlenden Stunden des Tages, optional begrenzt |
| staffing `--apply` | bleiben erhalten; nur Tage, denen die geplanten Stunden noch fehlen, bekommen einen Eintrag | die des Plans |
| `mp allocate` / `plan` | andere Projekte bleiben erhalten; die Zelle dieses Projekts wird ersetzt | wie angegeben |
| `mp balance` | **andere Projekte werden** an den Tagen des Zeitraums **geleert** | berechnet aus den Anteilen und dem Soll |

Jede Operation, die mehrere Tage betrifft, hat einen Probelauf, und der Probelauf ist derselbe Codepfad, nur ohne den Schreibvorgang.

## Der Staffing-Plan

Manche Unternehmen planen ihr Staffing in einem separaten System (MDS). Die Schaltfläche **Retrieve staffing** der App Standard Timesheet lädt diesen Plan als *Planned*-Einträge, die Sie dann absenden. Das Tool liest den Plan (`std staffing`) und bucht ihn (`--apply`) in zwei getrennten Schritten und überspringt dabei Tage, die abgeschlossen oder bereits ausgefüllt sind oder denen weniger Stunden fehlen als geplant.
