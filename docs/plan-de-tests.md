# Plan de tests – POC Ambrea

*Kit Claude Code – v1.0 – 12/12/2026 – lié au cahier des charges v0.3*

Niveaux : **UT** = test unitaire (Vitest) · **CT** = test de composant (Vitest + Testing Library) · **E2E** = parcours complet (Playwright, Chromium) · **A11Y** = accessibilité (axe) · **PERF** = performance · **RM** = recette manuelle (non automatisée).

Les tests E2E utilisent des **photos synthétiques** générées par `npm run fixtures` (environ 300 JPEG avec EXIF : 3 années, portrait et paysage, résolutions de 800 px à 6 000 px, quelques photos sans EXIF, un faux HEIC). La source est chargée par le repli `<input webkitdirectory>` (Playwright `setInputFiles`), car le sélecteur natif n'est pas automatisable.

## 1. Tests unitaires (UT)

| ID | Module | Cas testé | Résultat attendu |
|---|---|---|---|
| UT-01 | indexing | Lecture EXIF d'un JPEG complet | Date de prise de vue, orientation, largeur et hauteur corrects |
| UT-02 | indexing | Photo sans EXIF | Date de repli = date de modification du fichier, marquée « date estimée » |
| UT-03 | indexing | Orientation EXIF 6 ou 8 (photo tournée) | Largeur et hauteur affichées inversées ; classée « portrait » |
| UT-04 | indexing | Empreinte du fichier | Identique pour le même fichier, différente pour deux fichiers ; ne dépend pas du chemin |
| UT-05 | indexing | Fichier HEIC ou non pris en charge | Signalé « format non pris en charge », sans planter l'indexation |
| UT-06 | sources | Ouverture d'une source locale (FS Access simulé) | Seul le mode `read` est demandé ; aucun appel à `createWritable`, `remove` ou `move` (**règle n° 1**) |
| UT-07 | albums | Ajout d'une même photo à deux albums | Référencée dans les deux ; un seul objet photo ; compteur « dans 2 albums » |
| UT-08 | albums | Retrait d'une photo d'un album | La photo reste dans la bibliothèque et dans l'autre album |
| UT-09 | albums | Légende saisie dans l'album A | Absente de l'album B qui contient la même photo |
| UT-10 | albums | Sérialisation JSON aller-retour | Album identique après export puis import ; `schemaVersion` présent |
| UT-11 | albums | Import d'un JSON d'une version antérieure ou invalide | Migration appliquée, ou erreur claire sans corrompre les données existantes |
| UT-12 | editor | Conversion mm ↔ px ↔ points PDF | Exacte au dixième de mm près |
| UT-13 | editor | Recadrage : déplacement et zoom bornés | La photo couvre toujours la case (pas de bande vide) ; zoom minimal = remplissage |
| UT-14 | editor | Calcul des dpi effectifs | Photo de 3 000 px dans une case de 25,4 cm → 300 dpi ; zoom ×2 → 150 dpi |
| UT-15 | editor | Seuil d'alerte de qualité | Alerte en dessous de 200 dpi, pas au-dessus |
| UT-16 | editor | Remplissage automatique | Les modèles sont choisis selon l'orientation ; toutes les photos sont placées, sans doublon ; l'ordre chronologique est respecté |
| UT-17 | editor | Annuler / rétablir | Chaque action (placer, recadrer, légender, réordonner) est réversible ; historique borné |
| UT-18 | editor | Changement de modèle d'une page | Photos et légende conservées autant que possible ; les photos en trop retournent au panier |
| UT-19 | export | Profil Saal 30×30 | Taille de page = 300 + 2 × 3 mm de fond perdu, en points PDF |
| UT-20 | export | Nombre de pages impair | Une page blanche est ajoutée pour obtenir un nombre pair, avec un avertissement |
| UT-21 | export | Rééchantillonnage | Chaque image est exportée à 300 dpi effectifs maximum (pas de surpoids inutile) |
| UT-22 | i18n | Parité des clés | `fr.json` et `en.json` ont exactement les mêmes clés, sans valeur vide |
| UT-23 | i18n | Formats de date | « 14 juillet 2024 » en FR, « July 14, 2024 » en EN |
| UT-24 | i18n | Aucun texte en dur | Test qui analyse les fichiers `src/**/*.tsx` (texte JSX et attributs visibles) : aucun texte littéral |

### Design system (J1.5)

| ID | Cas | Résultat attendu |
|---|---|---|
| UT-DS-01 | Aucune couleur écrite en dur dans `src/` hors de `src/ui/brand/tokens.*` | Aucune valeur hexadécimale trouvée |
| UT-DS-02 | `tokens.ts` et `tokens.css` restent synchronisés | Chaque couleur de `tokens.ts` existe dans `tokens.css` |
| UT-DS-03 | La devise « Every moment, forever. » n'est jamais traduite | `brand.tagline` identique en FR et en EN |

### Albums (J2)

