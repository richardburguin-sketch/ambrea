# État d'Ambrea – point d'entrée de chaque session

*Mis à jour à chaque fin d'étape (une ligne par champ, pas de récit). Toute conversation, dans le chat ou dans Claude Code, commence par lire ce fichier, et seulement ensuite les documents dont elle a besoin.*

| Champ | Valeur |
|---|---|
| Mise à jour | 20/12/2026, 23 h : fin de l'expérimentation « autonomie » (D-47) ; rapport `docs/tests/rapports/rapport-2026-12-20-experimentation-autonomie.md` |
| Version en ligne | **2.0.0-beta.2** – https://richardburguin-sketch.github.io/ambrea/ : page d'accueil de présentation, connexion Google obligatoire (D-53), albums gardés en ligne (D-52), HEIC (0.8), simplicité (0.9) |
| Correctif en cours | Aucun |
| Jalon en cours | **Recette groupée de Richard** (fiche « Fiche de recette Ambrea – expérimentation », 6 missions, couvre 0.7.10 à 2.0.0-beta.2) ; jalons J3.5 à MVP-1 clos techniquement, à clore après la fiche |
| En attente aussi | Décisions provisoires D-45, D-46, D-48 à D-52 et textes de l'accueil (D-53) : validation par Richard (mission 6) ; ancien secret OAuth à désactiver (facultatif) ; session de test à ouvrir une fois sur le Chrome du S20 (contrôle S20 limité à l'accueil depuis D-53) |
| Clôtures | J2, J3, J4 clos le 15/12 ; expérimentation : rapport du 20/12 (étapes 7 et 8 groupées) |
| Décisions récentes | D-45 à D-53 (19-20/12) : nom d'album 60 car., « Enregistré. », D-47 expérimentation, HEIC libheif, placement au tiers haut, export par intention, service en ligne (Supabase), **D-53 accueil et connexion obligatoire** ; avant : D-17 à D-44 (voir cahier des charges) |
| Bibliothèques de référence | Smartphone de la testeuse (D-17) ; `/media/richard/Lab/Photos` (disque externe « Lab », l'ancien `D:\Photos`), 6 994 photos ; S25 FE de Richard pour la RM |
| Téléphone du banc (D-36) | SM-G781B (Galaxy S20 FE 5G), Android 13 ; **largeur CSS 360 px** ; Chrome **159.0.8154.81** (mis à jour le 15/12 ; 111 d'usine) ; compte Google de test `ambrea.recette@gmail.com` (D-37), compte personnel de Richard retiré ; écran toujours allumé sur USB ; corpus de **11 photos** JPEG (30 Mo) dans `~/ambrea-lab/corpus-s20/`, empreintes `~/ambrea-lab/corpus-s20.sha256`. Contrôle 0.7.8 du 15/12 OK (ouverture, version, navigation, aucun débordement à 360 px, Retour) ; grand texte à refaire avec le réglage de Chrome |
| Recette utilisatrice (EV-49, D-37) | Fiche cliquable : artefact « Fiche de test Ambrea » (https://claude.ai/artifact/5voATTXVXzQ6v76mVeqE4o), données de campagne dans le bloc `CAMP` ; réponses par mail à **`ambrea.recette@gmail.com`** (format « ambrea-fiche v1 ») ; tâche planifiée « Relève des retours de recette Ambrea » chaque matin à 7 h 51 (seule expéditrice lue : la testeuse ; aucun envoi) ; propositions dans `claude/tests/retours/` du projet claude.ai ; libellés « Ambrea/Recette », « …/Traité » et « Ambrea/Archives ». Connecteur Gmail de Claude relié à ambrea.recette. Mails à la testeuse : depuis ambrea.recette, chacun montré à Richard et envoyé seulement après son accord |
| Tests automatiques | 240 (163 unitaires et composants, 77 E2E) |
| Harnais | v1.8 – `docs/harnais-de-pratiques.md` (v1.8 : recette d'abord D-26, fiche cliquable EV-49, S20 dédié D-36, boîte de recette D-37 ; v1.7 : re-recette d'un correctif dans la foulée ; v1.6 : banc de recette Linux, § 3 quinquies) |
| Source de vérité | Ce dépôt (`docs/`). Drive `Ambrea` et projet Claude = copies de lecture, rafraîchies à chaque clôture de jalon |

## Prochaine action

1. **Traiter la fiche de Richard** dès réception (« fiche envoyée ») : anomalies avec identifiant, test et correctif ; validation ou refus des décisions provisoires.
2. **Clore** les jalons de l'expérimentation (`/cloture`) et rafraîchir les copies (projet Claude, deck Trajectoire).
3. **MVP, suite** : Google Drive comme source de photos (clé API dans la variable GitHub `VITE_GOOGLE_API_KEY`, à brancher dans `deploy.yml`) ; EV-59 (restauration) ; EV-60 (synchronisation) ; 0.9.1 (EV-19, 28, 50, 51).
4. Banc : compte de test connecté sur le S20, puis contrôle S20 à adapter (17 points derrière la connexion).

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
