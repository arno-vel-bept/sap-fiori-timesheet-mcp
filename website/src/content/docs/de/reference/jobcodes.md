---
title: Jobcodes und Codes
description: Die CATS-Felder hinter einem Eintrag, wie ein Kontierungsobjekt in der CLI und in MCP-Aufrufen geschrieben wird und wie Datumsangaben und Zeiträume aussehen.
---

## Die Felder hinter einem Eintrag

Jeder Zeiteintrag trägt diese CATS-Felder. „Jobcode“ bezeichnet auf diesen Seiten jede Kombination davon, die festlegt, worauf die Zeit gebucht wird.

| Feld | Bedeutung | Bezeichnung in der App | Beispiel |
| --- | --- | --- | --- |
| `AWART` | Anwesenheits- bzw. Abwesenheitsart | Att./Abs. type | `0010` Holiday (full day), `0800` Chargeable hours, `0081` NCH-Order BAP, `0077` Administration, `F035` RTT |
| `RAUFNR` | Empfängerauftrag (Innenauftrag): ein **nicht abrechenbarer Auftrag** | NonCh. order | `900140` (gespeichert als `000000900140`) |
| `RKDAUF` | empfangender Kundenauftrag: ein **abrechenbarer Auftrag** | Ch. order | `3141993` (gespeichert als `0003141993`) |
| `RKDPOS` | Kundenauftragsposition | Rec. item | `000401`; zusammen mit `RKDAUF` Pflicht |
| `LTXA1` | Kurztext, 40 Zeichen | Short Text | Freitext |

Faustregeln:

- Eine **Abwesenheit oder interne Zeit** (Urlaub, Administration) ist allein eine Anwesenheitsart.
- **Nicht abrechenbare Arbeit** ist ein Auftrag, meist mit der Anwesenheitsart `0081`.
- **Abrechenbare Arbeit** ist ein Kundenauftrag plus Position, meist mit der Anwesenheitsart `0800`. Hat der Kundenauftrag genau eine Position, wird sie automatisch ergänzt; bei mehreren müssen Sie eine angeben.

Die oben genannten Codes sind die des BearingPoint-Mandanten. Andere Systeme haben eigene; listen Sie sie mit den unten aufgeführten Wertehilfe-Befehlen auf.

## Ein Kontierungsobjekt angeben

| Wo | Syntax |
| --- | --- |
| CLI-Optionen | `-a, --attendance-type <code>`, `-o, --order <code>`, `-s, --sales-order <code>`, `-i, --sales-order-item <code>`, `-t, --short-text <text>`; oder `-f, --favorite <name-or-id>` |
| MCP `item` / `project` | `{"attendanceType": "0081", "order": "900140"}`, `{"salesOrder": "3141993", "salesOrderItem": "000401", "attendanceType": "0800"}`, `{"attendanceType": "0010"}`; oder `"favorite": "Holiday"` |
| Slot bei CLI `mp plan` / `mp balance` | `key=value[,key=value]:amount` mit den Schlüsseln `attendance` (oder `att`), `order`, `salesOrder[/item]`; der Wert ist bei `plan` eine Stundenzahl (`:2`) und bei `balance` ein Prozentsatz (`:60%`) |

## Codes finden

| Gesucht | CLI | MCP-Tool |
| --- | --- | --- |
| Anwesenheits- und Abwesenheitsarten | `std attendance-types [query]` | `std_attendance_types` |
| Abrechenbare Kundenaufträge mit Kunde, Partner und Manager | `std chargeable-orders [query]` | `std_chargeable_orders` |
| Positionen eines Kundenauftrags | `std sales-order-items <order>` | `std_sales_order_items` |
| Nicht abrechenbare Aufträge | `std non-chargeable-orders [query]` | `std_non_chargeable_orders` |
| Ihnen zugeordnete Aufträge | `std worklist` | `std_worklist` |
| Favoriten | `std favorites` | `std_favorites` |

Die Suchanfrage wird mit dem Beschreibungstext verglichen und beachtet **Groß- und Kleinschreibung** (`Globex`, nicht `globex`). Eine Suchanfrage, die wie ein Code aussieht (enthält eine Ziffer, keine Leerzeichen), wird stattdessen als Code aufgelöst, führende Nullen werden ignoriert – auch wenn der Treffer jenseits der ersten Ergebnisseite liegt. `--top <n>` begrenzt die Treffer; ohne diese Option blättert das Tool durch alle Ergebnisse.

## Datumsangaben, Zeiträume und Monate

| Form | Bedeutung |
| --- | --- |
| `2026-09-15` | Ein Tag. |
| `2026-09-08..2026-09-12` | Die Arbeitstage des Zeitraums (Samstage und Sonntage werden übersprungen; mit `--include-weekends` bei `std fill` / `std set` bleiben sie enthalten). |
| `2026-09-03,2026-09-04` oder `2026-09-03 2026-09-04` | Mehrere Tage. |
| `--from 2026-09-01 --to 2026-09-30` | Ein Zeitraum für lesende Befehle; beide stehen standardmäßig auf dem aktuellen Monat. |
| `2026-09` | Ein Monat, für die `mp`-Befehle. MCP-Tools erwarten `year: 2026, month: 9`. |

## Status, die Ihnen begegnen

| Status | Bedeutung |
| --- | --- |
| `MSAVE` | gespeichert, nicht freigegeben |
| `DONE` / Approved | freigegeben und genehmigt (CATS-Status 30). Bei Profilen mit automatischer Genehmigung ist das der Zustand direkt nach dem Speichern. |
| `REJECTED` | vom Genehmigenden abgelehnt |
| `PER_CLOSED` | die Periode ist abgeschlossen; schreibgeschützt |
| `Planned` | ein Eintrag aus dem Staffing-Plan, der noch nicht gebucht ist |
| `YACTION` | (Monate) zur Bearbeitung offen |
