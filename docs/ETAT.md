# État d'Ambrea – point d'entrée de chaque session

*Mis à jour à chaque fin d'étape (une ligne par champ, pas de récit). Toute conversation, dans le chat ou dans Claude Code, commence par lire ce fichier, et seulement ensuite les documents dont elle a besoin.*

| Champ | Valeur |
|---|---|
| Mise à jour | 21/12/2026, 11 h 30 : étiquette `cdc-v0.7` posée ; lot 2.0.0-beta.5 « stockage » développé (D-62 à D-65), migration Supabase en attente d'accord. 10 h 20 : 2.0.0-beta.4 en ligne (PR #48), contrôle de mise en ligne OK. 10 h : D-61, code par e-mail masqué ; PR #48 prête à fusionner. 9 h 40 : lot 2.0.0-beta.4 développé (étapes 1 à 3), PR à intégrer. 8 h 15 : lancement du lot 2.0.0-beta.4 « compte » (D-55, D-57). 0 h 55 : 2.0.0-beta.3 en ligne (correctif A-v200b2-01, 02, PR #46) ; D-57 (ordre des lots, fichier d'origine, recette groupée). 0 h 35 : décisions D-54 (stockage B + C), D-55 (Google + lien par e-mail), D-56 (pas de domaine pour l'instant) prises avec Richard ; EV-86 à 89 au registre. 0 h 15 : fiche EXP-1 de Richard reçue et triée (projet claude.ai : `claude/tests/retours/rapport-2026-12-21-EXP-1.md` ; EV-74 à 85 au registre) ; fiche de recette : envoi par Gmail. Avant : 20/12, 23 h, fin de l'expérimentation « autonomie » (D-47) |
| Version en ligne | **2.0.0-beta.4** – https://richardburguin-sketch.github.io/ambrea/ : page d'accueil de présentation, connexion Google obligatoire (D-53), albums gardés en ligne (D-52), HEIC (0.8), simplicité (0.9) |
| Correctif en cours | Aucun (A-v200b2-01, 02 livrés en 2.0.0-beta.3, PR #46 : à vérifier dans la fiche de recette commune aux lots beta.4 et beta.5) |
| Jalon en cours | **Lot 2.0.0-beta.5 « stockage »** (D-54, D-57, D-62 à D-65 ; EV-85, EV-88) : étapes 1 à 3 faites le 21/12 (campagne `docs/tests/campagne-TF-B5.md`, branche `feat/2.0.0-beta.5-stockage`). Avant fusion : **migration Supabase** `supabase/migrations/20261221090000_album_photos_storage.sql` (table `album_photos`, seau privé `album-photos`, règles par compte) à appliquer avec l'accord de Richard. 2.0.0-beta.4 en ligne ; recette commune des deux lots ensuite |
| En attente aussi | D-45, D-46, D-47, D-50 validées par Richard ; **D-48, D-51, D-53 en hésitation** (D-52 remplacée en partie par D-54) ; HEIC non recetté (pas d'iPhone) ; ancien secret OAuth à désactiver (facultatif) ; session de test à ouvrir une fois sur le Chrome du S20 |
| Clôtures | J2, J3, J4 clos le 15/12 ; expérimentation : rapport du 20/12 (étapes 7 et 8 groupées) |
| Décisions récentes | D-45 à D-53 (19-20/12) : nom d'album 60 car., « Enregistré. », D-47 expérimentation, HEIC libheif, placement au tiers haut, export par intention, service en ligne (Supabase), **D-53 accueil et connexion obligatoire** ; 21/12 : **D-54 stockage B + C** (photos d'album copiées chez Ambrea, sources cloud), D-55 connexion Google + e-mail, D-56 pas de domaine ; avant : D-17 à D-44 (voir cahier des charges) |
| Bibliothèques de référence | Smartphone de la testeuse (D-17) ; `/media/richard/Lab/Photos` (disque externe « Lab », l'ancien `D:\Photos`), 6 994 photos ; S25 FE de Richard pour la RM |
| Téléphone du banc (D-36) | SM-G781B (Galaxy S20 FE 5G), Android 13 ; **largeur CSS 360 px** ; Chrome **159.0.8154.81** (mis à jour le 15/12 ; 111 d'usine) ; compte Google de test `ambrea.recette@gmail.com` (D-37), compte personnel de Richard retiré ; écran toujours allumé sur USB ; corpus de **11 photos** JPEG (30 Mo) dans `~/ambrea-lab/corpus-s20/`, empreintes `~/ambrea-lab/corpus-s20.sha256`. Contrôle 0.7.8 du 15/12 OK (ouverture, version, navigation, aucun débordement à 360 px, Retour) ; grand texte à refaire avec le réglage de Chrome |
| Recette utilisatrice (EV-49, D-37) | Fiche cliquable : artefact « Fiche de test Ambrea » (https://claude.ai/artifact/5voATTXVXzQ6v76mVeqE4o), données de campagne dans le bloc `CAMP` ; réponses par mail à **`ambrea.recette@gmail.com`** (format « ambrea-fiche v1 ») ; tâche planifiée « Relève des retours de recette Ambrea » chaque matin à 7 h 51 (seule expéditrice lue : la testeuse ; aucun envoi) ; propositions dans `claude/tests/retours/` du projet claude.ai ; libellés « Ambrea/Recette », « …/Traité » et « Ambrea/Archives ». Connecteur Gmail de Claude relié à ambrea.recette. Mails à la testeuse : depuis ambrea.recette, chacun montré à Richard et envoyé seulement après son accord |
| Tests automatiques | 265 (173 unitaires et composants, 92 E2E) |
| Harnais | v1.8 – `docs/harnais-de-pratiques.md` (v1.8 : recette d'abord D-26, fiche cliquable EV-49, S20 dédié D-36, boîte de recette D-37 ; v1.7 : re-recette d'un correctif dans la foulée ; v1.6 : banc de recette Linux, § 3 quinquies) |
| Source de vérité | Ce dépôt (`docs/`). Drive `Ambrea` et projet Claude = copies de lecture, rafraîchies à chaque clôture de jalon |

## Prochaine action

1. **Intégrer 2.0.0-beta.5** : appliquer la migration Supabase (accord de Richard), CI verte, relecture hors contexte, fusion, contrôle de mise en ligne.
2. **Fiche de recette commune** aux lots 2.0.0-beta.4 et 2.0.0-beta.5 (TF-B4 et TF-B5, cas 👤), envoyée à Richard.
3. **Brainstorming export** (TRAJECTOIRE). Toujours en hésitation : D-48, D-51, D-53.
4. Banc : compte de test connecté sur le S20, contrôle S20 à adapter (17 points derrière la connexion).

## Où trouver quoi

| Besoin | Fichier |
|---|---|
| Façon de travailler | `docs/harnais-de-pratiques.md` |
| Versions, jalons, registre des évolutions | `docs/TRAJECTOIRE.md` |
| Besoin, décisions (D-xx) | `docs/cahier-des-charges.md` |
| Tests automatisés | `docs/plan-de-tests.md` |
| Tests fonctionnels, recette, rapports | `docs/tests/` (README, campagnes J0 à J3 dans `tests-fonctionnels.md`, puis un fichier par campagne ; `recette-utilisateur.md` ; `rapports/`) |
| Profils d'export imprimeur | `docs/export-profils.md` |
| Marque, design system | `docs/design-system.md` |