| ID | Cas | Résultat attendu |
|---|---|---|
| UT-J2-01 | Créer, renommer, supprimer un album ; titre nettoyé, vide refusé, 80 caractères maximum | Album persistant dans IndexedDB, supprimé proprement |
| UT-J2-02 | Ajouter des photos à un album | Référence par empreinte, sans doublon, sans fichier non pris en charge, sans donnée d'image |
| UT-J2-03 | Compter les albums d'une photo | Badge « dans N albums » et filtre « Jamais utilisées » cohérents, mis à jour à la suppression |
| UT-J2-04 | Vider l'index puis réindexer depuis un autre dossier | Favoris et photos des albums retrouvés par empreinte (EV-08) |
| UT-J2-05 | Migration de la base 0.3 (v1) vers v2 | Favoris enregistrés sur les photos reportés dans le magasin des favoris |
| UT-J2-06 | Sauvegarde : export puis import | Albums et favoris identiques, aucune photo dans le fichier |
| UT-J2-07 | Sauvegarde forgée (revue de sécurité) | Fichier refusé s'il n'est pas une sauvegarde Ambrea, identifiants et empreintes vérifiés, champs inconnus ignorés, taille limitée |
| UT-J2-08 | Sauvegarde avec des favoris dont la photo n'est plus dans la bibliothèque | Favoris tous exportés (relecture PR #6) |
| UT-J2-09 | Import d'une sauvegarde plus ancienne qu'un album local | La version la plus récente de l'album est conservée (relecture PR #6) |
| UT-J2-10 | Dédoublonnage natif (D-10, D-13) | Une seule photo par empreinte ; fichiers non pris en charge conservés ; rien n'est supprimé |
| UT-J2-11 | Retirer un dossier (EV-13) | Photos, miniatures et état d'analyse du dossier retirés ; favoris et photos d'albums conservés |
| UT-J2-12 | Arrêter l'analyse (EV-13) | Arrêt pendant la recherche : rien à reprendre ; arrêt pendant l'analyse : bandeau « Reprendre » |
| UT-J2-13 | Dossier imbriqué (EV-14) | Détecte un dossier choisi qui contient, ou se trouve dans, un dossier déjà ajouté |
| UT-J2-14 | Arrêt pendant la recherche dans des dossiers sans photo | Pris en compte immédiatement, sans attendre une photo (relecture PR #7) |
| UT-J2-15 | Retrait d'un dossier en cours d'analyse ; deux questions « dossier imbriqué » de suite | Retrait refusé ; « Arrêt en cours… » affiché ; la première question est annulée, aucune attente sans fin |

### Éditeur de pages (J3, décision D-14)

| ID | Objet | Attendu |
|---|---|---|
| UT-J3-01 | Modèles de page (JSON) | 6 modèles ; cases et zones de texte dans la page, sans chevauchement ; couverture avec un titre |
| UT-J3-02 | Recadrage (`cropStyle`) | La photo couvre toujours la case, quels que soient sa forme, le zoom et la position ; proportions gardées |
| UT-J3-03 | Recadrage enregistré | Réglage dans la mise en page, borné (zoom de 1 à 4) ; mise en page précédente inchangée (règle n° 1) |
| UT-J3-04 | Alerte de qualité | Sous 150 points par pouce à 30 × 30 cm : alerte ; 12 Mpx en pleine page : pas d'alerte ; le zoom fait baisser la résolution |
| UT-J3-05 | Remplissage automatique (0 à 200 photos) | Chaque photo placée une fois, par date ; couverture puis pages intérieures en nombre pair (au moins 2) ; plusieurs modèles ; moins de 2 s |
| UT-J3-06 | Changement de modèle, placement | Les photos en trop restent dans l'album, « non placées » ; retrait d'une photo de l'album = case vide |
| UT-J3-07 | Doubles pages | Ajout et suppression par deux ; déplacement ; la couverture reste en premier |
| UT-J3-08 | Annuler / rétablir, enregistrement | Une saisie de légende = une seule étape ; rétablir effacé après une nouvelle action ; chaque changement enregistré dans l'album (schemaVersion 2) |
| UT-J3-09 | Sauvegarde avec pages | Aller-retour des pages ; fichier v2 ; fichier v1 (J2) toujours lu ; modèle inconnu refusé ; photo hors album écartée ; recadrage borné |

## 2. Tests de composants (CT)

| ID | Composant | Cas testé | Résultat attendu |
|---|---|---|---|
| CT-01 | Sélecteur de langue | Clic sur EN puis FR | Tous les libellés visibles changent sans rechargement ; le choix est mémorisé |
| CT-02 | Sélecteur de langue | Premier lancement avec un navigateur en anglais | Interface en anglais par défaut |
| CT-03 | Galerie | 5 000 éléments | Moins de 300 nœuds de vignettes dans le DOM (virtualisation) |
| CT-04 | Galerie | Favori ★ au clic et à la touche `F` | État basculé et persistant ; filtre « favoris » cohérent |
| CT-05 | Vue grand format | Flèches ←/→ et `Échap` | Navigation entre photos et fermeture |
| CT-06 | Zone de légende | Saisie au-delà de la limite du modèle | Indicateur de dépassement visible ; texte non tronqué en silence |
| CT-07 | Case photo | Photo sous 200 dpi | Pastille d'alerte avec une explication accessible (infobulle) |
| CT-08 | Liste des albums | Créer, renommer, supprimer | Mise à jour immédiate ; suppression confirmée |

| CT-J2-01 | Albums | Fenêtre « Nouvel album » | Entrée valide, Échap annule, nom vide refusé ; un seul bouton principal ; notification « Enregistré, pour toujours. » |
| CT-J2-02 | Galerie | Sélection dans la bibliothèque (souris et Espace) puis « Ajouter à un album… » | Compteur, état « Sélectionnée » annoncé, photos ajoutées, badges affichés |
| CT-J2-03 | Album | « Ajouter des photos » depuis un album ; suppression avec confirmation | Retour à l'album avec les photos ; « Annuler » ne supprime rien ; la bibliothèque reste intacte |
| CT-J2-04 | Album | « Ajouter des photos » avec une bibliothèque vide | Bandeau avec « Annuler » et bouton « Ajouter un dossier de photos » : jamais d'impasse |
| CT-J2-05 | Albums | Double Entrée sur « Créer » ; photo introuvable | Un seul album créé ; bouton « Retirer la photo introuvable de l'album » |
| CT-J2-06 | Bibliothèque | Copies identiques (dédoublonnage natif, D-13) | Copies masquées et comptées ; aucune case à cocher |
| CT-J2-07 | Bibliothèque | « Gérer mes dossiers » puis « Retirer ce dossier » | Confirmation avec le focus sur « Annuler » (A-v041-02) ; « Annuler » ne change rien et garde le focus dans la fenêtre ; dossier retiré, notification |
| CT-J3-01 | Éditeur | « Mettre en page » puis « Remplir automatiquement » | Couverture seule, puis pages 2-3 ; toutes les photos placées ; notification |
| CT-J3-02 | Éditeur | « Changer de modèle (page 2) » | 5 modèles proposés ; photo en trop « non placée » ; Annuler puis Ctrl+Y |
| CT-J3-03 | Éditeur | Placer une photo au clavier, recadrer aux flèches, écrire une légende | Noms des cases lisibles ; focus sur la case au recadrage ; légende annulée en une fois |
| CT-J3-04 | Éditeur, album | Supprimer 2 pages ; retirer de l'album une photo placée | Confirmation dans les deux cas ; photos « non placées » ; case vidée |

## 3. Parcours de bout en bout (E2E – Playwright)

| ID | Parcours | Résultat attendu |
|---|---|---|
| E2E-01 | Charger le dossier de photos synthétiques | Barre de progression, puis galerie groupée par année et mois avec le bon nombre de photos |
| E2E-02 | Recharger la page après indexation | Galerie affichée depuis le cache, sans réindexation complète |
| E2E-03 | Créer les albums « Été » et « Noël » et ajouter la même photo aux deux | Badge « dans 2 albums » sur la vignette |
| E2E-04 | Légender la photo dans « Été » | La légende n'apparaît pas dans « Noël » |
| E2E-05 | Appliquer successivement les modèles 1, 2 et 4 photos sur une page | Rendu conforme, sans chevauchement (comparaison de captures d'écran) |
| E2E-06 | Recadrer par glisser et zoomer, puis recharger | Recadrage conservé |
| E2E-07 | Échanger deux photos et réordonner les pages par glisser-déposer | Nouvel ordre conservé ; annuler (Ctrl+Z) rétablit l'état précédent |
| E2E-08 | « Remplir automatiquement » un album de 40 photos | Toutes les photos placées ; aucune page vide sauf la page de garde finale si nécessaire |
| E2E-09 | Export PDF, puis analyse du fichier avec pdf-lib | Nombre de pages pair ; dimensions exactes du profil ; images ≥ 300 dpi effectifs ou alertées avant l'export |
| E2E-10 | Export JPG page par page | Un fichier par page, aux bonnes dimensions en pixels (300 dpi) |
| E2E-11 | Export puis import JSON d'un album dans une session vierge | Album identique, photos reliées si la source est chargée |
| E2E-12 | Bascule FR ⇄ EN sur chaque écran (galerie, albums, éditeur, export) | Aucun texte non traduit (recherche de clés brutes `xxx.yyy` à l'écran) |
| E2E-13 | Session complète avec interception réseau | Aucune requête vers un domaine autre que l'origine de l'application (**règle n° 3**) |
| E2E-14 | Fichier HEIC dans le dossier | Vignette « format non pris en charge », le reste de l'indexation se poursuit |

| E2E-J2-01 | Créer un album, sélectionner 3 photos, les ajouter | 3 badges ; album à 3 photos en base ; « Jamais utilisées » les exclut |
| E2E-J2-02 | Recharger ; ouvrir l'album ; renommer ; supprimer | Album conservé ; vue grand format limitée à l'album ; suppression confirmée |
| E2E-J2-03 | Politique de sécurité (CSP) | Balise présente dans la page publiée ; aucune requête bloquée ni envoyée ailleurs |
| RESP-01 | Accueil, bibliothèque et albums en tablette (1024 × 768, 768 × 1024) et smartphone (412 × 915) | Aucun défilement horizontal ; navigation accessible ; captures jointes (EV-10) |
| E2E-J2-04 | Un sous-dossier ajouté en plus du dossier parent | Copies masquées nativement, y compris après rechargement ; aucune case à cocher |
| E2E-J2-05 | « Arrêter l'analyse » visible pendant l'analyse ; « Gérer mes dossiers » retire un dossier | Dossier retiré, copies plus comptées |
| E2E-J2-06 | Barre de sélection dans une fenêtre peu haute | Toujours visible après défilement (A-J2-02) |
| E2E-J3-01 | Remplissage automatique, doubles pages, glisser une photo sur une case, recadrer à la souris | Pages carrées et en nombre pair ; photo placée par glisser ; recadrage enregistré ; annulé en une étape, rétabli par Ctrl+Y ; aucune violation axe grave |
| E2E-J3-02 | Titre, modèle, légende ; rechargement | Tout est retrouvé ; le titre de couverture ne renomme pas l'album ; nouveau remplissage après confirmation |
| RESP-02 | Éditeur en tablette et smartphone | Aucun défilement horizontal ; message « préférez un ordinateur ou une tablette » sur smartphone |

## 4. Accessibilité (A11Y)

| ID | Cas | Résultat attendu |
|---|---|---|
| A11Y-01 | Analyse axe sur la galerie, la liste des albums, l'éditeur et l'export | Aucune violation « serious » ou « critical » |
| A11Y-02 | Parcours au clavier seul : ouvrir un album, ajouter une photo, légender | Réalisable sans souris, focus toujours visible |
| A11Y-03 | Contraste avec les couleurs Ambrea (règle axe `color-contrast`) sur l'accueil, la bibliothèque et la vue grand format | Aucune violation (niveau AA) |

## 5. Performance (PERF)

| ID | Cas | Seuil |
|---|---|---|
| PERF-01 | Indexation de 1 000 photos synthétiques (CI) | < 60 s |
| PERF-02 | Défilement de la galerie avec 5 000 éléments (trace Playwright) | Aucune image dépassant 50 ms pendant le défilement continu |
| PERF-03 | Ouverture de l'application avec cache existant (5 000 photos) | Galerie interactive en < 3 s |
| PERF-04 | Export PDF de 20 pages | < 60 s, sans plantage mémoire |

## 6. Recette manuelle (RM – non automatisée)

| ID | Qui | Scénario | Critère |
|---|---|---|---|
| RM-01 | Richard | Indexer le vrai disque D: (environ 20 Go) sur l'URL GitHub Pages | Indexation terminée, reprise possible après fermeture de l'onglet ; galerie fluide |
| RM-02 | Femme de Richard | Sans aide : créer un album de 10 pages, avec légendes et recadrages | Réussi en < 15 min ; noter les hésitations |
| RM-03 | Femme de Richard | Questionnaire à chaud : 5 questions de facilité d'usage (note de 1 à 5) | Moyenne ≥ 4 |
| RM-04 | Richard | Déposer le PDF exporté dans l'outil de commande Saal Digital (sans valider la commande) | Fichier accepté, aperçu correct |
| RM-DS-01 | Richard | Ouvrir l'application en FR puis en EN ; parcourir l'accueil, la bibliothèque (vide, puis avec photos) et la vue grand format | Fond blanc et gris clair ; ambre seulement sur le logo, le bouton principal et la sélection ; nom « Ambrea » dans l'onglet et la barre ; devise identique dans les deux langues ; favicon ambre visible |
| RM-05 | Richard | Contrôle visuel d'une page imprimée en grand format, ou zoom à 100 % | Netteté et cadrage conformes à l'écran |

## 7. Intégration continue

- `npm run verify` = lint + typecheck + UT + CT + E2E + A11Y, exécuté sur chaque PR (GitHub Actions).
- PERF-01 à PERF-04 : tâche CI séparée et non bloquante, avec les résultats publiés en artefact et repris dans `docs/rapport-poc.md`.
- Captures d'écran de référence des E2E versionnées ; toute différence visuelle doit être validée dans la PR.

## J4 – Export (v0.6.0, D-16)

| ID | Niveau | Ce qui est vérifié |
|---|---|---|
| UT-J4-01 à 03 | Unitaire | Profils Saal Digital, Blurb (pas de fond perdu côté reliure), générique ; taille des pages en pixels |
| UT-J4-04 | Unitaire | Formats d'album (EV-05) : taille des cases et qualité d'impression selon le format |
| UT-J4-05 | Unitaire | Sauvegarde : format et mention conservés ; ancienne sauvegarde → 30 × 30 |
| UT-J4-06 | Unitaire | Avertissements avant export (photos floues, cases vides, page concernée) |
| UT-J4-07 | Unitaire | PDF : une page par image, TrimBox / BleedBox, producteur « Ambrea », pas de métadonnées XMP |
| UT-J4-08 | Unitaire | ZIP : CRC, noms UTF-8 |
| E2E-J3-03 | E2E | Correctifs clavier 0.5.1 (A-J3-02 à 04) |
| E2E-J4-01 | E2E | Format choisi à la création ; pages paysage ; Saal indisponible en paysage ; PDF générique 286 × 216 mm |
| E2E-J4-02 | E2E | PDF Saal (intérieur pair, 306 mm, TrimBox), couverture JPG sans EXIF, archive JPG, PDF de partage ; accessibilité de la fenêtre |
| E2E-J4-03 | E2E | Réglage « Made with Ambrea » gardé après rechargement |

## J3.5 – Smartphone first (v0.7.0, D-19, D-21 à D-23)

Les E2E tournent en 412 × 915 (projet `phone`) puis sur PC (projet `chromium`) ; un cas propre à un format est ignoré sur l'autre.

| ID | Type | Vérifie |
|---|---|---|
| UT-J35-01 à 03 | Unitaire | Copie locale : une seule copie par photo, nom et date d'origine gardés, formats non affichables laissés de côté, homonymes distincts, suppression des copies |
| UT-J35-04, 05 | Unitaire | Estimation du temps (vitesse mémorisée puis mesurée) ; durées et tailles arrondies (FR, EN) |
| UT-J35-06 à 08 | Unitaire | Captures repérées (nom, forme d'écran sans appareil photo ; panorama gardé) ; choix manuel prioritaire ; sauvegarde `visibility` filtrée |
| UT-J35-09, 10 | Unitaire | Mise en page : coup de cœur en couverture et en pleine page ; coups de cœur d'une période |
| UT-J35-11 à 15 | Unitaire | Relecture : copie interrompue reprise, noms de fichier assainis, mois aux bornes, sauvegarde forgée, migration de la base v2 → v3 |
| E2E-J35-01 | E2E | TF-J35-02 : « Choisir des photos » puis « Ajouter un dossier » (accueil, bibliothèque) |
| E2E-J35-02 | E2E | TF-J35-03 à 06, 22 : estimation, copie unique dans l'OPFS, original après rechargement, PDF sans aperçu réduit, retrait = copies supprimées, aucune requête externe |
| E2E-J35-03 à 06 | E2E | TF-J35-14 à 18 : pages à la suite sur téléphone ; pli, numéros et planche sur PC ; crayon du titre ; barre sur une ligne, menu « … », « Retour » |
| E2E-J35-07 | E2E | TF-J35-08, 09 : captures masquées, masquer / réafficher, rechargement, sauvegarde |
| E2E-J35-08 | E2E | TF-J35-11 à 13 : cœur en grand et dans la sélection, album d'une période, mise en page |

Tests modifiés (comportement changé par décision, aucun supprimé) : CT-04 (le cœur quitte les vignettes, D-19), CT-05 et le filtre « Coups de cœur », RESP-02 (plus de message « préférez un ordinateur » sur téléphone, D-22), libellé « Pages 2–3 » (tiret demi-cadratin).

## 2.0.0-beta.4 – Lot « compte » (D-55, D-58 à D-60)

| ID | Type | Vérifie |
|---|---|---|
| UT-CLOUD-13 à 15 | Unitaire | Correctif A-v200b2-01, 02 (2.0.0-beta.3) : relecture au retour sur Ambrea ; l'éditeur prend une version plus récente et ne l'écrase plus ; une relecture de la base ne remplace pas les pages ouvertes |
| UT-B4-01 | Composant | TF-B4-07, 08 : nuage de sauvegarde (hors ligne, en cours, sauvegardé), explication et heure au toucher |
| UT-B4-02 | Composant | TF-B4-03, 04 : adresse, code faux puis bon code ; connecté, les albums partent en ligne |
| UT-B4-04 | Composant | D-61 : sans le réglage, la fenêtre ne propose que Google |
| UT-B4-03 | Unitaire | TF-B4-05 : adresse plausible ; erreurs traduites (limite d'envoi, code expiré, réseau) |
| E2E-B4-01 à 09 | E2E (construction de test, `VITE_EMAIL_CODE=1`) | TF-B4-01 à 07, 09 à 12 : fenêtre « Se connecter » (Google, code), limite d'envoi, bibliothèque sans « Accueil », nuage, copie des albums dans « Mon compte », ✓ des légendes, avis simplifié, accessibilité et 360 px |

Tests modifiés (comportement changé par décision, aucun supprimé) : E2E-MVP-01 et E2E-ACC-01, 02, 04 (« Se connecter » ouvre la fenêtre, EV-75), E2E-MVP-03 (plus de « mission de test », EV-83), E2E-J35-02 (copie des albums dans « Mon compte », EV-79), E2E-J35-09 (plus d'« Accueil » une fois les photos là, EV-76), UT de `feedbackRow` (la note accompagne tout avis, EV-83).

## 2.0.0-beta.5 – Lot « stockage » (D-54, D-57, D-62 à D-65)

| ID | Type | Vérifie |
|---|---|---|
| UT-B5-01 | Unitaire | TF-B5-01 : ce qu'on envoie, retire, récupère et oublie ; albums supprimés gardés en ligne comptés (D-64) |
| UT-B5-02 | Unitaire | TF-B5-02, 03, 05 : original, miniature puis ligne ; photos récupérées sous « Photos de vos albums » ; stockage plein signalé, rien de perdu |
| UT-B5-03 | Unitaire | TF-B5-08 : à la déconnexion, les photos venues du stockage quittent l'appareil |
| UT-B5-05 | Unitaire | Relecture PR #50 : fichier refusé laissé sur l'appareil sans bloquer la file ; albums relus juste avant toute suppression |
| UT-B5-04 | Composant | Nuage : envoi des photos en cours, stockage plein |
| E2E-B5-01 à 06 | E2E | TF-B5-02 à 07, 09 : envoi, deuxième appareil (deux contextes de navigateur), retrait et album supprimé gardé, jauge et alerte à 80 %, accueil et confidentialité (FR, EN, sans requête), accessibilité et 360 px |

Tests modifiés (textes changés par EV-88, aucun supprimé) : E2E-MVP-01 et E2E-J35-09. Les simulations de Supabase des E2E sont dans `tests/e2e/cloud-helpers.ts`.

## 2.0.0-beta.6 – Lot « finitions » (D-66 à D-72)

| ID | Type | Vérifie |
|---|---|---|
| UT-B6-01 | Unitaire | TF-B6-04 : albums supprimés listés (le plus récent d'abord) ; restaurer les rend plus récents en ligne et les ramène ici |
| UT-B6-02 | Unitaire | TF-B6-07 : capture de plus de 5 Mo ou qui n'est pas une image refusée ; réduite à 2 000 px, réencodée en JPEG |
| E2E-B6-01 à 05 | E2E | TF-B6-01 à 03, 05 à 08 : textes de l'accueil et logiciels libres, albums supprimés et restauration, « Ouvrir le PDF », capture sans métadonnées dans le dossier du compte, refus d'un fichier qui n'est pas une image, accessibilité et 360 px |

Tests modifiés (textes changés par D-66, aucun supprimé) : E2E-ACC-01, E2E-ACC-02, E2E-B5-05 (7 sections dans « Confidentialité »).

## 2.0.0-beta.7 – « Supprimer définitivement » (D-73)

| ID | Type | Vérifie |
|---|---|---|
| UT-B7-01 | Unitaire | TF-B7-03 : seul un album déjà supprimé est effacé, en trace vide (filtre `deleted = true`) ; un album en usage, jamais ; rien d'effacé est signalé |
| UT-B7-02 | Unitaire | Relecture PR #54 : un album effacé quitte un appareil qui l'a encore, même modifié depuis, et n'est jamais renvoyé |
| E2E-B7-01 | E2E | TF-B7-01, 02 : confirmation irréversible, « Annuler » sans effet ; album effacé du serveur ; copies de ses seules photos retirées, celles d'un autre album gardées |

Textes modifiés : « Albums supprimés » (introduction) et « Confidentialité › Supprimer » (D-73 revient sur D-43).

## 2.0.0-beta.9 – correctif de la recette groupée B3-B8 (A-B-01 à A-B-04)

| ID | Type | Vérifie |
|---|---|---|
| UT-B9-01 à 04 | Unitaire | A-B-04 : une base locale par compte ; la base d'avant les comptes va à un seul compte (celui qui y a déjà sauvegardé, sinon le premier connecté) ; déconnecté, une base vide ; garde « les données ouvertes sont celles du compte » |
| UT-B9-05 | Unitaire | A-B-04 : aucune photo envoyée vers le stockage d'un compte dont les données ne sont pas ouvertes |
| UT-B9-06, 07 | Unitaire | A-B-01 : décompte des photos d'album pas en ligne (dossier à réautoriser / introuvable) ; le nuage ne dit « sauvegardé » que sans photo manquante |
| E2E-B9-01 | E2E | A-B-04 : un second compte sur le même appareil ne voit rien du premier et rien n'est envoyé ; le premier retrouve tout |
| E2E-B9-02 | E2E | A-B-01 : nuage « à compléter » avec le nombre de photos manquantes |
| E2E-B9-03, 04 | E2E (412 px) | A-B-02 : barre du haut accessible dans l'éditeur, fenêtre « Mon compte » au-dessus du panneau de photos ; avis envoyé avec et sans capture |
| E2E-B9-05 | E2E (360 px) | A-B-03 : titre long sans espace dans « Albums supprimés » |

## 2.0.0-beta.10 – correctif de la régression A-B9-01 (mémoire de synchronisation par base locale)

| ID | Type | Vérifie |
|---|---|---|
| UT-B10-01 | Unitaire | La base d'origine garde la mémoire existante de son propriétaire ; toute autre base démarre sans mémoire |
| UT-B10-02 | Unitaire | Un compte qui avait synchronisé, sur une base neuve, ne se souvient de rien ; ce qu'il écrit ne touche pas la mémoire des autres |
| UT-B10-03 | Unitaire | `planSync` : mémoire vide, rien n'est supprimé en ligne, tout est téléchargé |
| UT-B10-04 | Unitaire | `planSync` : sans date de synchronisation, aucun album n'est jamais marqué supprimé |
| UT-B10-05 | Unitaire | Base d'origine recréée : l'ancienne mémoire ne revient pas |
| E2E-B10-01 | E2E | Compte B synchronise un album, A se connecte, B revient sur une base neuve : l'album de B réapparaît, rien n'est supprimé en ligne |

Test modifié (aucun supprimé) : UT-J35-15 (la base s'ouvre en version 4 au lieu de 3, données conservées).

Tests modifiés (aucun supprimé) : UT-CLOUD-09 (le compte qui n'a pas sauvegardé depuis l'ancienne base en reçoit une vide) ; UT-B4-01 (« sauvegardé » une fois les photos comptées) ; l'aide E2E `cloud-helpers.ts` répond comme la sécurité par ligne (un compte ne lit que ses lignes) et connaît un second compte.

## 2.0.0-beta.11 – petit lot « accueil » et anomalies de la recette B9-B10

| ID | Type | Vérifie |
|---|---|---|
| UT-B11-01 | Unitaire | A-B10-02 : un album en ligne et absent ici est téléchargé, jamais marqué supprimé |
| UT-B11-02, 04, 05 | Unitaire | A-B10-02 : une suppression faite par la personne est notée avec elle ; oubliée si l'album revient, ou une fois connue en ligne |
| UT-B11-03 | Unitaire | A-B10-02 : un onglet reprend ce qu'un autre a créé, changé ou supprimé, et garde ce qui est plus récent chez lui |
| UT-B11-06, 07 | Unitaire | A-B10-04 : une ligne datée après son album n'est pas reprise sans fin, et peut toujours être supprimée |
| UT-B11-08 à 13 | Unitaire (vraie synchronisation, service simulé) | Relecture de la PR #61 : horloge en retard ; suppression hors ligne et modification ailleurs ; suppression pendant un envoi ou une relecture ; supprimé dans un onglet puis modifié dans un autre |
| E2E-B11-01, 02, 03 | E2E | A-B10-02 : deux onglets ; album créé ici ou ailleurs gardé ; vraie suppression transmise, puis annulée |
| E2E-B11-04 | E2E | A-B10-04 : pas de relecture en boucle |
| E2E-B11-05, 06 | E2E (360 px) | A-B10-03 : grand texte dans « Mes albums » ; A-B10-05 : message de l'avis visible clavier ouvert |
| E2E-B11-07 | E2E (360 px) | EV-116, D-87, D-88 : accueil allégé, FR et EN |

A-B10-01 (E2E-14) : le code était bon. Les photos synthétiques, hors de Git, dataient du 15/12 sur le PC alors que leur générateur avait changé le 19/12. `npm test` et `npm run e2e` les régénèrent désormais quand le générateur change.

Tests modifiés (aucun supprimé) : UT-CLOUD-01, 02, 06, 07, 08, UT-B7-02, UT-B10-03, 04 (`planSync` reçoit les suppressions faites par la personne, plus les albums connus) ; E2E-ACC-01, E2E-ACC-04, E2E-B4-01, E2E-B5-05 (un seul « Se connecter » et plus de section « Vos souvenirs, en sécurité », D-88).

## 2.0.0-beta.12 – suites de la fiche B11

| ID | Type | Vérifie |
|---|---|---|
| UT-B12-01, 02 | Unitaire | A-B11-02 : disque débranché distingué d'une photo disparue, dossier interrogé une seule fois par passage |
| UT-B12-03 à 06 | Unitaire (vraie synchronisation, service simulé) | A-B11-01 : album remis depuis une copie gardé ici et en ligne ; jamais à la place d'un album plus récent ; nouvelle identité après « Supprimer définitivement » ; une suppression faite ailleurs compte toujours |
| UT-B12-07 à 11 | Unitaire | Relecture de la PR #63 : la version supprimée plus récente que la copie revient ; suppression faite ailleurs après la remise ; copie remise alors que l'album est encore ici ; album réécrit par un autre onglet ; accès au dossier expiré distingué du disque débranché |
| E2E-B12-01 | E2E | A-B11-02 : dossier nommé, « Réessayer » sans puis avec le disque |
| E2E-B12-02 | E2E | A-B11-01 : copie téléchargée, album supprimé, copie remise |
| E2E-B12-03, 04 | E2E (360 px) | EV-117, EV-118 : capture avant le message, nouveau remerciement ; EV-119 : accueil sans « Simple, vraiment » |

Tests modifiés (aucun supprimé) : UT-B4-01, UT-B9-06, 07 (champ `unplugged` ajouté) ; E2E-B4, B6-, B9-04 et MVP (texte du remerciement).

## 2.0.0-beta.13 – page « Mon compte » et clés USB

| ID | Type | Vérifie |
|---|---|---|
| UT-B13-01 à 03 | Unitaire | A-B12-04 : le fichier d'une autre clé au même chemin n'est ni envoyé, ni imprimé, ni affiché ; A-B12-01 : la même photo part depuis un second dossier |
| E2E-B13-02 | E2E (360 px et PC) | EV-120 : page « Mon compte », trois blocs, FR et EN, texte à 150 %, accessibilité, « Retour » |
| E2E-B13-03 | E2E (dans E2E-B9-04) | L'avis garde l'écran d'où l'on vient |

Tests modifiés (aucun supprimé) : E2E-B4-06, E2E-B9-03, E2E-B12-02, E2E-MVP-01, E2E de la copie dans `j35` (page au lieu d'une fenêtre, nouveaux libellés, D-90) ; UT-B5-02 et UT-B12-01 (empreintes réelles des fichiers d'essai).

## 2.0.0-beta.14 – créer et composer

| ID | Type | Vérifie |
|---|---|---|
| UT-B14-01 | Unitaire | EV-50 : changer le format garde les pages ; le même format n'écrit rien |
| E2E-B14-01 | E2E (360 px) | EV-50, EV-51 : création par le nom seul, format changé après la mise en page |
| E2E-B14-02 | E2E (360 px) | EV-51 : coups de cœur par date, aucun puis trois, choix modifiable, texte à 150 % |
| E2E-B14-03 | E2E (360 px) | EV-28 : monter, descendre, annuler |

Tests modifiés (aucun supprimé) : E2E-J4-01 (format choisi sur la page de l'album, D-30), E2E-J35 des coups de cœur par période (dans « Ajouter des photos », D-31), E2E-B5-03 et un test de composant (nom lu « Retirer de l'album : … », qui contient le texte affiché).

## 2.0.0-beta.15 – solidité de la sauvegarde

| ID | Type | Vérifie |
|---|---|---|
| UT-B15-01, 02 | Unitaire | EV-73 : lecture par paquets de 500 ; au-delà de 1 000 albums, une version plus récente en ligne n'est jamais écrasée |
| UT-B15-03 à 05 | Unitaire | EV-73, EV-15 : un onglet à la fois ; un onglet bloqué n'arrête pas les autres ; se déconnecter met fin à l'attente |
| UT-B15-06 | Unitaire | A-B12-02 : copie restaurée après une suppression faite par un appareil dont l'horloge avance |
| UT-B15-07 | Unitaire | A-B12-03 : disque débranché pendant l'envoi, nommé aussitôt |
| UT-B15-08, 09 | Unitaire | Relecture de la PR #67 : on attend tant que l'autre onglet envoie ; photos retirées du stockage par lots de 50 |
| CT-B14-02 | Composant | Relecture de la PR #66 : coups de cœur sans date sûre annoncés |
| E2E-B15-01 | E2E, deux onglets | Chaque photo part une seule fois (sans le verrou, le test échoue : 11 envois au lieu de 6) |
| E2E-B15-02 | E2E | A-B12-03 : focus au clavier quand « Réessayer » finit hors ligne |

Aucun test modifié sur le fond : le service simulé répond maintenant par paquets (`tests/service.ts`).

## 2.0.0-beta.16 – export en pas à pas

| ID | Type | Vérifie |
|---|---|---|
| UT-B16-01 | Unitaire (dans UT-EXP-22) | D-97 : chaque endroit à vérifier, avec sa photo, sa case et l'autre page d'un doublon |
| E2E-B16-01 | E2E (360 px) | D-98 : les trois étapes, « Retour » d'une étape à la fois, mise en page intacte, texte à 150 %, accessibilité |
| E2E-B16-02 | E2E | PDF pour la famille : deux ou trois étapes selon le livre, fin sans la marche à suivre de l'imprimeur |
| E2E-B16-03 | E2E | EV-122, D-99 : tout restaurer, tout supprimer après confirmation, 30 jours annoncés |
| E2E-B16-04 | E2E (360 px) | A-B15-01 : le mois se lit en entier, texte à 130 % compris |

La règle des 30 jours (migration `20261222160000`) a été essayée sur une base Postgres à part : effacement après 31 jours et pas après 29, date impossible à fausser depuis un appareil.

Tests modifiés (aucun supprimé) : ceux de l'export dans `export`, `b6`, `j35`, `j48` et `heic` suivent les étapes et les nouveaux libellés (D-98).

## 2.0.0-beta.17 – ajouter des photos et déplacer les pages

| ID | Type | Vérifie |
|---|---|---|
| CT-B14-02 (repris) | Composant | EV-123 : un coup de cœur à la date estimée compte dans son mois ; ce qui est choisi hors de la période le reste |
| E2E-B17-01 | E2E (360 px) | EV-123 : période sur une ligne, seules ses photos, FR et EN, texte à 150 %, accessibilité |
| E2E-B17-02 | E2E (360 px) | EV-123 : le haut se réduit à une ligne en descendant, « Modifier » le rouvre, le bouton d'ajout reste visible |
| E2E-B17-03 | E2E (360 px) | EV-124 : pages par deux, ↑ et ↓, ouverture en grand et fermeture, texte à 150 %, accessibilité |

Tests modifiés (aucun supprimé) : `b14`, `b16`, `j35`, `j35-recette`, `b9` et `responsive` suivent les pages par deux (une paire s'ouvre avant d'y travailler) et la nouvelle barre de période. Pendant l'ajout, les filtres « Coups de cœur / Jamais utilisées » ne sont plus affichés : la marque « déjà dans un album » reste sur les photos.

## 2.0.0-beta.18 – dos du livre et tranche

| ID | Type | Vérifie |
|---|---|---|
| UT-B18-01 | Unitaire | EV-125 : le dos est à part, facultatif, et suit tous les changements de pages |
| UT-B18-02 | Unitaire | Titre de la tranche : celui de la couverture, sinon le nom de l'album |
| UT-B18-03 | Unitaire | Copie enregistrée puis restaurée avec le dos ; ancienne copie sans dos ; dos mal formé refusé |
| UT-B18-04 | Unitaire | Mesures publiées par Saal pour le 19 × 19, de 26 à 74 pages |
| UT-B18-05 | Unitaire | A-B18-01 : un album modifié et un album supprimé partent ensemble, avec les mêmes colonnes |
| E2E-B18-01 | E2E (PC) | Dos, tranche et devant à plat ; photo et texte gardés, annulés ; accessibilité |
| E2E-B18-02 | E2E (360 px) | Dos à la fin du livre, FR et EN, texte à 150 %, accessibilité |
| E2E-B18-03 | E2E | Couverture d'un seul tenant (PDF), devant et dos à part (JPG), dernière page du PDF pour la famille |

Test modifié (aucun supprimé) : UT-J3-01 compte sept modèles, dos compris.

## 2.0.0-beta.19 – logo Google

| ID | Type | Vérifie |
|---|---|---|
| E2E-B19-01 | E2E (360 px) | EV-126 : logo officiel chargé depuis l'app, couleurs demandées par Google, accessibilité, FR et EN |
| E2E-B19-02 | E2E (dans E2E-B16-03) | A-B18-04 : « Tout restaurer » séparé du premier album |

## 2.0.0-beta.20 – photos d'un dossier du téléphone

| ID | Type | Vérifie |
|---|---|---|
| UT-B20-01, 02 | Unitaire | D-103 : copie en attente, une fois, par compte, contrôlée par son contenu ; stockage plein et déconnexion |
| UT-B20-03 | Unitaire | D-104 : photos à sauvegarder d'ici ou d'un autre appareil ; alerte à l'export, dos compris |
| E2E-B20-01 | E2E (360 px) | A-B19-01 : accès au dossier perdu après un rechargement, redemandé à « Ajouter », photos en ligne |
| E2E-B20-02 | E2E (360 px) | D-103 : ajout sans réseau puis accès perdu ; les copies partent, puis sont effacées ; dossier intact |
| E2E-B20-03 | E2E (360 px) | D-104 : accès refusé, bandeau de l'album et « Terminer la sauvegarde », accessibilité, texte à 150 % |
| E2E-B20-04 | E2E (360 px) | D-104 : album ouvert sur un autre appareil, et export |
| E2E-B20-05 | E2E (360 px) | Relecture : Ambrea ouvert sans réseau, connexion en sommeil, les photos ajoutées sont aussi copiées puis envoyées |

La perte d'accès d'Android est simulée : à prouver sur un vrai téléphone (TF-B20-08).

## 2.0.0-beta.21 – écran d'ajout retouché, ajout direct, dos automatique

| ID | Type | Vérifie |
|---|---|---|
| UT-B21-01 | Unitaire | EV-131 : un coup de cœur au dos, différent du devant, sinon la dernière photo ; un dos fait à la main ne change pas |
| E2E-B21-01 | E2E (360 px) | EV-129 : en-tête réduit, coups de cœur sur une ligne puis « Retirer », bandeau plein, fin de liste, texte à 150 %, accessibilité |
| E2E-B21-02 | E2E (360 px) | EV-130 : un album créé s'ouvre sur l'ajout de photos ; « Annuler » et Retour |
| E2E-B21-03 | E2E (360 px) | EV-131 : le dos est rempli ; vidé à la main, il le reste quand on replace les photos |

Tests adaptés, aucun supprimé : le parcours « créer un album » passe par l'ajout de photos ; les tests du dos (B18) le vident d'abord ; les exports comptent une page de plus (le dos).

## 2.0.0-beta.22 – écran d'ajout sur un écran court

| ID | Type | Vérifie |
|---|---|---|
| E2E-B22-01 | E2E (360 × 610) | A-B21-01 à 03 : seule la liste défile et sa fin reste au-dessus du bandeau ; coups de cœur choisis sur une ligne ; mois sur une ligne à 150 % |
