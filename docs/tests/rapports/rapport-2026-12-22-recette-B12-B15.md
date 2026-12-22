# Rapport – Recette groupée des 2.0.0-beta.12 à beta.15 (TF-B12 à TF-B15)

*22/12/2026, version en ligne 2.0.0-beta.15 (PR #63, #65, #66, #67). Claude : PC (Chrome 159, deux onglets) et S20 du banc (360 px), compte `ambrea.recette`, contrôles dans Supabase. Richard : fiche B12 reçue le 22/12 à 12 h 55 environ ; fiche groupée B15 reçue à 15 h 47.*

**Verdict : aucune anomalie majeure, 1 mineure (A-B15-01), 1 hésitation (déplacer les pages sur téléphone).** Un cas de la fiche est resté sans réponse : changer le format, vérifié sur le banc seulement.

| ID | Statut | Constat |
|---|---|---|
| TF-B12-01 à 06 | OK | `[auto]` : CI verte ; déploiement contrôlé |
| TF-B12-07 deux onglets, album créé sur le S20 | OK | « Recette B15 » créé, rempli, mis en page puis changé de format sur le S20 : présent et à jour dans les 2 onglets du PC et en ligne. Sa suppression depuis un onglet a bien gagné l'autre appareil |
| TF-B12-08, TF-B13-07 S20, conditions réelles | OK | 13 contrôles sur 13 |
| TF-B12-09 disque Lab | OK | Fiche B12 : 5 / 5 |
| TF-B13-01 à 05 | OK | `[auto]` |
| TF-B13-06, TF-B15-06 deux onglets, album du S20 | OK | Voir TF-B12-07 ; aucun verrou retenu une fois la sauvegarde finie. L'envoi unique de chaque photo est vérifié par E2E-B15-01 seulement : les photos du S20 étaient déjà en ligne |
| Page « Mon compte » sur le S20 et le PC | OK | Trois blocs, aucun débordement à 130 % et 150 %, touche Retour : ferme la fenêtre puis quitte la page |
| TF-B14-01 à 04 | OK | `[auto]` |
| TF-B14-05 gestes sur le S20 | OK | Un seul champ à la création ; 3 coups de cœur retrouvés par date et ajoutés ; bibliothèque entière ensuite ; double page descendue ; format paysage, photos gardées |
| TF-B15-01 à 05 | OK | `[auto]` |
| Journal réseau | OK | Deux hôtes seulement : le site et Supabase |
| TF-B13-08 « Mon compte » (Richard) | OK | Tout trouvé sans chercher, libellés compris ; 4 / 5 |
| TF-B14-06 créer un album sur téléphone (Richard) | OK avec réserves | Coups de cœur : OK, mais mois coupé (A-B15-01). « Monter / Descendre » : hésitation (EV-124). Format : sans réponse. 3 / 5 |
| TF-B13-01 clé USB (Richard) | OK | Photo ajoutée, ✓ du nuage, bonne photo une fois la clé débranchée ; 5 / 5 |

## Anomalies

A-B15-01, mineure : sur téléphone, le champ du mois est coupé (« décembre 202 »). A-B12-04 (majeure, photo d'une autre clé) avait été trouvée par une question de Richard sur la fiche B12 et corrigée en beta.13. A-B13-01 (mineure, retour dans l'éditeur) reste à arbitrer.

## Indicateurs

- Anomalies trouvées en recette : 1, dont 0 majeure.
- Tests automatiques : 227 unitaires et composants, plus les E2E (188 cas répertoriés sur 4 formats).
- Note de la fiche B12 : 5 / 5 (cible ≥ 4). Fiche B15 : 4,0 / 5 (4, 3, 5) ; la création d'album, à 3 / 5, est sous la cible.

## Demandes de Richard (au registre)

EV-122 (tout restaurer, tout supprimer, durée de garde), EV-123 (écran d'ajout de photos), EV-124 (déplacer les pages), EV-125 (4e de couverture), EV-126 (logo Google).

## Nettoyage

- Compte de test : albums « Recette B15 » et « Recette B10 nuage » supprimés (récupérables) ; reste l'album de référence « Recette B8 ». Les 3 coups de cœur posés pour l'essai sont retirés.
- Rien n'a été touché sur le compte personnel ni sur le disque Lab.
