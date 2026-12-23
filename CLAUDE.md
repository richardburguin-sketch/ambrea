# CLAUDE.md – Ambrea

Application web de création d'albums photo familiaux, sous la marque **Ambrea** (« Every moment, forever. »). Besoin complet : `docs/cahier-des-charges.md`. Design system : `docs/design-system.md`. Façon de travailler : `docs/harnais-de-pratiques.md`. Phase actuelle : **MVP 2.0 (bêta)** : photos sur les appareils, et les photos des albums aussi gardées chez Ambrea (D-54, 2.0.0-beta.5), compte Google obligatoire (code par e-mail développé mais masqué, D-58, D-61) pour tout sauf la page d'accueil, albums gardés en ligne (D-52, D-53).

## Utilisateurs

Une utilisatrice principale pas technicienne (puis la famille élargie, dont des grands-parents). Chaque écran doit être compréhensible sans aide. En cas de doute entre puissance et simplicité, choisir la simplicité.

**Smartphone first (D-17)** : chaque écran est conçu d'abord pour un téléphone (412 × 915), puis adapté à la tablette et au PC. Le bouton « Retour » du téléphone revient d'un écran ou ferme la fenêtre ouverte (`src/app/nav.ts` : tout nouvel écran passe par `useNav().go`, toute fenêtre par `Dialog` ou `useBackCloses`). Dans la bibliothèque, toucher une photo la sélectionne, l'appui long l'ouvre en grand (D-18).

## Stack

- Vite + React + TypeScript (`strict: true`)
- État : un store léger (Zustand), persistance IndexedDB (`idb`)
- i18n : `react-i18next` (fichiers `src/i18n/fr.json` et `src/i18n/en.json`), dates et nombres avec `Intl`
- Photos : File System Access API + repli `<input webkitdirectory>`, `exifr`, Web Worker pour l'indexation
- Mise en page : moteur en millimètres, rendu HTML/CSS ; glisser-déposer avec `@dnd-kit`
- Export : `pdf-lib`
- Style : feuilles CSS de l'application, avec uniquement les variables du design system (`src/ui/brand/tokens.css`) ; polices `@fontsource-variable/fraunces` et `@fontsource-variable/inter`, hébergées dans l'app
- Tests : Vitest + Testing Library, Playwright (Chromium), `@axe-core/playwright`

## Commandes

- `npm run dev` : serveur de développement
- `npm run lint` / `npm run typecheck` / `npm test` (Vitest) / `npm run e2e` (Playwright)
- `npm run verify` : tout ce qui précède. **Doit passer avant de déclarer une tâche terminée.**
- `npm run fixtures` : génère les photos synthétiques de test dans `tests/fixtures/photos/`

## Règles non négociables

1. **Photos d'origine en lecture seule.** Jamais de `createWritable`, `move`, `remove` ni de permission `readwrite` sur une source de photos. Les recadrages sont des réglages enregistrés dans l'album. Seules les copies d'Ambrea dans l'OPFS (`src/sources/copyStore.ts`, D-21) sont écrites et supprimées.
2. **Aucune vraie photo dans le dépôt.** Uniquement des photos synthétiques générées par script. `sample-photos/` (photos réelles pour essais locaux) est dans `.gitignore`.
3. **Aucune requête réseau vers un tiers** pendant l'utilisation, hors le service du compte (Supabase du projet : connexion, albums et stockage des photos d'album ; connexion Google ; D-52 à D-54) : pas d'analytics, pas de CDN au moment de l'exécution, polices auto-hébergées. La page d'accueil n'envoie rien pour un visiteur sans compte.
4. **Aucun texte écrit en dur dans l'interface** : tout passe par `t('…')`, avec la même clé en FR et en EN (vérifié par un test).
5. **Une photo est référencée, jamais copiée** dans un album. Elle peut figurer dans plusieurs albums. La légende appartient à l'album, pas à la photo.
   **Copie chez Ambrea (D-54, D-62 à D-65)** : connecté, chaque photo utilisée dans un album est aussi envoyée, en fichier d'origine avec sa miniature, dans le stockage privé du compte (Supabase, accès réservé au compte). Elle y reste tant qu'un album l'utilise (albums supprimés gardés en ligne compris), et l'album continue de la référencer par empreinte. Sur un autre appareil, elle apparaît comme source « Photos de vos albums ».
   **Exception (D-21)** : les photos choisies sur un téléphone avec « Choisir des photos » sont copiées une fois dans l'espace privé du navigateur (OPFS), parce que le téléphone ne permet pas de les relire après un rechargement. Ces copies ne sont jamais modifiées, sont supprimées avec leur source, et l'album continue de les référencer par empreinte.
   **Copie en attente (D-103)** : une photo d'un dossier ajoutée à un album est aussi copiée dans l'OPFS, le temps de son envoi en ligne seulement (`src/cloud/outbox.ts`) ; la copie est effacée dès que la photo est en ligne ou qu'aucun album ne l'utilise.
