# État d'Ambrea – point d'entrée de chaque session

*Mis à jour à chaque fin d'étape (une ligne par champ, pas de récit). Toute conversation, dans le chat ou dans Claude Code, commence par lire ce fichier, et seulement ensuite les documents dont elle a besoin.*

| Champ | Valeur |
|---|---|
| Mise à jour | 21/12/2026, 0 h 55 : 2.0.0-beta.3 en ligne (correctif A-v200b2-01, 02, PR #46) ; D-57 (ordre des lots, fichier d'origine, recette groupée). 0 h 35 : décisions D-54 (stockage B + C), D-55 (Google + lien par e-mail), D-56 (pas de domaine pour l'instant) prises avec Richard ; EV-86 à 89 au registre. 0 h 15 : fiche EXP-1 de Richard reçue et triée (projet claude.ai : `claude/tests/retours/rapport-2026-12-21-EXP-1.md` ; EV-74 à 85 au registre) ; fiche de recette : envoi par Gmail. Avant : 20/12, 23 h, fin de l'expérimentation « autonomie » (D-47) |
| Version en ligne | **2.0.0-beta.3** – https://richardburguin-sketch.github.io/ambrea/ : page d'accueil de présentation, connexion Google obligatoire (D-53), albums gardés en ligne (D-52), HEIC (0.8), simplicité (0.9) |
| Correctif en cours | **A-v200b2-01, 02** (2.0.0-beta.3) : les 4 albums « supprimés » l'ont été à la main sur le téléphone (M2-E4, journaux Supabase), rien n'est perdu par la synchronisation ; vraie cause des KO : le PC ne relisait pas les albums en ligne tant qu'il restait ouvert, et l'éditeur ouvert écrasait la version plus récente. Correctif : relecture au retour sur Ambrea et toutes les minutes, éditeur qui prend la version plus récente |
| Jalon en cours | **Retours de la fiche EXP-1** (20/12 : M1 4/5, M2 utilité 5/5, M3 4/5, export 3/5, confiance 4/5 ; 2 KO de synchronisation) : D-54 à D-56 prises le 21/12 ; correctifs de synchronisation d'abord |
| En attente aussi | D-45, D-46, D-47, D-50 validées par Richard ; **D-48, D-51, D-53 en hésitation** (D-52 remplacée en partie par D-54) ; HEIC non recetté (pas d'iPhone) ; ancien secret OAuth à désactiver (facultatif) ; session de test à ouvrir une fois sur le Chrome du S20 |
| Clôtures | J2, J3, J4 clos le 15/12 ; expérimentation : rapport du 20/12 (étapes 7 et 8 groupées) |
| Décisions récentes | D-45 à D-53 (19-20/12) : nom d'album 60 car., « Enregistré. », D-47 expérimentation, HEIC libheif, placement au tiers haut, export par intention, service en ligne (Supabase), **D-53 accueil et connexion obligatoire** ; 21/12 : **D-54 stockage B + C** (photos d'album copiées chez Ambrea, sources cloud), D-55 connexion Google + e-mail, D-56 pas de domaine ; avant : D-17 à D-44 (voir cahier des charges) |
| Bibliothèques de référence | Smartphone de la testeuse (D-17) ; `/media/richard/Lab/Photos` (disque externe « Lab », l'ancien `D:\Photos`), 6 994 photos ; S25 FE de Richard pour la RM |
| Téléphone du banc (D-36) | SM-G781B (Galaxy S20 FE 5G), Android 13 ; **largeur CSS 360 px** ; Chrome **159.0.8154.81** (mis à jour le 15/12 ; 111 d'usine) ; compte Google de test `ambrea.recette@gmail.com` (D-37), compte personnel de Richard retiré ; écran toujours allumé sur USB ; corpus de **11 photos** JPEG (30 Mo) dans `~/ambrea-lab/corpus-s20/`, empreintes `~/ambrea-lab/corpus-s20.sha256`. Contrôle 0.7.8 du 15/12 OK (ouverture, version, navigation, aucun débordement à 360 px, Retour) ; grand texte à refaire avec le réglage de Chrome |
| Recette utilisatrice (EV-49, D-37) | Fiche cliquable : artefact « Fiche de test Ambrea » (https://claude.ai/artifact/5voATTXVXzQ6v76mVeqE4o), données de campagne dans le bloc `CAMP` ; réponses par mail à **`ambrea.recette@gmail.com`** (format « ambrea-fiche v1 ») ; tâche planifiée « Relève des retours de recette Ambrea » chaque matin à 7 h 51 (seule expéditrice lue : la testeuse ; aucun envoi) ; propositions dans `claude/tests/retours/` du projet claude.ai ; libellés « Ambrea/Recette », « …/Traité » et « Ambrea/Archives ». Connecteur Gmail de Claude relié à ambrea.recette. Mails à la testeuse : depuis ambrea.recette, chacun montré à Richard et envoyé seulement après son accord |
| Tests automatiques | 240 (163 unitaires et composants, 77 E2E) |
| Harnais | v1.8 – `docs/harnais-de-pratiques.md` (v1.8 : recette d'abord D-26, fiche cliquable EV-49, S20 dédié D-36, boîte de recette D-37 ; v1.7 : re-recette d'un correctif dans la foulée ; v1.6 : banc de recette Linux, § 3 quinquies) |
| Source de vérité | Ce dépôt (`docs/`). Drive `Ambrea` et projet Claude = copies de lecture, rafraîchies à chaque clôture de jalon |

## Prochaine action

1. **Lot 2.0.0-beta.4 « compte »** (`/jalon`, D-55, D-57) : un seul bouton « Se connecter » (Google + lien par e-mail, EV-75), accueil masqué une fois connecté (EV-76), « Mettre à jour maintenant » retiré et symbole de sauvegarde (EV-77, 78), sauvegardes manuelles dans « Mon compte » (EV-79), bouton ✓ des légendes (EV-81), avis simplifié (EV-83).
2. **Lot 2.0.0-beta.5 « stockage »** (D-54, D-57) : photos des albums en fichier d'origine chez Ambrea (EV-85), politique de confidentialité et textes de l'accueil (EV-88). Fiche de recette commune aux deux lots.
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
