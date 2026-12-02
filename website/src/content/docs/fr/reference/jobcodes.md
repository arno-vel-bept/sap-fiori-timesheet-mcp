---
title: Jobcodes et codes
description: Les champs CATS derrière une entrée, l'écriture d'un élément d'imputation dans la CLI et dans les appels MCP, et la syntaxe des dates et des plages.
---

## Les champs derrière une entrée

Chaque entrée de temps porte ces champs CATS. Dans cette documentation, « jobcode » désigne toute combinaison de ces champs qui identifie l'élément sur lequel le temps est imputé.

| Champ | Signification | Libellé dans l'application | Exemple |
| --- | --- | --- | --- |
| `AWART` | type de présence / d'absence | Att./Abs. type | `0010` Holiday (full day), `0800` Chargeable hours, `0081` NCH-Order BAP, `0077` Administration, `F035` RTT |
| `RAUFNR` | ordre récepteur (interne) : un **ordre non facturable** | NonCh. order | `900140` (stocké sous la forme `000000900140`) |
| `RKDAUF` | commande client réceptrice : une **commande facturable** | Ch. order | `3141993` (stocké sous la forme `0003141993`) |
| `RKDPOS` | poste de commande client | Rec. item | `000401` ; obligatoire avec `RKDAUF` |
| `LTXA1` | texte court, 40 caractères | Short Text | texte libre |

Repères pratiques :

- Une **absence ou une activité interne** (congés, administration) s'impute avec un type de présence seul.
- Le **travail non facturable** s'impute sur un ordre, généralement avec le type de présence `0081`.
- Le **travail facturable** s'impute sur une commande client plus un poste, généralement avec le type de présence `0800`. Quand la commande client n'a qu'un seul poste, celui-ci est renseigné automatiquement ; s'il y en a plusieurs, vous devez en désigner un.

Les codes ci-dessus sont ceux du système BearingPoint. Les autres systèmes ont les leurs ; listez-les avec les commandes d'aide à la saisie ci-dessous.

## Écrire un élément d'imputation

| Où | Syntaxe |
| --- | --- |
| Options de la CLI | `-a, --attendance-type <code>`, `-o, --order <code>`, `-s, --sales-order <code>`, `-i, --sales-order-item <code>`, `-t, --short-text <text>` ; ou `-f, --favorite <name-or-id>` |
| `item` / `project` MCP | `{"attendanceType": "0081", "order": "900140"}`, `{"salesOrder": "3141993", "salesOrderItem": "000401", "attendanceType": "0800"}`, `{"attendanceType": "0010"}` ; ou `"favorite": "Holiday"` |
| Ligne de répartition de `mp plan` / `mp balance` (CLI) | `key=value[,key=value]:amount` avec les clés `attendance` (ou `att`), `order`, `salesOrder[/item]` ; la quantité est un nombre d'heures (`:2`) pour `plan` et un pourcentage (`:60%`) pour `balance` |

## Trouver les codes

| Besoin | CLI | Outil MCP |
| --- | --- | --- |
| Types de présence / d'absence | `std attendance-types [query]` | `std_attendance_types` |
| Commandes client facturables, avec client, partenaire et manager | `std chargeable-orders [query]` | `std_chargeable_orders` |
| Postes d'une commande client | `std sales-order-items <order>` | `std_sales_order_items` |
| Ordres non facturables | `std non-chargeable-orders [query]` | `std_non_chargeable_orders` |
| Les ordres qui vous sont affectés | `std worklist` | `std_worklist` |
| Favoris | `std favorites` | `std_favorites` |

La recherche porte sur le texte de la description et est **sensible à la casse** (`Globex`, pas `globex`). Une recherche qui ressemble à un code (elle contient un chiffre et aucune espace) est résolue par code, sans tenir compte des zéros non significatifs, même au-delà de la première page de résultats. `--top <n>` limite le nombre de résultats ; sans cette option, l'outil parcourt toutes les pages.

## Dates, plages et mois

| Forme | Signification |
| --- | --- |
| `2026-09-15` | Un jour. |
| `2026-09-08..2026-09-12` | Les jours ouvrés de la plage (samedis et dimanches exclus ; ajoutez `--include-weekends` à `std fill` / `std set` pour les inclure). |
| `2026-09-03,2026-09-04` ou `2026-09-03 2026-09-04` | Plusieurs jours. |
| `--from 2026-09-01 --to 2026-09-30` | Une plage, pour les commandes de lecture ; les deux valent par défaut le mois en cours. |
| `2026-09` | Un mois, pour les commandes `mp`. Les outils MCP prennent `year: 2026, month: 9`. |

## Statuts que vous verrez

| Statut | Signification |
| --- | --- |
| `MSAVE` | enregistré, non libéré |
| `DONE` / Approved | libéré et approuvé (statut CATS 30). Sur les profils à approbation automatique, c'est l'état obtenu dès l'enregistrement. |
| `REJECTED` | refusé par l'approbateur |
| `PER_CLOSED` | la période est clôturée ; lecture seule |
| `Planned` | une entrée du plan de staffing pas encore imputée |
| `YACTION` | (mois) ouvert à la modification |
