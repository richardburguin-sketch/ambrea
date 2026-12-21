# État d'Ambrea – point d'entrée de chaque session

*Mis à jour à chaque fin d'étape (une ligne par champ, pas de récit). Toute conversation, dans le chat ou dans Claude Code, commence par lire ce fichier, et seulement ensuite les documents dont elle a besoin.*

| Champ | Valeur |
|---|---|
| Mise à jour | 21/12/2026, 18 h : retours de Richard intégrés (D-83 partage et mise en commun en V1, D-84 carnet d'adresses en V3, D-85 catalogue de fonds maison ; EV-114, EV-115, EV-41 précisée) ; correctif 2.0.0-beta.8 développé (A-v200b7-01 liste des photos sur téléphone, A-v200b7-02 ✓ du titre de couverture), PR à fusionner. 12 h 20 : pistes de trajectoire de Richard intégrées (D-75 à D-82, EV-98 à EV-113 ; MVP 3 « clouds et connexions » en 2.5, V3 « Ambrea entreprise » en 5.0, tests en famille jusque-là ; `docs/pistes-trajectoire-2026-12-21.md`), aucun développement lancé. 12 h : migration `albums_erase` appliquée (accord de Richard), 2.0.0-beta.7 en ligne (PR #54), contrôle de mise en ligne OK (« Supprimer définitivement » proposé pour les 4 albums du 20/12). 11 h 50 : D-73 (supprimer définitivement, revient sur D-43) et D-74 (espace gestionnaire V1 puis V2, EV-95, EV-96) ; 2.0.0-beta.7 développée, migration en attente d'accord. 11 h 20 : migration `feedback_captures` appliquée (accord de Richard), 2.0.0-beta.6 en ligne (PR #52), contrôle de mise en ligne OK (« Albums supprimés » liste les 4 albums du 20/12). Plus tôt : retours EXP-1 intégrés (D-66 à D-69, EV-92 à EV-94) ; lot 2.0.0-beta.6 « finitions » développé (D-70 à D-72), migration des captures en attente d'accord. 10 h 05 : migration Supabase `album_photos_storage` appliquée (accord de Richard), 2.0.0-beta.5 en ligne (PR #50), contrôle de mise en ligne OK, premiers envois des photos d'albums constatés. Plus tôt : étiquette `cdc-v0.7` posée ; lot 2.0.0-beta.5 « stockage » développé (D-62 à D-65), migration Supabase en attente d'accord. 10 h 20 : 2.0.0-beta.4 en ligne (PR #48), contrôle de mise en ligne OK. 10 h : D-61, code par e-mail masqué ; PR #48 prête à fusionner. 9 h 40 : lot 2.0.0-beta.4 développé (étapes 1 à 3), PR à intégrer. 8 h 15 : lancement du lot 2.0.0-beta.4 « compte » (D-55, D-57). 0 h 55 : 2.0.0-beta.3 en ligne (correctif A-v200b2-01, 02, PR #46) ; D-57 (ordre des lots, fichier d'origine, recette groupée). 0 h 35 : décisions D-54 (stockage B + C), D-55 (Google + lien par e-mail), D-56 (pas de domaine pour l'instant) prises avec Richard ; EV-86 à 89 au registre. 0 h 15 : fiche EXP-1 de Richard reçue et triée (projet claude.ai : `claude/tests/retours/rapport-2026-12-21-EXP-1.md` ; EV-74 à 85 au registre) ; fiche de recette : envoi par Gmail. Avant : 20/12, 23 h, fin de l'expérimentation « autonomie » (D-47) |
| Version en ligne | **2.0.0-beta.7** – https://richardburguin-sketch.github.io/ambrea/ : page d'accueil de présentation, connexion Google obligatoire (D-53), albums gardés en ligne (D-52), HEIC (0.8), simplicité (0.9) |
| Correctif en cours | **A-v200b7-01, 02** (2.0.0-beta.8, branche `fix/A-v200b7-01`) : PR à fusionner puis contrôle de mise en ligne. A-v200b2-01, 02 livrés en 2.0.0-beta.3 (PR #46), à vérifier dans la recette groupée |
| Jalon en cours | **Versions 2.0.0-beta.4 à 2.0.0-beta.7** en ligne le 21/12 (PR #48, #50, #52, #54) ; étape 5 : recette groupée des versions 2.0.0-beta.3 à 2.0.0-beta.7 (D-69), avant tout nouveau lot |
| En attente aussi | D-45, D-46, D-47, D-50 validées par Richard ; **D-48, D-51, D-53 en hésitation** (D-52 remplacée en partie par D-54) ; HEIC non recetté (pas d'iPhone) ; ancien secret OAuth à désactiver (facultatif) ; session de test à ouvrir une fois sur le Chrome du S20 |
| Clôtures | J2, J3, J4 clos le 15/12 ; expérimentation : rapport du 20/12 (étapes 7 et 8 groupées) |
| Décisions récentes | 21/12, 12 h 20 : **D-75 originaux dans le cloud de l'utilisateur** (revient en partie sur D-54), D-76 rangement après confirmation (modifiera la règle 1), D-77 marque blanche en cible, D-78 IA de l'utilisateur, D-79 vraie entreprise agentique, D-80 connexions ensemble, D-81 MVP 3 (2.5), **D-82 entreprise en V3, tests en famille d'ici là** ; D-45 à D-53 (19-20/12) : nom d'album 60 car., « Enregistré. », D-47 expérimentation, HEIC libheif, placement au tiers haut, export par intention, service en ligne (Supabase), **D-53 accueil et connexion obligatoire** ; 21/12 : **D-54 stockage B + C** (photos d'album copiées chez Ambrea, sources cloud), D-55 connexion Google + e-mail, D-56 pas de domaine ; avant : D-17 à D-44 (voir cahier des charges) |
| Bibliothèques de référence | Smartphone de la testeuse (D-17) ; `/media/richard/Lab/Photos` (disque externe « Lab », l'ancien `D:\Photos`), 6 994 photos ; S25 FE de Richard pour la RM |
| Téléphone du banc (D-36) | SM-G781B (Galaxy S20 FE 5G), Android 13 ; **largeur CSS 360 px** ; Chrome **159.0.8154.81** (mis à jour le 15/12 ; 111 d'usine) ; compte Google de test `ambrea.recette@gmail.com` (D-37), compte personnel de Richard retiré ; écran toujours allumé sur USB ; corpus de **11 photos** JPEG (30 Mo) dans `~/ambrea-lab/corpus-s20/`, empreintes `~/ambrea-lab/corpus-s20.sha256`. Contrôle 0.7.8 du 15/12 OK (ouverture, version, navigation, aucun débordement à 360 px, Retour) ; grand texte à refaire avec le réglage de Chrome |
| Recette utilisatrice (EV-49, D-37) | Fiche cliquable : artefact « Fiche de test Ambrea » (https://claude.ai/artifact/5voATTXVXzQ6v76mVeqE4o), données de campagne dans le bloc `CAMP` ; réponses par mail à **`ambrea.recette@gmail.com`** (format « ambrea-fiche v1 ») ; tâche planifiée « Relève des retours de recette Ambrea » chaque matin à 7 h 51 (seule expéditrice lue : la testeuse ; aucun envoi) ; propositions dans `claude/tests/retours/` du projet claude.ai ; libellés « Ambrea/Recette », « …/Traité » et « Ambrea/Archives ». Connecteur Gmail de Claude relié à ambrea.recette. Mails à la testeuse : depuis ambrea.recette, chacun montré à Richard et envoyé seulement après son accord |
| Tests automatiques | 278 (178 unitaires et composants, 100 E2E) |
| Harnais | v1.8 – `docs/harnais-de-pratiques.md` (v1.8 : recette d'abord D-26, fiche cliquable EV-49, S20 dédié D-36, boîte de recette D-37 ; v1.7 : re-recette d'un correctif dans la foulée ; v1.6 : banc de recette Linux, § 3 quinquies) |
| Source de vérité | Ce dépôt (`docs/`). Drive `Ambrea` et projet Claude = copies de lecture, rafraîchies à chaque clôture de jalon |

## Prochaine action

0. Fusionner la PR du correctif 2.0.0-beta.8, contrôle de mise en ligne.
1. **Recette groupée** des versions 2.0.0-beta.3 à 2.0.0-beta.8 (A-v200b7-01, 02 en plus) (TF-B4 à TF-B7, cas 👤), fiche commune envoyée à Richard (skill `ambrea-recette`), avant tout nouveau lot (D-69) : **prochaine conversation**.
2. **Séance de travail « export »** (D-67) : support de 3 pistes à préparer, puis EV-93.
3. Cadrage de D-75 sur Google Drive (EV-98, avec EV-86) : originaux dans le Drive, reprise des copies de la beta.5.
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
