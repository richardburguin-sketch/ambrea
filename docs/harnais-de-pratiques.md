# Harnais de pratiques Ambrea

*v2 (19/12/2026, EV-46) : la liste de contrôle d'une page par étape est dans `harnais-liste-de-controle.md` ; ce document garde le détail et les raisons.*

*v1.10 – 22/12/2026 – Richard Burguin et Claude (v1.10 : jalons par lots avec une recette et une fiche communes, D-100 ; v1.9 : cas « deux onglets », nettoyage du compte de test ; v1.8 : recette utilisatrice d'abord, D-26 ; fiche cliquable et relève des retours, EV-49 ; téléphone dédié au banc, D-36 ; boîte de recette dédiée, D-37. refonte compacte faite en v2, EV-46)*

Ce document décrit notre façon de travailler à chaque évolution d'Ambrea. Il s'applique à **tout jalon et à tout correctif**. Claude le relit avant de lancer un jalon. Le résumé figure dans le `CLAUDE.md` du dépôt et dans la mémoire du projet. Chaque session commence par `docs/ETAT.md`. Le **mode économe** (§ 10) s'applique partout.

## 1. Le cycle d'un jalon (8 étapes)

| # | Étape | Qui | Livrable |
|---|---|---|---|
| 1 | **Cadrer** : relire `docs/ETAT.md`, puis la Trajectoire et le cahier des charges si besoin ; poser à Richard les 2 ou 3 décisions qui conditionnent le jalon, avec une recommandation. Si le jalon dépend d'un tiers (imprimeur, format de fichier, plateforme), vérifier ses exigences publiées et les reporter dans la campagne TF (v1.7) | Claude, puis Richard décide | Décisions notées dans le journal (D-xx) |
| 2 | **Écrire la campagne de tests** fonctionnels du jalon (TF-Jx) **avant** de coder | Claude | `docs/tests/tests-fonctionnels.md` mis à jour, cas marqués `[auto]` ou `[humain]` |
| 3 | **Développer** sur une branche dédiée, chaque fonctionnalité avec ses tests automatiques (identifiants du plan de tests) | Claude (Claude Code) | Branche `feat/…`, `npm run verify` vert en local |
| 4 | **Intégrer** : PR en français (contenu, écarts au prompt, ce que Richard doit vérifier, captures avant/après si l'interface change), CI verte, **relecture hors contexte** (§ 3 bis), fusion, déploiement GitHub Pages vérifié, **contrôle de mise en ligne de 2 minutes** (§ 3) | Claude | PR fusionnée, nouvelle version en ligne |
| 5 | **Recetter** sur le banc Linux (§ 3 quinquies), sur la vraie bibliothèque en lecture seule et sur le vrai téléphone de Richard. Claude déroule seul les cas TF, fenêtres système comprises, y compris le **contrôle « grands-parents »** (zoom 150 %, clavier, lisibilité) ; Richard valide les actions sensibles et juge le ressenti. Pour un jalon visible, Claude remet aussi une **fiche de test utilisatrice** (§ 3 ter) | Claude et Richard (puis sa femme) | Constats TF OK / KO ; retours de la fiche |
| 6 | **Corriger** : toute anomalie reçoit un identifiant (A-xx), un niveau (majeure / mineure), un correctif **avec un test** qui la reproduit, puis une re-recette des cas KO | Claude | Branche `fix/…`, version corrective (x.y.z) |
| 7 | **Rendre compte** : rapport de campagne (modèle fourni), court : tableau des cas, anomalies, indicateurs | Claude | `docs/tests/rapports/rapport-AAAA-MM-JJ-….md` |
| 8 | **Clore** : contrôle visuel ou d'usage par Richard (RM), retours de sa femme pour un jalon visible, **rétrospective de 5 minutes** (§ 9), indicateurs (§ 7), mise à jour de `docs/TRAJECTOIRE.md`, `docs/ETAT.md` et du cahier des charges (§ Avancement) ; **puis seulement** : deck Trajectoire régénéré et copie de lecture du Drive rafraîchie | Richard valide (son « OK » clôt le jalon), Claude met à jour | Jalon marqué « Livré » |

Un jalon n'est **terminé** que lorsque les 8 étapes sont faites. Les jalons avancent **par lots** (§ 1 bis) : les étapes 1 à 4 se font jalon par jalon, les étapes 5 à 8 une seule fois pour le lot.

### 1 bis. Jalons par lots (v1.10, D-100)

Fonctionnement normal depuis les 2.0.0-beta.13 à beta.15 : Claude développe **deux ou trois jalons d'affilée**, puis Richard recette le tout avec **une seule fiche**.

| Moment | Règle |
|---|---|
| **Composer le lot** | 3 jalons au plus, dont **toutes les décisions sont prises**. Un sujet qui attend un choix de Richard va au lot suivant ; Claude prépare ses maquettes pendant le développement. Claude annonce le contenu du lot avant de coder |
| **Développer** | Un jalon = une version, une campagne TF écrite avant le code, une branche empilée sur la précédente, une PR |
| **Relire** | Une relecture hors contexte pour le lot, jalon par jalon ; les corrections vont dans la dernière PR |
| **Mettre en ligne** | **Un seul accord de Richard** pour le lot, PR fusionnées dans l'ordre. Toute action sur la base de données (migration) est nommée dans cette demande |
| **Recetter** | Claude déroule les campagnes du lot sur le banc, puis une **fiche commune** : 3 missions, 15 minutes au plus, qui couvre les nouveautés visibles de chaque version |
| **Clore** | Un rapport, une rétrospective, une clôture pour le lot. **Le lot suivant n'est pas mis en ligne avant le retour de la fiche** ; il peut être développé en attendant |
| **Exceptions** | Une anomalie majeure sort du lot et passe tout de suite par la voie rapide (§ 10.1). Un jalon qui touche aux photos d'origine ou au rangement dans les clouds est recetté seul |

## 2. Définition de « terminé »

- `npm run verify` vert (lint, types, tests unitaires, composants, E2E, accessibilité), en local et sur la CI.
- Les règles non négociables du `CLAUDE.md` sont respectées. Elles comprennent : photos d'origine en lecture seule, aucune requête vers un tiers, aucun texte en dur, design system.
- Recette fonctionnelle passée sans anomalie majeure ouverte.
- Documentation à jour dans le dépôt (voir § 5) ; `docs/ETAT.md` à jour.
- Numéro de version de l'application incrémenté et visible dans le pied de page.
- Relecture hors contexte faite, sans constat bloquant ouvert.
- **Smartphone first (D-17)** : le parcours principal du jalon passe sur un vrai téléphone, d'une main, sans zoom, avec le bouton « Retour » du téléphone ; les E2E au format smartphone couvrent le retour arrière de chaque nouvel écran et les boutons principaux sur une ligne, en FR et en EN.
- **Gestes réels et grand texte (v1.5)** : les E2E smartphone passent par des **touchers** (`tap`) sur la navigation, pas seulement des clics, et vérifient l'absence de défilement horizontal avec un texte agrandi à 130 % et 150 % (réglage courant sur les téléphones).
- **Aucun écart sans trace** : tout écart au prompt, reste à faire ou idée née pendant le jalon figure au registre des évolutions de la Trajectoire, avec une version cible.

## 3. Les tests : quatre niveaux

| Niveau | Où | Quand |
|---|---|---|
| Tests automatiques (UT, CT, E2E, A11Y, PERF) | Dépôt, CI GitHub Actions | À chaque commit et à chaque PR |
| Tests fonctionnels (TF) | Banc de recette Linux (§ 3 quinquies), par Claude | À chaque jalon fusionné et à chaque correctif |
| Recette utilisateur (RM) | Richard et sa femme | En fin de jalon visible, et en fin de POC |
| Rapport de campagne | Dépôt `docs/tests/rapports/` | Après chaque campagne TF |

Bonnes pratiques de recette :
- On teste sur **la vraie bibliothèque** (`/media/richard/Lab/Photos`, l'ancien `D:\Photos`), toujours **par sa vue en lecture seule** (§ 3 quinquies), en plus des photos synthétiques.
- **Protection des données de Richard** : la recette se fait dans le **profil Chrome de recette**, jamais dans le Chrome de tous les jours ; avant tout test destructif (vider la base, couper une analyse, supprimer un album), Claude sauvegarde ce profil (`profil-chrome.sh sauver`) et le restaure ensuite. Le bouton « Exporter une sauvegarde » reste la règle sur un téléphone. Jamais de suppression de ses données sans son accord explicite. Les favoris et les albums doivent survivre à une réanalyse ou au rajout d'un dossier (testé automatiquement). Ces précautions ne s'appliquent pas au téléphone du banc (D-36), qui ne porte aucune donnée personnelle.
- On ne laisse **aucune trace** dans la bibliothèque de Richard après un test : on nettoie les sources ou données ajoutées pour l'essai, et on le dit dans le rapport.
- **Nettoyage du compte de test** (`ambrea.recette`, v1.9) : à la fin de **chaque** campagne, une fois la fiche traitée, Claude supprime les albums créés pour l'essai (par Ambrea sur le banc, sinon dans Supabase), vérifie qu'il ne reste ni photo orpheline ni album de test affiché, et le note dans le rapport. Accord permanent de Richard (22/12/2026), limité à ce compte et à la suppression récupérable (« Albums supprimés »). « Supprimer définitivement », les avis reçus et le compte personnel de Richard demandent toujours son accord. L'album de référence « Recette B8 » (11 photos du S20) est gardé pour les campagnes suivantes.
- Toute action irréversible ou sensible (suppression, réglage de compte, partage) est **annoncée et confirmée** par Richard avant d'être faite.
- **Gestes demandés à Richard** (sur un PC Windows ou sur le téléphone de la testeuse, hors banc) : toujours le chemin exact **et** la manière de le faire dans la fenêtre (par exemple « ouvrir `D:`, cliquer une fois sur « Photos », puis « Sélectionner le dossier » »). La sauvegarde est faite **au début** de chaque campagne.
- **Contrôle « grands-parents »** à chaque recette : zoom à 150 %, parcours au clavier, texte lisible, boutons assez grands.
- **Formats d'écran** : les E2E tournent en smartphone (412 × 915) **d'abord**, puis tablette (1024 × 768 et 768 × 1024) et PC ; en recette, Claude simule ces formats en redimensionnant la fenêtre. **Vrai téléphone** (EV-11, avancé au POC) : après chaque mise en ligne et avant chaque fiche utilisatrice, Claude passe le contrôle sur le téléphone du banc (S20 FE, D-36) (ouvrir, naviguer, bouton « Retour », grand texte) ; par exception, en cas de panne du banc, Richard fait ces 5 minutes lui-même. La fiche utilisatrice indique l'appareil utilisé.
- **Contrôle de mise en ligne (2 minutes)**, à chaque déploiement même mineur : l'application s'ouvre, le nombre de photos est le bon, la langue et les favoris sont conservés.

### 3 bis. Relecture hors contexte avant chaque fusion

- **Qui** : un second agent lancé à neuf, sans accès à la conversation ni au raisonnement de développement ; il reçoit la PR (diff), le `CLAUDE.md` et la liste de contrôle ci-dessous.
- **Quand** : une fois la CI verte, avant la fusion.
- **Résultat** : un compte rendu en commentaire de la PR, chaque constat classé *bloquant*, *à corriger* ou *mineur*. Les bloquants sont corrigés avant fusion ; les autres sont corrigés ou portés au registre.
- **Liste de contrôle (POC)** :
  1. Règles non négociables du `CLAUDE.md` (lecture seule des photos, textes traduits, design system, photo référencée et non copiée).
  2. Sécurité : aucun appel d'écriture sur une source de photos ; aucune requête vers un tiers (politique CSP en place) ; pas d'injection possible via un nom de fichier, une légende ou un import JSON ; aucun secret dans le dépôt.
  3. Dépendances : `npm audit` sans vulnérabilité haute ou critique, licences compatibles ; alertes Dependabot et analyse CodeQL de GitHub traitées.
  4. Vie privée : aucune donnée personnelle envoyée ; à l'export (J4), pas de fuite de la position GPS sans que l'utilisateur le sache.
  5. Données : migrations testées, favoris et albums conservés après rechargement et réanalyse.
  6. Accessibilité et simplicité : clavier, contraste, libellés, un seul bouton principal par écran.
- **Au MVP** (comptes Google, Supabase), la liste s'enrichit : droits d'accès aux données (RLS), autorisations Google demandées, stockage des jetons, sécurité de la base.

### 3 ter. Fiche de test utilisatrice (jalons visibles)

Une page, suivie sans Claude, remise à Richard pour sa femme :
1. **La mission** en une phrase (« Créez un album "Noël 2025" avec 10 photos »).
2. **Ce qui compte comme réussi.**
3. **Ce que Richard observe** sans aider : hésitations, clics inutiles, questions posées, temps passé.
4. **Trois questions après**, notées de 1 à 5, et un commentaire libre.

**Depuis la v1.8 (D-26, EV-49)** : après chaque version visible, une **mini-fiche cliquable de 5 minutes** (une mission, quelques étapes à cocher, 3 notes, un commentaire), sous forme d'artefact. La testeuse la remplit seule et l'envoie par mail à `ambrea.recette@gmail.com` (D-37 ; format « ambrea-fiche v1 », chaque étape portant son identifiant TF/RM). Une tâche planifiée relève ces mails chaque matin à 7 h 51 et dépose une proposition d'intégration dans `claude/tests/retours/` (projet claude.ai) ; Richard valide, puis l'intégration se fait dans Claude Code. La vue « Couverture » de la fiche relie chaque étape aux éléments de la version (D-xx, EV-xx, A-xx).

**Boîte de recette (D-37)** : toute la recette utilisatrice passe par `ambrea.recette@gmail.com`, qui est aussi le compte Google de test du banc. Le connecteur Gmail de Claude est relié à cette boîte (et non à la boîte personnelle de Richard). Les mails à la testeuse partent de cette boîte, rédigés par Claude et **envoyés seulement après l'accord explicite de Richard, mail par mail**. Plus tard, une **communauté de testeurs** (famille, amis, collègues) pourra être mobilisée : ses modalités (recrutement, kit, recueil des retours, rythme, restitution) seront cadrées avant la V1 (registre EV-07).

### 3 quater. Rythme et alerte

On avance au fil des disponibilités de Richard. **Un lot n'est mis en ligne qu'une fois le précédent recetté avec sa fiche (§ 1 bis), et aucun jalon n'est clos « avec réserves »** : une réserve devient une anomalie datée, sinon le jalon reste ouvert (D-26). **Claude alerte et propose de ralentir le développement au profit du test** dès que : une recette prend du retard sur les livraisons, des anomalies majeures reviennent, ou le registre des évolutions grossit plus vite qu'il ne se vide.

### 3 quinquies. Banc de recette Linux (v1.6)

Le PC Linux de Richard (Linux Mint) sert de banc de recette. Claude y dispose d'un terminal en plus du navigateur, ce qui supprime la plupart des gestes demandés à Richard. Installation : `docs/SETUP-PC-LOCAL.md` § 6. Scripts : `scripts/recette/`.

| Sujet | Règle |
|---|---|
| **Règle n° 1 garantie par la machine** | Ambrea ne reçoit que la **vue en lecture seule** `~/ambrea-photos-lecture-seule` (`vue-lecture-seule.sh ouvrir`, qui vérifie qu'une écriture échoue). `empreinte.sh avant` au début de chaque campagne, `empreinte.sh apres` à la fin : le résultat (OK ou KO) figure dans le rapport. Un KO est une anomalie majeure |
| **Profil de recette** | `profil-chrome.sh lancer` ouvre un Chrome séparé, pilotable par Playwright (port 9222). Sauvegarde sur `/mnt/sauvegarde/ambrea-recette` avant tout test destructif, restauration après |
| **Fenêtres système** | Claude fait lui-même le choix de dossier et les autorisations de Chrome (pilotage de l'écran : `Ctrl+L`, chemin de la vue, « Sélectionner »). Richard n'intervient que pour une action sensible annoncée (§ 6) |
| **Vraie bibliothèque en E2E** | Les E2E `[auto]` tournent aussi sur la vue en lecture seule, contre la version en ligne ; la vitesse d'indexation (§ 7) est mesurée à chaque campagne |
| **Vrai téléphone** | **Galaxy S20 FE dédié au banc** (D-36 : réinitialisé le 15/12/2026), en débogage USB (adb, scrcpy), branché en permanence. Les cas `[auto]` smartphone y tournent sur Chrome Android, avec touchers, grand texte et rotation réels. **Tests destructifs autorisés sans sauvegarde** (données du site, IndexedDB et OPFS, réglages système, réinstallation de Chrome). **État neuf** au début de chaque campagne : données de Chrome effacées pour le site, **sans toucher à la galerie**. **Corpus** : les photos prises avec le S20 le 15/12 ; copie de référence sur le banc (`~/ambrea-lab/corpus-s20/`, par `adb pull`), à remettre par `adb push` après une réinitialisation complète ; les jeux hostiles et les jeux EV-44 se poussent de la même façon. Chaque rapport indique le modèle, la largeur CSS mesurée et la version de Chrome. Compte Google de test du banc : `ambrea.recette@gmail.com` (D-37), jamais celui de Richard. Le téléphone de la testeuse et celui de Richard (S25 FE) restent réservés à la RM |
| **Réseau** | Hors ligne et connexion lente simulés par test (Playwright), sans couper le Wi-Fi ; journal réseau contrôlé à chaque campagne (aucune requête vers un tiers) |
| **Contrôle visuel** | Comparaison de captures en local : Claude ne remonte que les écarts (§ 10.2) |
| **Jeux de test hostiles** | Bac à sable `~/ambrea-lab/` (hors Git) : JPEG corrompus, noms de fichiers piégés, HEIC, très gros fichiers, 50 000 photos pour la charge |
| **Navigateurs** | Chrome d'abord ; Firefox et WebKit (proche de Safari sur iPhone) pour les cas qui le justifient |
| **Limites** | Le banc est sous Linux : une passe sur un PC Windows reste prévue avant la fin du POC (J5). Claude n'a pas les droits d'administrateur (`sudo` bloqué) : toute installation système est faite par Richard |

## 4. Versions de l'application

- `0.y.0` : un jalon livré (J1 = 0.2, J1.5 = 0.3, J2 = 0.4…) ; `0.y.z` : un correctif de recette.
- `1.0.0` : fin du POC validée (jalon J5).
- La **Trajectoire** (`docs/TRAJECTOIRE.md`) fait le lien entre versions, jalons et contenus. Elle est mise à jour en quelques lignes dès qu'une évolution est décidée ; le deck du Drive n'est régénéré qu'à la clôture d'un jalon.

## 5. Où vivent les documents

**Une seule source de vérité : le dépôt Git** (`docs/`). On modifie un document une fois, par un diff, et l'historique Git remplace les archives manuelles.

| Lieu | Rôle | Mis à jour |
|---|---|---|
| Dépôt `docs/` | Référence : ETAT, harnais, Trajectoire, cahier des charges, plan de tests, tests fonctionnels, recette, rapports, design system, backlog | À chaque changement |
| Projet Claude (claude.ai) | **Contexte léger** pour les conversations de cadrage : `ETAT.md`, harnais, Trajectoire, cahier des charges, marque, backlog, README, script du deck | À la clôture d'un jalon (ou si une décision de cadrage change ces fichiers) |
| Drive `Ambrea` | **Copie de lecture** pour Richard, sa femme et l'archive : deck Trajectoire, copie des documents | À la clôture d'un jalon (synchronisation par Google Drive pour ordinateur une fois le PC local installé) |

Règles :
- **Cahier des charges** : plus d'archives copiées à la main. Chaque version est un commit, avec une étiquette Git `cdc-vX.Y` ; l'historique des versions et le journal des décisions (D-xx) restent dans le document. Les archives v0.2 à v0.5 restent dans le Drive (`Archives/`), figées.
- **Ne jamais réécrire un document entier pour changer quelques lignes** : modification ciblée dans le dépôt, copies rafraîchies à la clôture seulement.

## 6. Décisions et escalade

Claude demande l'avis de Richard avant de :
- modifier une règle non négociable ;
- élargir le périmètre du POC ;
- changer de bibliothèque structurante ou de token du design system ;
- supprimer un test existant ;
- faire une action irréversible.

Pour le reste, Claude avance avec la recommandation annoncée et signale ses choix dans la PR. Chaque arbitrage est noté dans le journal des décisions du cahier des charges.

## 7. Indicateurs suivis à chaque jalon

| Indicateur | Cible |
|---|---|
| Anomalies trouvées en recette (et non par les tests automatiques), dont majeures | 0 majeure |
| Nombre de tests automatiques | En hausse à chaque jalon |
| Vitesse d'indexation sur la vraie bibliothèque | ≥ 8 photos/s |
| Délai entre la demande de Richard et la mise en ligne | Suivi, sans cible |
| Note moyenne de la fiche utilisatrice | ≥ 4 / 5 |

Les valeurs sont reportées dans chaque rapport de jalon et résumées dans la Trajectoire.

## 8. Communication

- Échanges en français, courts et orientés résultat.
- À chaque étape attendant Richard, Claude dit précisément quel geste faire et où.
- En fin de jalon : ce qui est livré, le lien vers l'application, ce qu'il reste à vérifier, et la suite proposée.

## 9. Rétrospective et journal d'amélioration

À chaque clôture, 5 minutes : ce qui a bien marché, ce qui a coincé, **une** action d'amélioration. L'action est notée ci-dessous et le harnais prend une nouvelle version.

| Date | Jalon | Constat | Action | Version du harnais |
|---|---|---|---|---|
| 12/12/2026 | J1 (recette) | Le test de reprise a vidé la base : dossier « Images » et 2 favoris perdus | Protection des données avant tout test destructif ; favoris rattachés à une identité stable (J2) | v1.1 |
| 12/12/2026 | J1.5 | Relecture du code par son propre auteur uniquement | Relecture hors contexte avec revue de sécurité avant chaque fusion ; Dependabot et CodeQL | v1.1 |
| 12/12/2026 | J1 | Le défaut au zoom 150 % (A-06) trouvé par hasard | Contrôle « grands-parents » et formats d'écran à chaque recette | v1.1 |
| 13/12/2026 | J2 | Richard a choisi `D:\` au lieu de `D:\Photos` : consigne pas assez précise ; sauvegarde demandée en milieu de campagne | Gestes décrits pas à pas dans la fenêtre Windows ; sauvegarde au début de chaque campagne | v1.2 |
| 13/12/2026 | Pilotage | Consommation de tokens élevée : documents écrits 2 à 3 fois, contexte du projet lourd, captures en recette, longues conversations | Mode économe (§ 10) ; source unique Git ; PC local avec Claude Code | v1.3 |
| 13/12/2026 | RM-J2 / RM-02 | Recette faite spontanément sur un smartphone Android : le bouton « Retour » faisait quitter Ambrea (anomalie majeure), non vue par les E2E smartphone | Smartphone first (D-17) dans la définition de « terminé » ; E2E retour arrière et boutons sur une ligne ; contrôle sur vrai téléphone avant chaque fiche | v1.4 |
| 14/12/2026 | J3.5 (après mise en ligne) | Deux défauts vus par Richard sur son téléphone en 10 minutes, invisibles aux E2E : un onglet touché gardait le focus et bloquait le repli du haut ; le grand texte du téléphone élargissait la page. Développement fait dans le chat (session cloud) : efficace, mais chaque fusion demande un « OK » explicite | E2E avec touchers et grand texte (§ 2) ; le contrôle sur vrai téléphone se fait **juste après chaque mise en ligne**, avant la fiche ; § 10.3 : le développement peut se faire dans le chat, la fusion attend le « OK » de Richard | v1.5 |
| 14/12/2026 | Pilotage | Nouveau PC Linux où Claude dispose d'un terminal : la recette dépendait encore de gestes de Richard (fenêtres de choix, sauvegarde, téléphone), et la règle n° 1 n'était plus garantie par la machine (disque photos monté en écriture) | Banc de recette Linux (§ 3 quinquies) : vue en lecture seule et empreinte avant / après, profil Chrome de recette sauvegardé, fenêtres système faites par Claude, téléphone de Richard en USB (décisions validées par Richard le 14/12) | v1.6 |
| 15/12/2026 | J3 (clôture) | Les versions « à recetter » se sont empilées (0.4.2, 0.5.1, 0.6.1, 0.7.1 à 0.7.5) ; 4 défauts clavier vus en recette, pas par les E2E | Tout correctif est re-recetté sur le banc juste après sa mise en ligne (§ 10.1) | v1.7 |
| 15/12/2026 | J4 (clôture) | Blurb non conforme découvert à la recette RM-04 (D-25), après le développement | Au cadrage, les exigences publiées d'un tiers sont vérifiées et écrites dans la campagne TF avant le code (§ 1, étape 1) | v1.7 |
| 15/12/2026 | Bilan | Recette utilisatrice en retard sur les livraisons (une fiche, 3,3/5, pour 7 versions) ; anomalies majeures vues seulement sur un vrai appareil ; harnais qui s'allonge | Recette d'abord et sans réserve (D-26), fiche cliquable et relève des retours (EV-49), téléphone dédié au banc (D-36), boîte de recette dédiée (D-37) ; puis harnais v2 compact (EV-46), E2E conditions réelles (EV-43), jeux de recette (EV-44), indicateurs téléphone (EV-45) | v1.8 |
| 22/12/2026 | 2.0.0-beta.11 | Perte d'albums avec deux onglets ouverts, couverte par aucun test ni aucune campagne ; albums de test qui s'accumulent dans le compte de recette | Cas « deux onglets » dans la recette de toute version qui touche à la sauvegarde ; nettoyage du compte de test à la fin de chaque campagne (§ 3) | v1.9 |
| 22/12/2026 | 2.0.0-beta.13 à beta.15 | Trois jalons développés d'affilée avec une seule recette : moins d'allers-retours, un seul accord, une fiche de 12 minutes au lieu de trois. Une étape de la fiche est restée sans réponse (mission 2 trop longue) | Jalons par lots, fonctionnement normal (§ 1 bis) ; missions de 3 étapes au plus, une action par étape | v1.10 |

## 10. Mode économe (v1.3)

Objectif : dépenser les tokens sur le produit, pas sur la duplication ni sur le récit.

### 10.1 Deux voies

| Voie | Pour | Étapes |
|---|---|---|
| **Complète** | Un jalon (0.y.0) | Les 8 étapes du § 1 |
| **Rapide** | Un correctif (0.y.z), une modification de documentation ou de configuration | Test qui reproduit l'anomalie → correctif → `npm run verify` → PR, CI verte → fusion → contrôle de mise en ligne de 2 min → **re-recette sur le banc dans la foulée** (cas concernés, sur le PC et le téléphone si l'écran est concerné ; v1.7) → **une ligne** dans le rapport du jalon en cours et dans `ETAT.md`. Pas de statut « à recetter » qui survive à la session. Pas de rapport dédié, pas de rétrospective, pas de régénération du deck. La relecture hors contexte ne s'impose que si le correctif touche à la lecture des photos, à la persistance, à la CSP ou aux permissions |

### 10.2 Recette économe

- **Automatiser d'abord** : tout cas TF vérifiable par Playwright (libellés, parcours clavier, formats d'écran, journal réseau, persistance après rechargement) devient un test E2E. Sur le banc Linux, cela inclut la vraie bibliothèque, les fenêtres système et le vrai téléphone (§ 3 quinquies). Ce qui reste humain : le ressenti, la fiche utilisatrice, la RM.
- Dans Chrome, Claude **lit la page en texte** et ne fait une capture qu'en cas de KO ou pour un contrôle visuel (design, mise en page). Les contrôles visuels répétés passent par la comparaison de captures en local : seuls les écarts remontent dans la conversation.
- Les sorties des scripts et des E2E sont lues **résumées** (nombre de cas OK / KO, puis le détail des seuls KO), jamais en entier.
- Sur le PC local, les E2E tournent aussi sur `sample-photos/` (sous-ensemble de la bibliothèque, hors Git) et, en campagne, sur la vue en lecture seule.

### 10.3 Conversations

- **Une conversation par étape** (cadrage, développement, recette, clôture), qui démarre sur `docs/ETAT.md`. Pas de long fil qui enchaîne tout.
- **Cadrage et décisions** : chat claude.ai (projet Ambrea). **Code, tests, documents** : Claude Code sur le PC local, ou le chat claude.ai avec le dépôt attaché (session cloud, utilisée pour J3.5 et ses correctifs 0.7.1 à 0.7.5). **Recette** : banc Linux (§ 3 quinquies), piloté depuis le chat ou Claude Code ; Claude in Chrome reste possible hors banc.
- **Fusion et mise en ligne** : Claude prépare la PR jusqu'à la CI verte, puis demande « Je fusionne la PR #n ? ». Il ne fusionne qu'après un « OK » explicite de Richard pour **cette** PR (un OK sur le correctif ne vaut pas mise en ligne).
- Claude répond court : résultat, geste attendu, prochaine étape. Pas de récapitulatif de ce qui vient d'être fait. Richard peut répondre en un mot (« OK J3 », « go correctif A-J3-02 »).
- Dans Claude Code : `/clear` entre deux tâches, `/compact` si une session s'allonge.

### 10.4 Modèles

- **Opus** : cadrage, arbitrages, revue de sécurité difficile.
- **Sonnet** (défaut de Claude Code dans ce dépôt) : développement courant, tests, documents, relecture hors contexte.
- Le changement se fait avec `/model` dans Claude Code.

### 10.5 Outillage Claude Code (dépôt `.claude/`)

| Élément | Rôle |
|---|---|
| `/jalon <Jx>` | Lance l'étape 1 à 3 d'un jalon (cadrage, campagne TF, branche) |
| `/correctif <A-xx>` | Voie rapide d'un correctif |
| `/campagne-tf <Jx>` | Automatise les cas TF possibles, puis prépare la recette humaine |
| `/cloture <Jx>` | Étapes 7 et 8 : rapport, rétrospective, ETAT, Trajectoire |
| Agent `relecteur` | Relecture hors contexte (§ 3 bis), sur un contexte isolé |
| Hook avant `git commit` | Lint, types et tests unitaires ; n'affiche que les erreurs |
| Permissions | Toute modification de `D:\Photos` (Windows) et de `/media/richard/Lab/Photos` (banc Linux) est refusée par la configuration ; sur le banc, Ambrea ne voit en plus que la vue en lecture seule (règle n° 1 garantie par la machine) |
| `scripts/recette/` | `empreinte.sh` (avant / après), `vue-lecture-seule.sh`, `profil-chrome.sh` (banc Linux, § 3 quinquies) |