6. **Hors périmètre du MVP 2.0** : partage et quasi-doublons (photos ressemblantes, rafales) prévus en V1, visages en V2, vente et paiement en V3. Ne pas les coder sans validation. Supabase et la connexion Google sont en place (D-47, D-52, D-53) ; Google Drive attend son cadrage (EV-98, D-92 à D-96). **HEIC** est pris en charge depuis la 0.8 (D-20, D-48 : libheif en WebAssembly, hébergé dans l'app, chargé à la demande).
   **Photos masquées (D-23)** : les captures d'écran sont masquées par défaut (nom, forme d'écran sans appareil photo) ; toute photo peut être masquée ou réaffichée ; c'est un réglage d'affichage suivi par empreinte, rien n'est touché sur le disque.
   **Copies identiques (décisions D-10 puis D-13, 13/12/2026)** : dédoublonnage **natif**, toujours actif, sans option à cocher. Les fichiers au contenu identique (même empreinte) ne s'affichent qu'une fois. Rien n'est jamais supprimé ni déplacé sur le disque : c'est un regroupement à l'affichage. Un avertissement prévient quand un dossier choisi contient, ou se trouve dans, un dossier déjà ajouté.
7. **Respect du design system** : aucune couleur écrite en dur hors de `src/ui/brand/tokens.*` (test UT-DS-01) ; l'ambre n'est jamais une couleur de texte ; la devise « Every moment, forever. » n'est jamais traduite.

## Marque et design system (résumé de `docs/design-system.md`)

