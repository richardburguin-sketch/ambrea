# État d'Ambrea – point d'entrée de chaque session

*Mis à jour à chaque fin d'étape (une ligne par champ, pas de récit). Toute conversation, dans le chat ou dans Claude Code, commence par lire ce fichier, et seulement ensuite les documents dont elle a besoin.*

| Champ | Valeur |
|---|---|
| Mise à jour | 23/12/2026, 0 h 15 : lot 2.0.0-beta.20 à beta.22 en ligne et recetté sur le S20 ; fiche B22 publiée, Richard la fera plus tard ; aucun développement en cours. Historique : `docs/TRAJECTOIRE.md` et `docs/tests/rapports/` |
| Version en ligne | **2.0.0-beta.22** (PR #73 à #75, 22/12, version affichée vérifiée sur le S20) – https://richardburguin-sketch.github.io/ambrea/ : accueil allégé (D-88), connexion Google obligatoire (D-53), albums gardés en ligne (D-52), HEIC (0.8), simplicité (0.9) |
| Correctif en cours | Aucun à coder. **A-B19-01** (majeure, photos d'un dossier du téléphone absentes du PC) : corrigée en beta.20, cause confirmée par Richard, mais **pas encore prouvée sur un vrai téléphone** (fiche B22, mission 2, TF-B20-08). Ouvertes, mineures : A-B20-01 à 03, A-B13-01, A-B18-03 |
| Jalon en cours | Lot beta.20 à beta.22 : étapes 1 à 6 faites (rapport `rapport-2026-12-22-B20-B22.md`) ; reste la fiche B22 de Richard, puis la clôture |
| En attente aussi | D-45, D-46, D-47, D-50 validées par Richard ; hésitations closes : D-48 validée (D-68), D-51 reprise par l'export en pas à pas (D-98), D-53 par les textes D-66 ; D-52 remplacée en partie par D-54 ; HEIC non recetté (pas d'iPhone) ; ancien secret OAuth à désactiver (facultatif) |
| Clôtures | 2.0.0-beta.12 à beta.18 : rapports B12-B15 et B16-B18 du 22/12 ; 2.0.0-beta.11 : rapport B11 du 22/12 ; J2, J3, J4 clos le 15/12 ; expérimentation : rapport du 20/12 (étapes 7 et 8 groupées) |
| Décisions récentes | 22/12, soir : **D-103** copie en attente sur l'appareil jusqu'à l'envoi, **D-104** demander l'action là où l'on agit, **D-105** écran d'ajout retouché, ajout dès la création, photo au dos ; 22/12 : D-92 à D-96 (clouds des utilisateurs), D-98 à D-102 (export en pas à pas, 30 jours, lots, dos du livre) ; **D-86 petite beta.11 après recette**, D-87 texte « Retrouver » exact, D-88 accueil allégé ; 21/12, 12 h 20 : **D-75 originaux dans le cloud de l'utilisateur** (revient en partie sur D-54), D-76 rangement après confirmation (modifiera la règle 1), D-77 marque blanche en cible, D-78 IA de l'utilisateur, D-79 vraie entreprise agentique, D-80 connexions ensemble, D-81 MVP 3 (2.5), **D-82 entreprise en V3, tests en famille d'ici là** ; D-45 à D-53 (19-20/12) : nom d'album 60 car., « Enregistré. », D-47 expérimentation, HEIC libheif, placement au tiers haut, export par intention, service en ligne (Supabase), **D-53 accueil et connexion obligatoire** ; 21/12 : **D-54 stockage B + C** (photos d'album copiées chez Ambrea, sources cloud), D-55 connexion Google + e-mail, D-56 pas de domaine ; avant : D-17 à D-44 (voir cahier des charges) |
| Bibliothèques de référence | Smartphone de la testeuse (D-17) ; `/media/richard/Lab/Photos` (disque externe « Lab », l'ancien `D:\Photos`), 6 994 photos ; S25 FE de Richard pour la RM |
| Téléphone du banc (D-36) | SM-G781B (Galaxy S20 FE 5G), Android 13 ; **largeur CSS 360 px** ; Chrome **159.0.8154.81** (mis à jour le 15/12 ; 111 d'usine) ; compte Google de test `ambrea.recette@gmail.com` (D-37), compte personnel de Richard retiré ; écran toujours allumé sur USB ; corpus de **11 photos** JPEG (30 Mo) dans `~/ambrea-lab/corpus-s20/`, empreintes `~/ambrea-lab/corpus-s20.sha256`. Contrôle 0.7.8 du 15/12 OK (ouverture, version, navigation, aucun débordement à 360 px, Retour) ; grand texte à refaire avec le réglage de Chrome |
| Recette utilisatrice (EV-49, D-37) | Fiche cliquable : artefact « Fiche de test Ambrea » (https://claude.ai/artifact/5voATTXVXzQ6v76mVeqE4o), données de campagne dans le bloc `CAMP` ; réponses par mail à **`ambrea.recette@gmail.com`** (format « ambrea-fiche v1 ») ; tâche planifiée « Relève des retours de recette Ambrea » chaque matin à 7 h 51 (expéditeurs lus : la testeuse et, depuis le 21/12, Richard ; objet commençant par « [Ambrea] Fiche » ; aucun envoi) ; propositions dans `claude/tests/retours/` du projet claude.ai ; libellés « Ambrea/Recette », « …/Traité » et « Ambrea/Archives ». Connecteur Gmail de Claude relié à ambrea.recette. Mails à la testeuse : depuis ambrea.recette, chacun montré à Richard et envoyé seulement après son accord |
| Tests automatiques | 237 unitaires et composants, plus les E2E sur 4 formats (CI verte sur les PR #73 à #75) |
| Harnais | v1.10 – `docs/harnais-de-pratiques.md` (v1.10 : jalons par lots, § 1 bis ; v1.9 : cas « deux onglets », nettoyage du compte de test ; v1.8 : recette d'abord D-26, fiche cliquable EV-49, S20 dédié D-36, boîte de recette D-37 ; v1.7 : re-recette d'un correctif dans la foulée ; v1.6 : banc de recette Linux, § 3 quinquies) |
| Source de vérité | Ce dépôt (`docs/`). Drive `Ambrea` et projet Claude = copies de lecture, rafraîchies à chaque clôture de jalon |

## Prochaine action

1. **Fiche B22** : quand Richard dit l'avoir envoyée, la lire dans la boîte `ambrea.recette@gmail.com` (recherche `subject:Ambrea "Fiche B22"` ; la relève du matin la prend aussi si son objet commence par « [Ambrea] Fiche »), compléter le rapport B20-B22, corriger si besoin, puis clore le lot. Elle remplace la fiche B19.
2. **À arbitrer avec Richard** : EV-127 et EV-128 (livres Saal), EV-132 (photo sur une double page), EV-133 (cas « dossier du téléphone puis rechargement » à chaque recette touchant aux photos).
3. **Cadrage de Google Drive** (EV-98, avec EV-86), selon D-92 à D-96 : pas de reprise des copies déjà chez Ambrea ; leur suppression se fait à ce moment-là, avec l'accord de Richard.
4. Ensuite : EV-102, EV-19, A-B13-01, A-B20-01 à 03 ; essai réel d'une couverture 19 × 19 chez Saal.

## Où trouver quoi

| Besoin | Fichier |
|---|---|
| Façon de travailler | `docs/harnais-de-pratiques.md` |
| Versions, jalons, registre des évolutions | `docs/TRAJECTOIRE.md` |
| Besoin, décisions (D-xx) | `docs/cahier-des-charges.md` |
| Tests automatisés | `docs/plan-de-tests.md` |
| Tests fonctionnels, recette, rapports | `docs/tests/` (README, campagnes J0 à J3 dans `tests-fonctionnels.md`, puis un fichier par campagne ; `recette-utilisateur.md` ; `rapports/`) |
| Profils d'export imprimeur | `docs/export-profils.md` |
| Marque, design system | `docs/plateforme-de-marque.md`, `docs/design-system.md` |
