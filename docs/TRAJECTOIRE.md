# Trajectoire Ambrea

*v2.5 – 21/12/2026 (retours de Richard du 21/12 au soir : D-83 à D-85, EV-114, EV-115, EV-41 précisée ; correctif 2.0.0-beta.8, A-v200b7-01 et 02). v2.4 – 21/12/2026 (pistes de Richard : décisions D-75 à D-82, EV-98 à EV-113 ; nouvelles étapes MVP 3 « clouds et connexions » (2.5) et V3 « Ambrea entreprise » (5.0) ; tests en famille jusqu'à la V3 ; détail dans `docs/pistes-trajectoire-2026-12-21.md`). v2.3 – 21/12/2026 (MVP 2.0.0-beta.1 et beta.2 livrées, retours de la fiche EXP-1 : EV-72 à EV-85 ; décisions D-54 à D-56 : EV-86 à EV-89). v2.2 – 19/12/2026 (expérimentation « autonomie », D-47 ; 0.7.10). v2.1 – 17/12/2026 (analyse concurrentielle : D-40 à D-44, EV-55 à EV-71 ; IDEA-01 avancée en V1). v1.9 – 15/12/2026 (clôtures J2, J3 et J4 ; EV-20 livrée ; harnais v1.7). v1.8 : recettes J3.5 et J4 sur le banc, 0.7.6 à 0.7.8, D-25 Blurb au MVP, EV-32 à EV-42. Source de vérité du plan d'évolution. Mise à jour en quelques lignes à chaque décision ou clôture. Le deck « Ambrea – Trajectoire » (Drive `00 Pilotage`) n'est régénéré qu'à la clôture d'un jalon ou à la demande de Richard, à partir de ce fichier.*

## Grandes étapes

| Étape | Versions | Objectif | Contenu | État |
|---|---|---|---|---|
| POC | 0.1 → 1.0 | Prouver l'usage, 100 % local, **smartphone first** (D-17) | Bibliothèque, albums, mise en page, export PDF, photos iPhone (HEIC), personnalisation (polices, fonds, mode sombre), sans serveur | Livré jusqu'à 0.9 ; personnalisation et 1.0 (recette complète) non faites : le MVP a été avancé par l'expérimentation D-47 |
| MVP | 2.0 | Richard et sa femme au quotidien | Compte Google, sauvegarde en ligne (Supabase), Google Drive, plusieurs postes, menus « Mes albums » / « Partagés avec moi » ; pérennité des albums (D-41, EV-57, EV-58), pagination expliquée (EV-56), épreuve économique (EV-59) | **En cours** : 2.0.0-beta.2 en ligne (compte Google obligatoire, albums en ligne) ; à suivre : synchronisation, stockage des photos (D-54), simplicité du compte |
| MVP 3 | 2.5 | Famille proche : clouds et connexions (D-81) | Domaine et e-mails (EV-74, EV-90) ; Facebook, Microsoft et Apple ensemble avec le compte multi-connecté (D-80 : EV-89, EV-100, EV-101, EV-103) ; OneDrive et Dropbox comme sources et lieux de rangement des originaux (D-75 : EV-87, EV-98) | Planifiée, après la clôture du MVP 2.0 |
| V1 | 3.0 | Ouverture à la famille | Partage album par album (lecteur / co-auteur), invitations, liseuse et diaporama, Google Photos, regroupement par événement, doublons et rafales, livre de l'année, corbeille. Idées IDEA-03, 06, 11 ; création automatique par intention avec le Livre de l'année (IDEA-01 avancée, D-42, EV-64) ; relecture par un proche et orthographe (D-40, EV-60, EV-63) ; mise en commun des photos dans un album partagé (D-83, EV-114) ; exemplaires grands-parents (EV-61) ; dates imprimées (EV-62) ; mode grand-parent (EV-65) | À venir |
| V2 | 4.0 | L'assistant des souvenirs | Visages en local sur activation (D-02), meilleurs moments, flou, carte des voyages, suggestions de légendes, « Il y a un an… », lien ou QR en lecture seule, tablette, prix imprimeur. Idées IDEA-04, 05, 07 à 10, 12 à 15 ; cahier du mois (EV-66), résumé e-mail (EV-67), collecte par QR (EV-68), équilibre par enfant (EV-69), imprimeurs français (EV-70) | À venir |
| V3 | 5.0 | Ambrea entreprise (D-79, D-82) | Société, CGU, CGV, business plan finalisé (EV-109) ; hébergement commercial (EV-110) ; vente en marque blanche avec paiement, cadres et tirages puis livres (D-77, EV-105) ; suivi des commandes (EV-96) ; carnet d'adresses de livraison (D-84, EV-115) ; exploitation agentique selon la carte du « human in the loop » (EV-112). **Jusqu'à la V3 : tests au sein de la famille, sans vente** | Planifiée |

## Versions du POC

| Version | Jalon | Contenu | État |
|---|---|---|---|
| 0.1 | J0 | Socle : React + TypeScript, FR/EN, tests, CI, déploiement | Livré |
| 0.2 | J1 | Bibliothèque : dossier local en lecture seule, indexation, galerie, favoris, grand format | Livré |
| 0.2.1 | Correctifs | Dates lues dans le nom de fichier, « Date inconnue », racine d'un disque, mise en page | Livré |
| 0.3 | J1.5 | Design system Ambrea ; adresse `/ambrea/` | Livré |
| 0.4 | J2 | Albums multiples, barre latérale, sauvegarde, favoris stables, CSP | Livré, recetté (TF-J2 21/21), **clos le 15/12** avec réserves (RM-J2 3,3/5) |
| 0.4.1 | Correctifs | Arrêter l'analyse, gérer ses dossiers, dédoublonnage en option | Livré |
| 0.4.2 | Correctifs | Dédoublonnage natif (D-13), diagnostic du dossier imbriqué | Livré ; dédoublonnage confirmé (TF-J35-07) ; TF-J2-30 à 32 à la recette J4.5 (A-v041-03) |
| 0.5 | J3 | Éditeur : 6 modèles, remplissage auto, double page, légendes, recadrage, annuler / rétablir ; affichage mobile (A-J3-01) | Livré, recetté (TF-J3 24/25), **clos le 15/12** avec réserves (RM-02 interrompue) |
| 0.5.1 | Correctifs | Clavier de l'éditeur (A-J3-02 à 04), vocabulaire anglais (A-J3-05) | Livré (PR #11), couvert par E2E-J3-03 en CI ; clos avec J3 |
| 0.6 | J4 | Export : PDF imprimeur (Saal Digital, Blurb, générique), JPG page par page, PDF de partage, « Made with Ambrea », formats d'album (EV-05) – D-16 | Recetté le 15/12 (TF-J4 20/20 avec la 0.7.7) ; RM-05 OK ; RM-04 sur pièces (Saal conforme, Blurb retiré : D-25) ; **clos le 15/12** |
| 0.6.1 | Correctifs RM-J2 / RM-02 | Bouton « Retour » géré partout (A-RM-01), repère « où suis-je » (A-RM-02), boutons de dossier sur une ligne (A-RM-03), libellés de l'éditeur (A-RM-04), Annuler / Rétablir compacts sur téléphone (A-RM-05, partiel), toucher = sélectionner (D-18) | En ligne (PR #13), à recetter (nouvelle passe RM-J2 et RM-02 les 14-15/12) |
| 0.7 | J3.5 – Smartphone first | « Choisir des photos » avec copie locale (D-21, EV-23), estimation du temps (EV-24), pages à la suite sur téléphone et double page lisible (D-22, A-RM-05 à 08), captures masquées (D-23, EV-22), coups de cœur (D-19, EV-25) | Recettée le 14/12 sur le banc (19 OK, 1 bloqué) ; cas de la testeuse le 15/12 au soir |
| 0.7.1 | Correctif A-J35-02 | Message « analyse interrompue » sur une ligne, replié au défilement, avec ✕ pour le retirer | En ligne après fusion, à recetter |
| 0.7.2 | Correctif A-J35-02 (suite) | Texte du message raccourci : « Analyse interrompue (16/51) », le dossier n'est nommé que si plusieurs analyses attendent | En ligne après fusion, à recetter |
| 0.7.3 | Accueil (EV-30) | Accueil réaligné : raison d'être (plateforme de marque), « Démarrer en 3 étapes » (photos, coups de cœur, livre) ; au retour, « Voir ma bibliothèque » et « Mes albums » | En ligne après fusion, à recetter |
| 0.7.4 | Accueil (EV-30, suite) | Une seule phrase de confiance sous les boutons : « Vos photos restent sur votre appareil, et Ambrea ne les modifie jamais. » | En ligne après fusion, à recetter |
| 0.7.5 | Correctif A-J35-03 | Le haut de la bibliothèque se replie de nouveau après un toucher sur un onglet ; plus de page plus large que l'écran avec un grand texte | En ligne après fusion, à recetter |
| 0.7.6 | Correctifs de recette TF-J3.5 (A-J35-04 à 07) | Message de la bibliothèque quand seules des captures sont masquées ; analyse protégée contre un nom de dossier illisible et les boucles (32 niveaux) ; boutons des fenêtres au-dessus du clavier du téléphone ; barre de l'éditeur dans un téléphone de 360 px | En ligne (15/12), recettée sur le S20 |
| 0.7.7 | Correctifs de recette TF-J4 (A-J4-01, A-J4-02) | L'éditeur retrouve la mise en page après un rechargement ; JPG exportés à 300 dpi dans leur en-tête | En ligne (15/12), recetté sur le banc |
| 0.7.8 | Blurb retiré du POC (D-25) | L'export propose Saal Digital et « Autre imprimeur (générique) » ; Blurb reporté au MVP (EV-38) | En ligne (15/12), contrôlée sur le banc |
| 0.7.9 | Correctif J3.5-soir (A-J3.5-RM-01 à 04 et 08 ; D-33 à D-35) | Recadrage validable et annulable par « Retour » ; pages ajoutées et supprimées par 2 ; légende sur tous les modèles ; textes longs | Livrée le 16/12 (PR #33) : `npm run verify` vert, re-recettée sur le S20 avant mise en ligne (6 cas OK) |
| 0.7.10 | Correctif J3.5 (A-v079-01 à 05, A-J3.5-RM-05 à 07 ; D-45, D-46 provisoires) | Focus gardé après suppression de pages ; nom d'album limité à 60 ; « Mettre en page » accessible avec un nom long à 360 px ; crayon du titre sur le coin du cadre (EV-34) ; libellés de page sur une ligne, notification en haut quand une barre d'actions occupe le bas, barre de sélection dans l'écran ; double toucher sans vue en grand ; compteur lu avec son champ ; temps restant à l'export ; « Enregistré. » ; bord gris des photos à l'export | Livrée le 19/12 (PR #35) : CI verte, relecture hors contexte sans bloquant, contrôle S20 en conditions réelles 17/17 |
| 0.8 | J4.5 – iPhone | Photos HEIC décodées dans le navigateur (D-20, EV-04) | Livrée le 19/12 (PR #37) : CI verte, relecture hors contexte (1 bloquant corrigé : fuite mémoire), S20 17/17 ; HEIC sur un vrai téléphone : recette de Richard |
| 0.9 | J4.8 – Simplicité | Export par intention, relecture avant export, placement au tiers haut, album supprimé (EV-34 à EV-37, EV-39, EV-55) ; personnalisation (EV-40 à 42) reportée | Recentrée simplicité (D-28) : livrée le 19/12 (PR #38 ; D-50 validée, D-51 en hésitation). Livré : EV-21, 34, 35, 36, 37, 39, 52, 55. Reporté en 0.9.1 : EV-19, EV-28, EV-50, EV-51, A-v0710-01, A-v080-01 |
| 1.0 | J5 | Recette complète avec la femme de Richard, rapport du POC, décision MVP | À venir |
| 2.0.0-beta.1 | MVP, premier lot (expérimentation D-47) | Connexion Google (Supabase), sauvegarde en ligne des albums et synchronisation entre appareils, « Mes albums » / « Partagés avec moi », « Donner mon avis » (EV-53), promesse de non-suppression (EV-57 en partie) ; D-52 provisoire | Livrée le 20/12 (PR #39, correctif #40), recette de Richard à venir |
| 2.0.0-beta.2 | Accueil et accès (D-53) | Page d'accueil de présentation (raison d'être, envie) ; connexion Google obligatoire pour la bibliothèque, les albums et l'avis ; albums déjà sur l'appareil rattachés au compte ; un second compte sur le même appareil ne reçoit jamais les albums du premier | Livrée le 20/12 (PR #41) ; recettée par Richard (fiche EXP-1, 20/12) |
| 2.0.0-beta.3 | Correctif A-v200b2-01, 02 | Ambrea relit les albums en ligne quand on y revient (fenêtre ou onglet) et toutes les minutes tant qu'il est affiché ; l'éditeur ouvert prend la version plus récente arrivée d'un autre appareil au lieu de l'écraser | Correctif du 21/12 |
| 2.0.0-beta.4 | Lot « compte » (D-55, D-57 à D-60) | Un seul « Se connecter » (EV-75 ; code par e-mail développé mais masqué, D-61) ; bibliothèque à l'ouverture, plus d'« Accueil » (EV-76) ; nuage de sauvegarde à la place de « Mettre à jour maintenant » (EV-77, 78) ; copie des albums dans « Mon compte » (EV-79) ; ✓ des légendes (EV-81) ; avis simplifié (EV-83) | En développement (21/12) ; recette groupée avec 2.0.0-beta.5 (D-57) |
| 2.0.0-beta.5 | Lot « stockage » (D-54, D-57, D-62 à D-65) | Photos des albums gardées chez Ambrea en fichier d'origine avec leur miniature, envoyées dès l'entrée dans un album, récupérées sur les autres appareils (« Photos de vos albums »), retirées quand plus aucun album ne les utilise (EV-85) ; jauge d'espace dans « Mon compte » ; politique de confidentialité et textes de l'accueil (EV-88) | En développement (21/12) ; recette groupée avec 2.0.0-beta.4 (D-57) |
| 2.0.0-beta.6 | Lot « finitions » (D-66 à D-72) | Textes de l'accueil, version A (EV-92) ; logiciels libres et licences (EV-94) ; « Mon compte › Albums supprimés » et « Restaurer » (EV-72) ; « Ouvrir le PDF » après l'export (EV-82) ; capture d'écran dans l'avis (EV-84) | En développement (21/12) ; recette groupée des versions 2.0.0-beta.3 à 2.0.0-beta.6 (D-69) |
| 2.0.0-beta.7 | « Supprimer définitivement » (D-73) | Dans « Mon compte › Albums supprimés », après confirmation : album effacé du serveur, copies de ses photos libérées (EV-97) | En développement (21/12) ; recette groupée des versions 2.0.0-beta.3 à 2.0.0-beta.7 |
| 2.0.0-beta.8 | Correctif A-v200b7-01, 02 | Sur téléphone, la liste des photos proposées pour « Changer la photo » défile sous le doigt (plus de glisser dans ce cas, texte « Touchez une photo… ») ; le titre de couverture a son ✓ de validation, comme les légendes (EV-81) | En ligne le 21/12 (PR #57) ; ajoutée à la recette groupée |

## Registre des évolutions

Statuts : À arbitrer · Planifiée · En cours · Livrée · Écartée. Une évolution livrée reste dans le registre avec sa version.

| ID | Évolution | Origine | Version cible | Statut |
|---|---|---|---|---|
| EV-01 | Dater à la main les photos sans date fiable (355 dans `D:\Photos`) | Recette J1 (A-01) | 0.5 ou MVP | À arbitrer |
| EV-02 | Barre latérale de navigation | Écart J1.5 | 0.4 | Livrée |
| EV-03 | Restaurer dossier « Images » et favoris de test | Recette J1 | Au choix de Richard | À arbitrer |
| EV-04 | Photos HEIC (iPhone) | Hors POC (règle 6), avancé par D-20 (early testers iPhone) | 0.8 | Développée en 0.8 (D-48) ; recette groupée de Richard |
| EV-05 | Choix du format d'album à la création (fixé ensuite) | Décision J2, D-16 | 0.6 | Livrée (TF-J4-02, 03) |
| EV-06 | Corbeille des albums supprimés | Décision J2 | V1 3.0 | Planifiée |
| EV-07 | Communauté de testeurs : modalités | Richard | Avant V1 | Planifiée |
| EV-08 | Favoris et albums conservés (identité stable) + sauvegarde | Rétro J1 | 0.4 | Livrée |
| EV-09 | Politique CSP : blocage de toute requête externe | Harnais v1.1 | 0.4 | Livrée |
| EV-10 | Tests E2E en formats tablette et smartphone | Harnais v1.1 | 0.4 | Livrée |
| EV-11 | Essais sur vrais appareils (tablette, téléphone) | Harnais v1.1, avancé par D-17 | Dès 0.6.1 (contrôle téléphone avant chaque fiche) | En cours |
| EV-12 | Revue de sécurité étendue : droits d'accès, autorisations Google, jetons | Harnais v1.1 | MVP 2.0 | Planifiée |
| EV-13 | Arrêter l'analyse ; gérer et retirer ses dossiers | Recette J2 | 0.4.1 | Livrée |
| EV-14 | Dédoublonnage natif (D-10 puis D-13) et alerte dossier imbriqué | Recette J2 | 0.4.2 | Livrée |
| A-J3-01 | Smartphone : en-tête trop grand ; barres repliables au défilement | Richard (téléphone) | 0.5.0 | Livrée |
| EV-15 | Plusieurs onglets ouverts : synchroniser les albums entre onglets | Relecture PR #9 | MVP 2.0 | Planifiée |
| A-v041-03 | Alerte dossier imbriqué non affichée sur `D:\` (diagnostic ajouté en 0.4.2) ; TF-J2-30 à 32 jamais joués | Re-recette 0.4.1, clôture J2 | Recette J4.5 (banc) | Planifiée |
| EV-16 | Jeu de test local tiré de `D:\Photos` (`sample-photos/`, hors Git) pour les E2E sur PC local | Harnais v1.3 | Avant recette J3 | Planifiée |
| EV-17 | Automatiser en E2E les cas TF automatisables ; la recette Chrome garde les gestes humains et le ressenti | Harnais v1.3 | Dès J3 | En cours (E2E-J3-03, E2E-J4-01 à 03) |
| A-J3-02 à 05 | Clavier de l'éditeur (flèches depuis le bandeau, focus après « Vider la case », ordre de tabulation) ; EN « Slot » | Recette J3 | 0.5.1 | Livrée |
| EV-18 | Ordre recto / verso : l'éditeur montre la page 2 à gauche, alors qu'à l'impression la 1re page intérieure est à droite (fond perdu Blurb calculé côté imprimé) ; aligner l'affichage sur le livre imprimé | Développement J4 | MVP, avec EV-38 (Blurb) | Planifiée |
| EV-19 | Taille des PDF imprimeur sur un très grand album (pages en image à 300 dpi) ; découpage ou compression si RM-04 bute sur la limite de 200 Mo. Mesure du 15/12 : 200 photos, 88 pages, 197,1 Mo (juste sous la limite Saal) | Développement J4 | 0.9.1 | Planifiée (reportée de la 0.9 pendant l'expérimentation, pour avancer vers le MVP) |
| EV-21 | Fenêtre d'export plus simple pour une non-technicienne : choisir par intention (« Imprimer un livre », « Envoyer à la famille ») et replier le choix de l'imprimeur | Relecture PR #12 | Après RM-02 / RM-04 | Développée en 0.9 (D-51) |
| EV-20 | Migrer dans `docs/tests/` le reste des fichiers de tests (tests fonctionnels J0 à J3, recette utilisateur, README) | ETAT (mode économe) | Avant clôture J4 | Livrée (15/12 : tests fonctionnels J0 à J3, recette utilisateur, README, modèle de rapport, rapport TF-J2) |
| A-RM-01 | **Majeure** – le bouton « Retour » du téléphone fait quitter Ambrea | RM-J2 / RM-02 (Android) | 0.6.1 | Livrée, à recetter |
| A-RM-02 | On ne voit pas si l'on est dans l'album ou dans la bibliothèque | RM-J2 | 0.6.1 | Livrée, à recetter |
| A-RM-03 | Boutons d'ajout de photos sur 2 lignes en français | RM-J2 | 0.6.1 | Livrée, à recetter |
| A-RM-04 | Libellés de l'éditeur incompris (« Remplir automatiquement », « Exporter », « Terminé ») | RM-02 | 0.6.1 | Livrée, à recetter |
| A-RM-05 | Barre de l'éditeur trop large sur téléphone | RM-02 | 0.6.1 (Annuler / Rétablir en icônes), 0.7 (une ligne, menu « … ») | Livrée, à recetter |
| A-RM-06 | Pages attendues à la suite (défilement vertical sur téléphone, planche de vignettes) | RM-02 | 0.7 | Livrée, à recetter |
| A-RM-07 | Double page peu lisible (pli, numéros de page) | RM-02 | 0.7 | Livrée, à recetter |
| A-RM-08 | Titre de couverture : toucher le titre sur la couverture pour le modifier | RM-02 | 0.7 | Livrée, à recetter |
| EV-22 | Masquer les captures d'écran (repérées automatiquement) et des photos choisies, réversible | RM-J2 | 0.7 | Livrée, à recetter |
| EV-23 | « Choisir des photos » (sélecteur du téléphone) sans prendre tout le dossier | RM-J2 | 0.7 | Livrée, à recetter |
| EV-24 | Estimation du temps de chargement d'un dossier | RM-J2 | 0.7 | Livrée, à recetter |
| EV-25 | Favoris → « Coups de cœur » (D-19) | RM-J2 | 0.7 | Livrée, à recetter |
| EV-26 | Toucher = sélectionner, appui long = agrandir (D-18) | RM-J2 | 0.6.1 | Livrée, à recetter |
| EV-27 | Smartphone first : exigence, critère de « terminé », E2E et recette d'abord sur téléphone (D-17) | RM-J2 | Dès 0.6.1 | En cours |
| A-J35-01 | Mineure – sur PC, un double-clic sur une photo du bas de l'écran tombe sur la barre de sélection qui vient d'apparaître (le 1er clic sélectionne) : la vue en grand ne s'ouvre pas. Contournement : Entrée, ou photo plus haut | Développement J3.5 | Correctif 0.7.x | À arbitrer |
| A-J35-02 | Mineure – le message « analyse interrompue » prend un tiers de l'écran du téléphone, ne se replie pas et ne peut pas être retiré | Richard (téléphone, 14/12) | 0.7.1 | Livrée, à recetter |
| EV-30 | Accueil réaligné sur la vision à jour (l'ancienne liste « ce qui arrive bientôt » était dépassée) | Richard (14/12) | 0.7.3 | Livrée, à recetter |
| EV-31 | Réécrire la phrase de confiance de l'accueil quand les photos pourront être sauvegardées en ligne (compte Google, Supabase) | Richard (14/12) | MVP 2.0 | Planifiée |
| A-J35-03 | Majeure (usage) – sur téléphone, après un toucher sur « Ma bibliothèque », le haut ne se repliait plus au défilement (l'onglet gardait le focus, pris pour un usage au clavier) ; avec un grand texte, la page débordait à droite | Richard (téléphone, 14/12) | 0.7.5 | Livrée, à recetter |
| EV-32 | Format téléphone de 360 px de large (Android courant) dans les projets Playwright, en plus de 412 px : tout débordement vu sur le S20 (A-J35-07) | Recette TF-J3.5 (banc) | 0.8 | Livrée (scénarios téléphone d'E2E-J35-30 à 40 joués à 412 et 360 px, E2E-J35-21 ; un projet Playwright à part doublerait la durée pour rien, Chrome refusant le sélecteur de fichiers sous 400 px) |
| EV-33 | Relecture de la PR #25 : table filtre → message de bibliothèque vide (au lieu d'un repli implicite) ; tests du cas « photos masquées seules » et d'un fichier au nom illisible | Relecture hors contexte | 0.8 | Planifiée |
| EV-34 | Éditeur : le crayon recouvre la fin d'un titre de couverture long | Recette TF-J4 | 0.9 | Développée en 0.7.10 |
| EV-35 | « Arrêter l'export » : afficher « Arrêt en cours… » dès le clic (retour au choix en 7 s environ) | Recette TF-J4 | 0.9 | Développée en 0.9 |
| EV-36 | Lien vers un album supprimé : message clair dans l'éditeur au lieu d'un écran vide (relecture PR #27) | Relecture hors contexte | 0.9 | Développée en 0.9 (liste des albums et notification) |
| EV-37 | Avec plusieurs avertissements avant l'export, un bouton « Voir la page concernée » par avertissement | Recette TF-J4 | 0.9 | Développée en 0.9 |
| EV-38 | Profil Blurb mis en conformité (PDF/X-3, CMJN, 20 pages au moins, couverture en PDF séparé) et proposé de nouveau | Recette RM-04 (15/12), décision D-25 | MVP | Planifiée (Blurb retiré du POC en 0.7.8) |
| EV-39 | Placement automatique : une photo verticale dans une case horizontale est centrée et peut couper un visage (cadrage plus haut par défaut, ou case adaptée à l'orientation) | Recette RM-05 (15/12) | 0.9 | Développée en 0.9 (D-50 ; visages : V2) |
| EV-40 | Choix de la police des légendes (par album, petite sélection lisible) ; polices sous licence libre uniquement (SIL OFL ou équivalent), hébergées dans l'app (CSP, EV-09) et dessinées dans les pages exportées | Richard (14/12) | 0.9 | Planifiée |
| EV-41 | Fonds de page stylisés pour les albums (couleurs, textures, motifs), choisis dans un **catalogue maison intégré** (D-85) : libres de droits d'auteur uniquement (domaine public / CC0 ou créés pour Ambrea), source et licence tracées, qualité impression 300 dpi (vectoriel de préférence) | Richard (14/12, redemandé le 21/12) | MVP 2.0, après la refonte de l'export | Planifiée |
| EV-42 | Mode sombre (D-24, PR #23 à refaire sur l'état actuel) : tokens sombres, choix Auto / Clair / Sombre, interface seule (pages d'album toujours claires), contraste AA testé dans les deux thèmes | Richard (14/12) | 0.9 | Planifiée |
| EV-43 | E2E « conditions réelles » sur le S20 à chaque mise en ligne : Retour, rechargement de chaque écran, rotation, clavier ouvert, grand texte 130/150 %, 360 px | Bilan 15/12 | Avant J4.5 (0.8) | Livrée (19/12) : `scripts/recette/s20-conditions-reelles.mjs`, 17 contrôles ; grand texte simulé sur la taille de police de la page |
| EV-44 | Jeux de recette : albums « Test Jx » importés d'une sauvegarde JSON versionnée, chargés par script au début de chaque campagne | Bilan 15/12 | Avant J4.5 (0.8) | Livrée (19/12) : `scripts/recette/jeu-de-recette.mjs` (sauvegarde v2 importable, 4 albums « Test ») |
| EV-45 | Indicateurs téléphone (harnais § 7) : vitesse d'analyse sur le S20 (1,5 photo/s mesurée), temps jusqu'au premier album | Bilan 15/12 | Harnais v2 | Planifiée |
| EV-46 | Harnais v2 compact : une page de liste de contrôle par étape ; une rétrospective fusionne ou remplace une règle sans allonger le document | Bilan 15/12 | Avant J4.5 | Livrée (19/12) : `docs/harnais-liste-de-controle.md` |
| EV-47 | Commander un vrai livre Saal Digital (petit format) | Bilan 15/12, D-29 | MVP 2.0 | Planifiée |
| EV-48 | Rechercher un testeur iPhone (D-27, facultatif) | Bilan 15/12 | Avant cadrage J4.5 | Planifiée |
| EV-49 | Recette utilisatrice outillée : fiche cliquable, retours par mail sur `ambrea.recette@gmail.com` (D-37, au lieu de `richard.burguin+ambrea@`), relève chaque matin qui propose l'intégration (`claude/tests/retours/`), tableau de bord de pilotage (notes par version, couverture version × élément) | Arbitrage 15/12 | Fiche, relève et boîte dédiée : 15/12 ; tableau de bord : après la clôture J3.5 | En cours |
| EV-28 | Sur téléphone, déplacer ou supprimer une double page de l'éditeur (actions laissées à la tablette et au PC en 0.7) | Développement J3.5 (D-22) | 0.9.1 | Planifiée (reportée de la 0.9 pendant l'expérimentation, pour avancer vers le MVP) |
| EV-29 | Photos HEIC choisies sur un iPhone : laissées de côté en 0.7 (message), copiées et décodées avec EV-04 | Développement J3.5 | 0.8 | Développée en 0.8 (E2E-J45-03) ; recette groupée de Richard |
| A-J3.5-RM-01 | **Majeure** – impossible de valider un recadrage sur téléphone | Fiche J3.5-soir (S25 FE) | 0.7.9 | Livrée (0.7.9, PR #33), recettée sur le S20 |
| A-J3.5-RM-02 | **Majeure** – « Retour » pendant un recadrage quitte l'éditeur | Fiche J3.5-soir | 0.7.9 | Livrée (0.7.9, PR #33), recettée sur le S20 |
| A-J3.5-RM-03 | **Majeure** – ni ajout ni suppression de page ; photos hors du livre (D-34) | Fiche J3.5-soir | 0.7.9 | Livrée (0.7.9, PR #33), recettée sur le S20 |
| A-J3.5-RM-04 | Mineure – textes sans limite ni adaptation de taille (D-35) | Fiche J3.5-soir | 0.7.9 | Livrée (0.7.9, PR #33), recettée sur le S20 |
| A-J3.5-RM-05 | Mineure – aucune durée estimée pendant l'export | Fiche J3.5-soir | 0.7.10 | Livrée (0.7.10) |
| A-J3.5-RM-06 | Mineure – « Enregistré, pour toujours » inquiète ; « Enregistré » suffit (touche la notification de marque) | Fiche J3.5-soir | 0.7.10 | Livrée (0.7.10, D-46 provisoire) |
| A-J3.5-RM-07 | Mineure – liseré gris autour de certaines photos dans le PDF de partage | Fiche J3.5-soir | 0.7.10 | Livrée (0.7.10, cause probable : bord de photo à cheval sur un pixel ; à confirmer en recette) |
| A-J3.5-RM-08 | Mineure – légende vide : grand blanc sous la photo (D-33) | Fiche J3.5-soir | 0.7.9 | Livrée (0.7.9, PR #33), recettée sur le S20 |
| A-v079-01 | Mineure – sur téléphone, supprimer une paire de pages ramène en haut du livre (le focus revient au titre) | Relecture PR #33 | 0.7.10 | Livrée (0.7.10) |
| A-v079-02 | Mineure – nom d'album jusqu'à 80 caractères mais titre de couverture limité à 60 (compteur « 75 / 60 », titre rogné sur téléphone) | Relecture PR #33 | 0.7.10 | Livrée (0.7.10, D-45 provisoire) |
| A-v079-03 | Tests manquants : saisie et changement de modèle pendant un recadrage, titre long sur téléphone, compteur du titre ; E2E-J35-33 à renforcer (nombre de photos et de pages) | Relecture PR #33 | 0.7.10 | Livrée (0.7.10 : E2E-J35-33 renforcé, E2E-J35-36 à 40) |
| A-v079-04 | Mineure – constats de la re-recette S20 : légende à 11,7 px hors saisie, boutons de page sur 3 lignes à 360 px, photo recadrée en partie hors écran, bibliothèque masquée par le bandeau et la barre de sélection à 360 px, double toucher rapide qui ouvre la vue en grand ; compteur non relié au champ ; plafond de 500 pages à l'import | Re-recette S20 et relecture PR #33 | 0.7.10 | Livrée (0.7.10) sauf deux points gardés : la légende suit l'échelle de la page (ce qu'on voit est ce qui sera imprimé ; elle grossit à la saisie), le plafond de 500 pages reste une protection |
| A-v079-05 | **Majeure** – sur un téléphone de 360 px, un nom d'album sur 3 lignes fait passer les photos de l'album par-dessus « Mettre en page » : le bouton ne répond plus (en-tête plafonné à 240 px) | Développement 0.7.10 (expérimentation) | 0.7.10 | Livrée (0.7.10, E2E-J35-36) |
| A-v0710-01 | Relecture PR #35 : plafond de l'en-tête repliable (640 px) arbitraire, à remplacer par une hauteur libre animée (`grid-template-rows`) ; E2E à 360 px avec zoom 150 % ; hauteur de barre 72 px en dur ; compte de la sélection à 15 px et zone de toucher réduite de « Tout désélectionner » | Relecture hors contexte PR #35 | 0.9 | Planifiée |
| A-v080-01 | Relecture PR #37 : EXIF d'un HEIC lu seulement s'il est dans les 256 premiers Ko ; copie JPEG de la vue en grand refaite à chaque ouverture, sur le fil principal (gel possible pour 24 Mpx) ; décodeur en deux exemplaires (page et worker) ; HEIC Samsung et grilles d'iPhone à vérifier sur de vrais fichiers | Relecture hors contexte PR #37 | 0.9 et recette de Richard | Planifiée |
| A-v090-01 | Relecture PR #38 : « Arrêt en cours… » sans test automatique (export trop rapide pour un E2E fiable) ; avertissement « Voir la page 1 » possible pour une couverture vide alors qu'elle n'est pas dans le PDF imprimeur | Relecture hors contexte PR #38 | 0.9.1 | Planifiée |
| EV-50 | Format du livre en réglage de l'album, 30 × 30 par défaut, remise en page automatique | D-30 | 0.9.1 | Planifiée (reportée de la 0.9 pendant l'expérimentation, pour avancer vers le MVP) |
| EV-51 | Coups de cœur par date dans « Ajouter des photos » ; création d'album réduite au nom | D-31 | 0.9.1 | Planifiée (reportée de la 0.9 pendant l'expérimentation, pour avancer vers le MVP) |
| EV-52 | « Made with Ambrea » obligatoire et visible sur le PDF de partage | D-32 | À fixer au cadrage | Développée en 0.9 |
| EV-55 | Contrôles avant export : photo ou visage sur le pli, page vide, même photo deux fois (étend EV-37 ; visages avec EV-39) | D-40, analyse concurrentielle 17/12 | 0.9 | Développée en 0.9 (page vide, photo en double ; pli et visages : avec la détection de visages, V2) |
| EV-56 | Pagination expliquée selon l'imprimeur (pages paires, par 4) au moment d'ajouter une page | Analyse concurrentielle 17/12 (irritant CEWE) | MVP 2.0 | Planifiée |
| EV-57 | Promesse de non-suppression écrite dans l'app ; archive réimprimable (PDF, projet, copies) ; export complet | D-41 | MVP 2.0 | Planifiée |
| EV-58 | Format de projet versionné (`schemaVersion`), migration garantie et testée | D-41 | MVP 2.0 | Planifiée |
| EV-59 | Épreuve économique : profil d'export petit format souple pour vérifier avant le beau livre (avec EV-47) | Analyse concurrentielle 17/12 | MVP 2.0 | Planifiée |
| EV-60 | Relecture par un proche avant impression : un co-auteur annote, l'auteur valide | D-40 | V1 3.0 | Planifiée |
| EV-61 | Exemplaires « grands-parents » : N exemplaires, ou une variante de couverture et de dédicace par branche familiale | Analyse concurrentielle 17/12 (FamilyAlbum, CEWE) | V1 3.0 | Planifiée |
| EV-62 | Dates (et lieux) imprimés discrets, en option ; ordre chronologique garanti | Analyse concurrentielle 17/12 (Journi, FamilyAlbum) | V1 3.0 | Planifiée |
| EV-63 | Orthographe des légendes dans la relecture avant export | D-40 | V1 3.0 | Planifiée |
| EV-64 | IDEA-01 avec démarrage par intention ; « reprendre le livre de l'an dernier comme modèle » | D-42 | V1 3.0 | Planifiée |
| EV-65 | Mode grand-parent dans la liseuse : gros boutons, défilement automatique, diffusion sur la TV (enrichit IDEA-11) | Analyse concurrentielle 17/12 | V1 3.0 | Planifiée |
| EV-66 | « Cahier du mois » : brouillon mensuel suggéré, jamais commandé, qui alimente le Livre de l'année | Analyse concurrentielle 17/12 (FamilyAlbum, Chatbooks) | V2 4.0 | Planifiée |
| EV-67 | Résumé par e-mail aux lecteurs (lien nominatif, sans vignette en clair, règle C3) | Analyse concurrentielle 17/12 (Tinybeans, Google Photos) | V2 4.0 | Planifiée |
| EV-68 | Collecte d'un événement par QR : les invités déposent des copies, que l'auteur valide (enrichit IDEA-05) | Analyse concurrentielle 17/12 (Cheerz) | V2 4.0 | Planifiée |
| EV-69 | Équilibre par enfant dans l'album (visages en local, IDEA-14) | Analyse concurrentielle 17/12 | V2 4.0 | Planifiée |
| EV-70 | Profils imprimeurs français : vérifier l'import PDF chez Flexilivre (prix) et Rosemood (beau livre), puis prendre contact avec Rosemood | Analyse concurrentielle 17/12 | V2 4.0 | Planifiée |
| EV-71 | Calendrier, premier produit dérivé (même moteur de pages) | Analyse concurrentielle 17/12 | Après V1 | Planifiée |
| EV-72 | Retrouver un album supprimé gardé en ligne (corbeille ou « Restaurer » dans « Mon compte ») | Relecture PR #39, D-52 | MVP 2.0 | Développée en 2.0.0-beta.6 |
| EV-73 | Synchronisation : lecture paginée au-delà de 1 000 albums, verrou entre onglets (`navigator.locks`), erreur de synchro visible hors de « Mon compte » | Relecture PR #39, D-52 | MVP 2.0 | Planifiée |
| EV-74 | Domaine Ambrea : écran de consentement Google sans « supabase.co » (connexion Google faite par Ambrea avec `signInWithIdToken`, marque validée par Google) et service d'envoi d'e-mails | Fiche EXP-1 (21/12) ; D-56 | MVP 3 2.5 | Planifiée |
| EV-75 | Un seul bouton « Se connecter » : Google et code à 6 chiffres par e-mail | Fiche EXP-1 ; D-55, D-58, D-61 | MVP 2.0 | Développée en 2.0.0-beta.4 (code e-mail masqué, EV-90) |
| EV-90 | Activer la connexion par code e-mail : envoi d'e-mails à Ambrea (SMTP), modèles « Magic Link » et « Confirm signup » en FR/EN avec le code, réglage `VITE_EMAIL_CODE` au déploiement | D-61 | MVP 3 2.5, avec EV-74 | Planifiée |
| EV-91 | Quota réel par compte dans le stockage (contrôle relié à la taille des objets du seau), miniatures comptées dans la jauge, lecture paginée au-delà de 1 000 lignes, renvoi d'une miniature manquante ; fonction `feedback_captures_today()` à ranger dans un schéma non exposé (alerte Supabase 0029, sans risque : elle ne renvoie que le compte de l'appelant) | Relecture de la PR #50 | Avant l'ouverture au-delà de la famille | Planifiée |
| EV-92 | Textes de la page d'accueil, version A (titre positif, « Transmettre » sur l'album imprimé, « Partout avec vous ») | Fiche EXP-1 (M1) ; D-66 | MVP 2.0.0-beta.6 | Développée en 2.0.0-beta.6 |
| EV-93 | Refonte de l'export après une séance de travail (3 pistes) : reprend EV-82, A-v200b2-03 (avertissements avant export) et D-51 | Fiche EXP-1 (M3) ; D-67 | MVP 2.0, après la séance | Planifiée |
| EV-94 | Citer les bibliothèques et leurs licences dans l'application (libheif LGPL, polices) | D-68 | MVP 2.0.0-beta.6 | Développée en 2.0.0-beta.6 |
| EV-95 | Espace gestionnaire, V1 : rôle « gestionnaire » réservé au compte de Richard (attribué côté serveur, jamais par le site), règles d'accès qui lui ouvrent les données en lecture, journal de ses actions ; tableau de bord des comptes, de l'espace utilisé par compte, des albums, des avis et de leurs captures ; comptes inactifs : relance, puis suppression après un délai annoncé (RGPD) | Demande de Richard le 21/12 ; D-74 | V1 3.0 | Planifiée |
| EV-96 | Espace gestionnaire, V2 : suivi des albums commandés, de l'impression et de l'expédition, avec l'imprimeur partenaire | Demande de Richard le 21/12 ; D-74 | V3 5.0 (D-82) | Planifiée |
| EV-97 | « Supprimer définitivement » un album supprimé (revient sur D-43) : confirmation irréversible, effacement du serveur, copies de ses photos libérées (D-64) | Demande de Richard le 21/12 ; D-73 | MVP 2.0.0-beta.7 | Développée en 2.0.0-beta.7 |
| EV-76 | Accueil masqué une fois connecté : arrivée directe sur la bibliothèque | Fiche EXP-1 | MVP 2.0 | Développée en 2.0.0-beta.4 |
| EV-77 | Retirer « Mettre à jour maintenant » (sauvegarde automatique seule) | Fiche EXP-1 | MVP 2.0 | Développée en 2.0.0-beta.4 |
| EV-78 | État de la sauvegarde visible : petit symbole discret dans la barre (sauvegardé, en cours, hors ligne), explication au toucher ; reprend la partie « erreur visible » d'EV-73 | Fiche EXP-1 | MVP 2.0 | Développée en 2.0.0-beta.4 |
| EV-79 | Sauvegardes manuelles (importer, exporter) retirées de l'écran principal, gardées dans « Mon compte » comme copie de pérennité (EV-57) | Fiche EXP-1 | MVP 2.0 | Développée en 2.0.0-beta.4 |
| EV-80 | Photos rangées automatiquement par année, puis par lieu (GPS, nom de lieu hors ligne) | Fiche EXP-1 ; lien IDEA-01 | V1 3.0 | Proposée |
| EV-81 | Bouton ✓ pour valider une légende | Fiche EXP-1 | MVP 2.0 | Développée en 2.0.0-beta.4 |
| EV-82 | Ouvrir l'album exporté tout de suite après le téléchargement | Fiche EXP-1 ; brainstorming export à organiser | MVP 2.0 | Développée en 2.0.0-beta.6 |
| EV-83 | Avis : sans prénom si connecté, une seule forme (étoiles + commentaire), « mission de test » supprimée | Fiche EXP-1 ; EV-53 | MVP 2.0 | Développée en 2.0.0-beta.4 |
| EV-84 | Avis : capture d'écran jointe (image vérifiée, 5 Mo, métadonnées retirées, stockage privé, limite par compte) | Fiche EXP-1 | MVP 2.0 | Développée en 2.0.0-beta.6 |
| EV-85 | Stockage des photos des albums chez Ambrea (D-54) : copie des seules photos d'album et de leurs miniatures, règles d'accès par ligne sur le stockage, copie supprimée quand la photo ne figure plus dans aucun album ; règles 3 et 5 du CLAUDE.md adaptées | Fiche EXP-1 ; D-54 | MVP 2.0 | Développée en 2.0.0-beta.5 |
| EV-86 | Google Drive comme source de photos (clé API déjà posée) | D-54 | MVP 2.0 | Planifiée |
| EV-87 | OneDrive et Dropbox comme sources de photos | D-54 | MVP 3 2.5 (D-75 : aussi lieux de rangement) | Planifiée |
| EV-88 | Politique de confidentialité et textes de l'accueil mis à jour pour D-54 (photos d'album hébergées en Europe, droit de suppression ; remplace « Vos photos restent chez vous ») | D-54 ; D-53 | MVP 2.0 | Développée en 2.0.0-beta.5 |
| EV-89 | Connexion Apple (compte développeur Apple, test sur iPhone) | D-55 | MVP 3 2.5 (D-80) | Planifiée |

| EV-98 | Originaux des photos d'album **uniquement dans le cloud de l'utilisateur** (dossier « Ambrea », droits limités : Google `drive.file`, Dropbox App folder, OneDrive AppFolder), miniatures et données d'album chez Ambrea ; écran « Relier un cloud » avant le premier album ; transfert des copies de la beta.5 vers le Drive puis effacement chez Ambrea ; page « Où sont mes photos » ; règles 3 et 5 du CLAUDE.md à adapter au développement | Pistes de Richard 21/12 ; D-75 (remplace en partie D-54) | MVP 2.0 pour Google Drive ; MVP 3 2.5 pour OneDrive et Dropbox | Planifiée |
| EV-99 | Rangement et doublons entre clouds, action après confirmation : liste des fichiers, corbeille du cloud (jamais de suppression définitive), journal, annulation ; droit Google restreint (vérification par Google), opérations faites dans le navigateur ; règle 1 du CLAUDE.md à adapter au développement | Pistes 21/12 ; D-76 | V2 4.0, après EV-74 | Planifiée |
| EV-100 | Connexion Facebook (application Meta, examen, adresse de suppression des données) | Pistes 21/12 ; D-80 | MVP 3 2.5 | Planifiée |
| EV-101 | Connexion Microsoft, couplée à OneDrive (EV-87) | Pistes 21/12 ; D-80 | MVP 3 2.5 | Planifiée |
| EV-102 | Boutons de connexion en logos (chartes des marques, cible de 44 px, libellés accessibles, tient dans 360 px) | Pistes 21/12 ; EV-75 | MVP 2.0 (Google, e-mail), puis MVP 3 pour les autres | Planifiée |
| EV-103 | Compte multi-connecté : liaison d'identités seulement sur e-mail vérifié par le fournisseur, sinon rattachement depuis le compte existant ; « Mon compte › Moyens de connexion » (ajouter, retirer, jamais le dernier) ; alerte à l'ajout ; Apple « Masquer mon e-mail » en rattachement manuel ; fusion de comptes par le gestionnaire (EV-95) ; accès aux photos demandé à part | Pistes 21/12 ; D-80 | MVP 3 2.5 | Planifiée |
| EV-104 | Étude des imprimeurs à API (Gelato, Prodigi et Peecho, RPI Print, Cloudprinter, Lulu, Printful) : catalogue, qualité sur échantillons, délais en France, prix livré | Pistes 21/12 ; D-77, EV-70 | Sans développement, avant V3 | Planifiée |
| EV-105 | Vente en marque blanche : catalogue lu par API via le serveur d'Ambrea (jamais depuis le navigateur), profils produits, paiement, conditions de vente ; d'abord cadres et tirages, puis livres, toile, calendrier (EV-71) | Pistes 21/12 ; D-77, D-82 | V3 5.0 | Planifiée |
| EV-106 | Albums suggérés par événement (dates proches + lieu calculé hors ligne) ; étend EV-80 | Pistes 21/12 | V1 3.0 | Proposée |
| EV-107 | Tri et améliorations automatiques non destructifs et signalés (flou, rafales, recadrage sur les visages, horizon, exposition ; « Annuler ») | Pistes 21/12 ; D-43, D-78 | V2 4.0 | Proposée |
| EV-108 | Politique d'IA : modèles locaux qui marchent sur téléphone, IA intégrée au navigateur en bonus, aucune IA en ligne payée par Ambrea, jamais d'envoi de visages | Pistes 21/12 ; D-78, D-02 | V2 4.0 | Planifiée |
| EV-109 | Business plan : sources de revenus (marque blanche, affiliation, options à l'acte, cartes cadeaux ; ni publicité ni revente de données), coûts de structure, seuil de rentabilité, acquisition ; clause du contrat de travail et forme juridique à vérifier | Pistes 21/12 ; D-44, D-79 | À affiner sans développement, finalisé en V3 5.0 | Planifiée |
| EV-110 | Hébergement du site compatible avec une activité commerciale (sortie de GitHub Pages) | Pistes 21/12 ; D-82 | V3 5.0 | Planifiée |
| EV-111 | Ambrea comme connecteur (MCP) dans l'assistant IA de l'utilisateur | Pistes 21/12 ; D-78 | Après V3 | Idée |
| EV-112 | Carte du « human in the loop » par domaine (N0 l'humain fait, N1 l'agent prépare et l'humain valide, N2 l'agent agit et l'humain est prévenu, N3 autonome), revue à chaque jalon ; proposition de départ dans `docs/pistes-trajectoire-2026-12-21.md` | D-79, D-82 | Développement : dès maintenant ; exploitation : V3 5.0 | Planifiée |
| EV-113 | Version V3 5.0 créée dans ce fichier, EV-96, EV-105, EV-109, EV-110 et EV-112 rattachées | D-82 | 21/12/2026 | Faite |
| EV-114 | Album partagé : chaque co-auteur met ses propres photos en commun dans l'album (rangées dans son cloud, D-75) | Richard (21/12) ; D-83 | V1 3.0 | Planifiée |
| EV-115 | Carnet d'adresses de livraison (soi et ses proches), utilisé par la commande intégrée et les exemplaires grands-parents (EV-61) | Richard (21/12) ; D-84 | V3 5.0 | Planifiée |
| A-v200b7-01 | **Majeure** – sur téléphone, impossible de faire défiler la liste des photos en bas de l'écran pour changer la photo d'une case (chaque photo pouvait être glissée, le doigt ne faisait pas défiler) | Richard (21/12, téléphone) | 2.0.0-beta.8 | Développée (E2E-B7-10) |
| A-v200b7-02 | Mineure – pas de ✓ pour valider le titre de la 1re page (couverture), alors que les légendes en ont un (EV-81) | Richard (21/12) | 2.0.0-beta.8 | Développée (E2E-B7-11) |
*EV-53 (avis dans Supabase) et EV-54 (connexion Google) : développées en 2.0.0-beta.1. EV-43 à EV-49 : voir plus haut. EV-55 à EV-71 : analyse concurrentielle du 17/12 (D-40 à D-44, `docs/backlog-idees-marche.md`). EV-72, EV-73 : relecture de la PR #39. EV-98 à EV-113 : pistes de Richard du 21/12 (D-75 à D-82, `docs/pistes-trajectoire-2026-12-21.md`). EV-74 à EV-85 : fiche EXP-1 de Richard (21/12, détail dans le projet claude.ai : `claude/tests/retours/rapport-2026-12-21-EXP-1.md`). EV-86 à EV-89 : décisions D-54 et D-55 du 21/12.*

## Prochaines étapes

1. **Recette groupée** des versions 2.0.0-beta.3 à 2.0.0-beta.7 (fiche commune, TF-B4 à TF-B7), avant tout nouveau lot (D-69) : prochaine conversation.
2. **Séance de travail « export »** (D-67), puis EV-93.
3. Fin du MVP 2.0 : cadrage de D-75 sur Google Drive (EV-98 : originaux dans le Drive, reprise des copies de la beta.5) avec EV-86, puis EV-73, EV-102 (Google, e-mail) et 0.9.1 (EV-19, 28, 50, 51).
4. **MVP 3 (2.5)**, seulement après la clôture du MVP 2.0 : EV-74, EV-90, connexions ensemble (EV-89, EV-100, EV-101, EV-103), OneDrive et Dropbox (EV-87, EV-98).
5. V1 (famille élargie), V2 (IA, doublons), puis **V3 « Ambrea entreprise »** ; d'ici là, sans développement : EV-104 et EV-109.