- **Look « Light & Airy »** : blanc `#FDFDFC` et gris clair `#F4F3F1` sur environ 90 % de l'écran ; l'ambre `#E8A33D` uniquement pour le logo, le bouton principal et la sélection ; texte Ink `#2B2420`, secondaire Stone `#6B6560`, accent et focus Resin `#7A4A1E`. Toujours via les variables `--amb-*`.
- **Intégration « Warm »** : la marque apparaît à l'accueil et dans les écrans vides (`AmbreaSymbol` + « Your first album is waiting. »), dans les titres d'albums (Fraunces) et la notification « Saved. » (D-46, provisoire). L'éditeur d'album reste neutre.
- **Typographie** : Fraunces pour le nom et les titres, Inter pour tout le reste ; texte courant 17 px minimum.
- **Logos** : `AmbreaWordmark` dans la barre d'application, `AmbreaSymbol` pour l'accueil et les écrans vides, monogramme pour le favicon (`public/favicon.svg`).
- **Ton** : chaleureux, simple, jamais technique ; vouvoiement en français.
- **Album imprimé** : mention « Made with Ambrea » sur la dernière page (au dos du livre s'il est rempli et imprimé avec la couverture, D-102), activée par défaut et désactivable.

## Architecture (cible)

```
src/
  app/            routes, layout, barre d'application (sélecteur FR | EN)
  i18n/           fr.json, en.json, configuration
  sources/        interface PhotoSource + LocalFolderSource (+ FileInputSource pour le repli et les tests)
  indexing/       worker d'indexation, EXIF, empreinte, miniatures
  library/        galerie virtualisée, favoris, filtres
  albums/         modèle Album, store, persistance
  editor/         modèles de page (JSON), moteur mm, recadrage, undo/redo
  export/         profils imprimeur, PDF, JPG, import/export JSON
  ui/             composants partagés et accessibles
    brand/        tokens.css, tokens.ts, Logo.tsx (design system Ambrea)
tests/
  unit/  components/  e2e/  fixtures/
```

- Modèles de page décrits en JSON (cases et zones de texte en % de la page), faciles à ajouter.
- Un album sérialisé porte un champ `schemaVersion`, et une migration est prévue dès la v1.

## Conventions

- Code, noms et commentaires en anglais ; interface et documentation utilisateur en FR/EN ; échanges avec Richard en français.
- Commits au format Conventional Commits (`feat:`, `fix:`, `test:`…). Une branche et une PR par jalon.
- Chaque fonctionnalité arrive avec ses tests (identifiants du plan de tests en commentaire : `// UT-07`).
- Composants accessibles : rôles ARIA, navigation au clavier, contraste AA.
- Ne pas ajouter de dépendance lourde sans le justifier dans la PR.

## Harnais de pratiques (résumé de `docs/harnais-de-pratiques.md`)

**Toujours commencer par `docs/ETAT.md`.** Mode économe (harnais § 10) : voie rapide pour les correctifs (`/correctif`), E2E avant recette manuelle, réponses courtes, une session par étape, `/clear` entre deux tâches. Le dépôt est la seule source de vérité des documents.

Chaque jalon suit 8 étapes, et n'est terminé qu'une fois les 8 faites :

1. Cadrer : décisions posées à Richard avec une recommandation.
2. Écrire la campagne de tests fonctionnels (TF) **avant** de coder.
3. Développer sur une branche, avec les tests de chaque fonctionnalité.
4. Intégrer : PR en français, CI verte, **relecture hors contexte avec revue de sécurité**, fusion, contrôle de mise en ligne de 2 minutes.
5. Recetter sur le banc Linux (harnais § 3 quinquies) : profil Chrome de recette et S20, compte `ambrea.recette`, vraie bibliothèque par sa vue en lecture seule ; jamais le Chrome de tous les jours de Richard. Inclure le contrôle « grands-parents » (zoom 150 %, clavier) et les formats tablette et smartphone. Pour un jalon visible, remettre une fiche de test utilisatrice.
6. Corriger : chaque anomalie a un identifiant, un test et un correctif.
7. Rendre compte : rapport court dans `docs/tests/rapports/`.
8. Clore : rétrospective, indicateurs, `docs/TRAJECTOIRE.md` et `docs/ETAT.md` à jour.

**Jalons par lots (harnais § 1 bis, D-100)** : deux ou trois jalons aux décisions déjà prises, développés d'affilée (une version, une campagne et une PR chacun), puis une relecture, un accord de mise en ligne, une recette et une fiche communes.

Règles associées :

- **Protéger les données de Richard** : sauvegarde avant tout test destructif, jamais de suppression sans accord. Favoris et albums suivent l'empreinte de la photo, pas son chemin.
- **Aucun écart sans trace** : tout écart, reste à faire ou idée va au registre des évolutions de `docs/TRAJECTOIRE.md`.
- **Alerter pour ralentir** le développement si les tests ne suivent plus.

## Quand demander

Ne jamais modifier quoi que ce soit sous `/media/richard/Lab/Photos` (l'ancien `D:\Photos` ; interdit aussi par `.claude/settings.json`). Demander avant de : modifier une règle non négociable, élargir le périmètre du MVP, changer de bibliothèque structurante, modifier un token du design system, ou supprimer un test existant.
