---
title: Notions de feuille de temps
description: Le vocabulaire commun à l'outil et aux applications SAP, feuille standard ou multiprojet, entrées, éléments d'imputation, favoris, périodes, libération et approbation.
---

## Deux applications, un seul CATS

Les deux applications de feuille de temps écrivent dans le Cross-Application Time Sheet (CATS) de SAP. Ce sont deux vues des mêmes données :

- La **feuille de temps standard** est une liste d'entrées. Chaque entrée correspond à un jour, un élément d'imputation, un nombre d'heures, et porte un **compteur** à douze chiffres qui l'identifie. Une journée partagée entre deux projets compte deux entrées. C'est là que se trouvent les absences, les plans de staffing et les favoris.
- La **feuille de temps multiprojet** est une grille : les lignes sont les jours du mois, les colonnes sont des **projets** (un ordre ou une commande client, plus un type de présence), les cellules contiennent des heures. L'enregistrement de la grille crée, modifie et supprime d'un seul coup les entrées sous-jacentes, sous un verrou qui empêche toute autre personne de modifier le mois pendant ce temps.

L'outil reprend cette séparation : les commandes `std` et les outils `std_*` travaillent sur les entrées et les jours, les commandes `mp` et les outils `mp_*` sur la grille. Les deux voient les mêmes heures.

## Éléments d'imputation, jobcodes, projets

Un **élément d'imputation** est ce sur quoi le temps est imputé : un type de présence ou d'absence, un ordre non facturable, ou une commande client facturable avec son poste, éventuellement combinés (un ordre associé au type de présence `0081` est la combinaison habituelle). « Jobcode » est le mot courant pour la même chose ; « projet » est celui de l'application multiprojet. [Jobcodes et codes](/sap-fiori-timesheet-mcp/fr/reference/jobcodes/) liste les champs et la syntaxe.

Un **favori** est un élément d'imputation enregistré dans SAP sous un nom, avec des heures par défaut. C'est un raccourci pour vous comme pour l'assistant : « impute jeudi avec mon favori Holiday » ne demande aucun code.

## Jours ouvrés, heures théoriques, périodes

Le calendrier de travail de SAP indique, pour chaque jour, s'il est ouvré et combien d'**heures théoriques** il compte (8 h pour une journée normale). Un jour est **rempli** quand ses heures imputées atteignent les heures théoriques ; l'écart correspond à ce que l'outil appelle les **heures manquantes**. Les plages écrites `a..b` ne couvrent que les jours ouvrés.

Les jours appartiennent à des **périodes**. Une période ouverte (`YACTION`) accepte les écritures ; une période clôturée (`PER_CLOSED`, en général le mois précédent une fois la paie passée) est en lecture seule, et toute écriture y est refusée.

## Libération et approbation

Une entrée enregistrée peut être *libérée* (envoyée pour approbation), puis *approuvée*. Les applications libèrent à l'enregistrement, et l'outil fait de même (`--no-release` / `release: false` omet l'indicateur). Sur les profils configurés pour approuver directement, comme celui de BearingPoint, une entrée est approuvée dès qu'elle est enregistrée, et l'indicateur de libération ne change rien de visible. Les statuts que vous verrez sont listés dans [Jobcodes et codes](/sap-fiori-timesheet-mcp/fr/reference/jobcodes/#statuts-que-vous-verrez).

## Fill, set, fill-open, balance

Les opérations d'écriture se distinguent par ce qu'elles font des entrées existantes, et mieux vaut ne pas les confondre :

| Opération | Entrées existantes du jour | Heures |
| --- | --- | --- |
| `fill` | conservées ; la nouvelle entrée s'y ajoute | celles indiquées (ou celles du favori, sinon 8) |
| `set` | supprimées d'abord | celles indiquées |
| `fill-open` | conservées | exactement les heures manquantes du jour, éventuellement plafonnées |
| staffing `--apply` | conservées ; seuls les jours auxquels il manque encore les heures planifiées reçoivent une entrée | celles du plan |
| `mp allocate` / `plan` | celles des autres projets conservées ; la cellule de ce projet est remplacée | celles indiquées |
| `mp balance` | **celles des autres projets effacées** sur les jours de la plage | calculées à partir des parts et des heures théoriques |

Toute opération qui touche plusieurs jours dispose d'une simulation, et la simulation suit exactement le même chemin de code, l'écriture en moins.

## Le plan de staffing

Certaines organisations planifient le staffing dans un système distinct (MDS). Le bouton **Retrieve staffing** de l'application de feuille de temps standard charge ce plan sous forme d'entrées *Planned*, que vous soumettez ensuite. L'outil lit le plan (`std staffing`) et l'impute (`--apply`) en deux étapes explicites, en sautant les jours clôturés, déjà remplis, ou auxquels il manque moins d'heures que prévu.
