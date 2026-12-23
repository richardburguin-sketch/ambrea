# Cahier des charges – Ambrea (application « Albums photo famille »)

| Version en vigueur | Date | Statut |
|---|---|---|
| **v0.9** | 23/12/2026 | Journal des décisions à jour jusqu'à D-105 (le dépôt fait foi, D-15) ; MVP 2.0 en bêta (2.0.0-beta.22) |

> Règles de gestion des versions et façon de travailler : `docs/harnais-de-pratiques.md` (§ 5) ; plan d'évolution : `docs/TRAJECTOIRE.md`. Les versions v0.2 à v0.5 sont figées dans le Drive (`Archives/`) ; les suivantes sont dans l'historique Git.
> Les idées issues du marché sont suivies à part dans `backlog-idees-marche.md`.

## Historique des versions

| Version | Date | Changements | Archive |
|---|---|---|---|
| v0.1 | 12/12/2026 | Version initiale : un seul foyer, sources D: et Google Drive, 100 % navigateur, modèles 1/2/4 photos, légendes propres à l'album, export imprimeur | Non archivée (remplacée par la v0.2, qui en reprend tout le contenu) |
| v0.2 | 12/12/2026 | Plusieurs utilisateurs avec leur compte Google ; partage nominatif ; menus « Mes albums » et « Partagés avec moi » ; bascule FR/EN ; contraintes Google Photos et Drive ; service en ligne Supabase ; 15 idées du marché | `Archives/cahier-des-charges-v0.2.md` |
| v0.3 | 12/12/2026 | Décision D-01 : partage **album par album uniquement**. Décision D-02 : reconnaissance des visages **en local seulement, sur activation explicite** (nouveau § 5.7). Idées du marché déplacées dans un document dédié. Ajout d'un journal des décisions (§ 12) | `archives/cahier-des-charges-v0.3.md` |
| v0.4 | 12/12/2026 | Nom de l'application : **Ambrea** (D-06). Nouveau § 13 « Identité de marque et design system » : devise, positionnement, logos, palette « Light & Airy » (D-07), intégration « Warm » (D-08), impression via des partenaires et mention « Made with Ambrea » (D-09). Exigence non fonctionnelle « Respect du design system ». Nouveau § 14 « Avancement du POC » | `Archives/cahier-des-charges-v0.4.md` |
| v0.5 | 13/12/2026 | Décision **D-10** : regroupement des **copies identiques** par une option « Dédoublonnage automatique », les quasi-doublons restant en V1 (§ 5.2). Décision **D-11** : dépôt et adresse renommés `ambrea` (point ouvert n° 6 clos). Décision **D-12** : harnais de pratiques et Trajectoire adoptés. § 14 mis à jour (J1.5 et J2 livrés) | `Archives/cahier-des-charges-v0.5.md` |
| v0.6 | 13/12/2026 | Décision **D-13** : dédoublonnage des copies identiques **natif**, sans option (remplace l'option de D-10). Décision **D-14** : cadrage de J3 (6 modèles de page, remplissage automatique, vue en double page). § 5.2 et § 14 mis à jour | – |
| v0.7 | 21/12/2026 | Décisions D-14 à D-60 tenues dans le journal (§ 12) depuis le 13/12 ; MVP 2.0 en bêta : service en ligne, accueil et connexion obligatoire (D-52, D-53), stockage B + C (D-54), connexion Google + code par e-mail (D-55, D-58) | Étiquette Git `cdc-v0.7` |
| **v0.8** | 21/12/2026 | Pistes de trajectoire (D-75 à D-82) : originaux dans le cloud de l'utilisateur (D-75, revient en partie sur D-54), rangement après confirmation (D-76, modifiera la règle de lecture seule), marque blanche en cible (D-77), IA de l'utilisateur (D-78), ambition entreprise (D-79), connexions ensemble (D-80), MVP 3 (D-81), entreprise en V3 et tests en famille d'ici là (D-82). Détail : `docs/pistes-trajectoire-2026-12-21.md` | – |
| **v0.9** | 23/12/2026 | Décisions D-83 à D-105 : partage et mise en commun en V1, clouds des utilisateurs (D-92 à D-96), « Mon compte » en page (D-90), export en pas à pas (D-98), albums supprimés gardés 30 jours (D-99), dos du livre (D-102), photos d'un dossier du téléphone et sauvegarde (D-103, D-104), ajout de photos (D-101, D-105) | Version en vigueur |

---

## 1. Objectif

**Ambrea** (« Every moment, forever. ») est une application web, simple et intuitive, ouverte à **toute la famille**. Chaque membre peut :

1. se connecter avec **son propre compte Google** ;
2. parcourir **ses propres photos** : son Google Drive, son Google Photos, un dossier de son PC ou un disque externe ;
3. créer et mettre en page **ses albums** (modèles de page, légendes, recadrage) ;
4. **partager nominativement un album** avec d'autres membres de la famille, et consulter les albums partagés avec lui ;
5. exporter un album pour l'imprimer chez un prestataire ;
6. utiliser l'application **en français ou en anglais**.

## 2. Utilisateurs et contexte d'usage

| Élément | Valeur |
|---|---|
| Utilisateurs | La famille élargie : quelques dizaines de comptes au plus. Richard est administrateur |
| Profil type | Pas technicien. Utilisatrice principale : la femme de Richard |
| Poste | Un PC sous Windows ou un Mac, dans Chrome ou Edge. Une tablette pour consulter les albums (V2) |
| Installation | **Aucune** : 100 % navigateur |

## 3. Contraintes structurantes

- **C1 – 100 % navigateur pour l'utilisateur** : rien à installer. Pour gérer les comptes et les partages, l'application s'appuie sur un **service en ligne hébergé** (base de données, connexion, stockage) : voir § 7.
- **C2 – Photos d'origine en lecture seule** : l'application ne modifie, ne déplace et ne supprime jamais une photo d'origine, où qu'elle soit. Les recadrages ne sont que des réglages enregistrés dans l'album.
- **C3 – Cloisonnement** : chaque utilisateur ne voit **que ses propres photos et albums**, plus les albums qu'un autre utilisateur lui a **explicitement et nominativement** partagés.
- **C4 – Volume** : de l'ordre de 20 Go par utilisateur, en JPEG et HEIC. Les vidéos sont hors périmètre au départ.
- **C5 – Plusieurs PC** : les albums se retrouvent sur n'importe quel PC, une fois connecté.
- **C6 – Langues** : interface entièrement disponible en français et en anglais, avec bascule instantanée.
- **C7 – Données personnelles** : il s'agit de photos de famille, avec des enfants. Les données sont hébergées dans l'UE, réduites au strict nécessaire, et chaque utilisateur peut supprimer son compte et ses données (RGPD).

### Contraintes imposées par Google (vérifiées en décembre 2026)

| Source | Ce que Google autorise | Conséquence pour l'application |
|---|---|---|
| **Google Photos** | Depuis le 31/03/2025, une application tierce ne peut plus parcourir la bibliothèque d'un utilisateur. Il faut passer par le **Google Photos Picker** : une fenêtre Google dans laquelle l'utilisateur choisit des photos ou un album entier | Pas de galerie complète de Google Photos dans l'application. Bouton « Importer depuis Google Photos » qui ouvre le Picker |
| **Google Drive – lecture de tout le Drive** | Droit de lecture complète (`drive.readonly`) **classé « restreint »** : vérification par Google, et audit de sécurité annuel payant si les données passent par un serveur | Acceptable seulement en **mode « test »**, limité à 100 utilisateurs déclarés nominativement, avec un écran d'avertissement Google à la connexion. Convient à un cercle familial |
| **Google Drive – fichiers choisis** | Droit `drive.file` **non sensible** : accès aux seuls fichiers choisis dans le **Google Picker**. Choisir un dossier ne donne pas accès aux fichiers qu'il contient | L'utilisateur sélectionne ses photos (sélection multiple) dans le Picker. Fonctionne même si l'application s'ouvre un jour au-delà de la famille |
| **Disque local / externe** | API navigateur File System Access (Chrome/Edge), en lecture seule | Galerie complète du dossier choisi, sans rien installer |

**Principe retenu** :
- en mode « cercle familial » (mode test Google, utilisateurs déclarés), galerie complète des dossiers Drive choisis ;
- mode « fichiers choisis » (`drive.file` + Pickers) conçu dès le départ, pour ne pas dépendre du mode test.

## 4. Comptes, partage et droits

### 4.1 Connexion
- Bouton « Se connecter avec Google », l'identité étant gérée par le service en ligne.
- Au premier lancement, l'utilisateur relie une ou plusieurs sources : son Drive, son Google Photos, un dossier local.
- Page « Mon compte » : sources reliées, langue, reconnaissance des visages (activée ou non, § 5.7), déconnexion, **export et suppression de mes données**.

### 4.2 Modèle de partage (décision D-01)
- Le partage se fait **uniquement album par album**. Il n'y a **pas de partage de bibliothèque** : personne ne peut voir l'ensemble des photos d'un autre utilisateur.
- Le propriétaire invite une personne **par son adresse Google**. Elle reçoit une invitation par e-mail ; l'album apparaît dans son espace dès qu'elle se connecte.
- Deux niveaux de droits :
  - **Lecteur** : feuilleter l'album, le télécharger en PDF de partage, réagir et commenter (V2) ;
  - **Co-auteur** : modifier la mise en page et les légendes, et ajouter **ses propres** photos à l'album.
- Le propriétaire peut retirer un partage à tout moment. L'accès est alors coupé immédiatement.
- **Comment les photos sont montrées au destinataire** : les photos d'origine restent privées (son Drive, son disque). Quand un album est partagé, l'application stocke dans le service en ligne une **copie redimensionnée** de chaque photo utilisée (environ 2 000 px, suffisant pour l'écran), accessible uniquement aux personnes autorisées. Ces copies sont supprimées quand le partage est retiré ou quand la photo sort de l'album. L'export PDF haute définition reste réservé au propriétaire, qui a accès aux originaux.

### 4.3 Navigation
Barre latérale :
- **Mes albums photos**
- **Albums photos partagés avec moi**, avec le nom du propriétaire et le niveau de droit
- **Ma bibliothèque**, par source : Drive, Google Photos, dossier local
- **Personnes**, si la reconnaissance des visages est activée (§ 5.7)
- **Favoris**
- **Corbeille** des albums supprimés, conservés 30 jours

Barre d'application : recherche, **sélecteur de langue FR | EN**, avatar et menu du compte.

### 4.4 Bascule français / anglais
- Un sélecteur soigné dans la barre d'application, de type pastille à deux positions « FR | EN » (pas de drapeaux, l'anglais n'étant pas propre à un pays).
- Bascule **instantanée, sans recharger la page** ; la langue est mémorisée dans le profil.
- Par défaut, la langue du navigateur.
- Traduit : tous les libellés, messages, dates et formats (« 14 juillet 2024 » / « July 14, 2024 »), et les noms des modèles de page.
- Non traduit : **les contenus saisis** (titres, légendes, noms des personnes), qui restent dans la langue de l'utilisateur.
- Technique : `react-i18next`, avec des fichiers de traduction `fr.json` et `en.json`. Aucun texte écrit en dur dans le code, vérifié automatiquement par un test.

## 5. Périmètre fonctionnel

### 5.1 Bibliothèque de photos
- Indexation progressive : EXIF (date, orientation, GPS) et miniatures en cache dans le navigateur.
- Galerie fluide avec plus de 5 000 photos, en vues par **année / mois / événement**.
- Affichage en grand, avec navigation au clavier.
- Photos issues de Google Photos : importées via le Picker et ajoutées à la bibliothèque de l'application (avec mention de leur provenance).

### 5.2 Aide au tri
| Fonction | Lot |
|---|---|
| Favoris ★ et filtre | MVP |
| Badge « dans N albums » et filtre « jamais utilisée » | MVP |
| Filtres : période, source, orientation | MVP |
| Regroupement automatique par événement (photos proches dans le temps) | V1 |
| Copies identiques (même fichier) regroupées à l'affichage, de façon native et toujours active (D-10, D-13) | POC (v0.4.2) |
| Doublons et rafales (empreinte visuelle) : garder la meilleure | V1 |
| Détection du flou | V2 |
| « Meilleurs moments » : présélection automatique d'un événement | V2 |
| Filtre « Personne » (reconnaissance des visages, § 5.7) | V2 |

### 5.3 Gestion des albums
- Créer, renommer, dupliquer, archiver, supprimer (avec corbeille).
- Format d'album choisi à la création (voir § 6).
- Mode « panier » : depuis la galerie, envoyer des photos dans l'album en cours.
- Une photo est **référencée**, jamais copiée (sauf la copie de partage, § 4.2). Elle peut figurer dans plusieurs albums.
- Plusieurs albums ouverts en parallèle, avec bascule rapide.

### 5.4 Mise en page
- **Modèles de page** :
  - 1 photo : pleine page ; centrée avec légende ; avec marge et légende à côté ;
  - 2 photos : côte à côte avec légende ; une grande et une petite ; superposées ;
  - 4 photos : grille 2×2 avec légende ; une grande et trois petites ;
  - double page panoramique ;
  - couverture : photo, titre, sous-titre ; titre sur la tranche si le format le permet.
- **Remplir automatiquement** : le modèle est choisi selon l'orientation des photos et le regroupement par événement.
- **Recadrage et zoom intuitifs** : clic, puis glisser pour déplacer la photo dans sa case, molette ou curseur pour zoomer, double-clic pour réinitialiser. Échange de photos par glisser-déposer.
- Réorganisation des pages par glisser-déposer.
- Alerte de **qualité d'impression** quand une photo passerait sous 200 dpi.
- **Thème d'album** : fond et police (choix limité et harmonieux).
- **Annuler / rétablir**, sauvegarde automatique.

### 5.5 Légendes
- La légende **appartient à l'album**, pas à la photo.
- Elle s'affiche dans une zone de texte prévue par le modèle de page, avec un indicateur de longueur.

### 5.6 Export
- **PDF prêt à imprimer** selon un profil imprimeur : dimensions, fond perdu, 300 dpi, sRGB, polices intégrées, nombre de pages pair.
- **Export JPG page par page**, pour les imprimeurs qui ne prennent pas de PDF.
- **PDF de partage** léger.

### 5.7 Reconnaissance des visages (décision D-02 – lot V2)
Les règles suivantes sont **impératives** : il s'agit de données biométriques au sens du RGPD (art. 9), qui concernent notamment des enfants.

| Règle | Détail |
|---|---|
| **Désactivée par défaut** | Chaque utilisateur l'active lui-même dans « Mon compte », après un écran d'information clair (FR/EN) sur ce qui est calculé et où |
| **100 % local** | La détection et la comparaison des visages se font **dans le navigateur** (modèle chargé localement, par exemple MediaPipe ou face-api en WebAssembly/WebGL). **Aucune photo ni empreinte de visage n'est envoyée** au service en ligne ni à un tiers |
| **Stockage local** | Les empreintes faciales et les noms donnés aux personnes sont stockés **uniquement** dans le navigateur (IndexedDB). Sur un autre PC, l'analyse est à refaire ou les données sont absentes |
| **Pas de partage** | Les regroupements de personnes ne sont jamais transmis avec un album partagé. Un destinataire ne voit ni les noms ni les regroupements |
| **Réversible** | Bouton « Désactiver et effacer » qui supprime immédiatement toutes les données de visages de ce navigateur |
| **Usage limité** | Uniquement pour filtrer ses propres photos (« toutes les photos de Léa ») et aider au tri. Pas d'identification automatique sans confirmation de l'utilisateur |
| **Vérification** | Test automatique qui contrôle qu'aucune requête réseau ne contient de données de visages |

## 6. Formats d'album et imprimeurs

| Imprimeur | Album déjà mis en page accepté ? | Remarques |
|---|---|---|
| **Saal Digital** | Oui : PDF ou JPG via la boutique en ligne | Fichiers de 200 Mo maximum. **Recommandé pour le 1er profil** |
| **Blurb** | Oui : offre « PDF to Book » | Formats de 18×18 à 33×28 cm ; nombre de pages pair |
| **Flexilivre** | Oui : PDF accepté | Acteur français |
| **CEWE** | Avec un outillage InDesign imposé | Contournement par l'export JPG |
| **Photobox** | Pas d'import PDF identifié | Contournement par l'export JPG pleine page |

Formats de départ : **carré 30×30 cm**, **paysage environ 28×21 cm**, **carré 20×20 cm**. Le moteur travaille en millimètres et les formats sont paramétrables.

## 7. Architecture proposée

| Brique | Choix proposé | Rôle |
|---|---|---|
| Application | Site statique Vite + React + TypeScript, hébergé en HTTPS (Cloudflare Pages, Netlify ou GitHub Pages) | Interface, accessible par une URL |
| **Service en ligne** | **Supabase** (région UE) : connexion Google, base Postgres avec règles d'accès par ligne, stockage de fichiers. Alternative : Firebase | Comptes, albums, partages, copies de partage |
| Cloisonnement | Règles d'accès par ligne (RLS) : on ne lit un album que si l'on en est propriétaire ou destinataire d'un partage. Même règle pour le stockage des copies | Garantit C3 au niveau des données, pas seulement de l'interface |
| Accès à Google Drive | Google Identity Services + Picker + Drive API, appelés **depuis le navigateur**. Les photos d'origine ne passent pas par le serveur | Limite les obligations Google (audit) et l'exposition des données |
| Accès à Google Photos | Google Photos Picker API | Seule voie autorisée depuis 2025 |
| Accès au disque local | File System Access API, en lecture seule | Disque D: et dossiers du PC |
| Index, miniatures, visages | IndexedDB / OPFS, propres à chaque navigateur | Rapidité ; données de visages jamais envoyées au serveur (§ 5.7) |
| Albums | Stockés dans Postgres (JSON de mise en page), avec un historique des versions | Plusieurs PC, partage, co-édition |
| Co-édition | Verrou souple par page (« Marie modifie cette page ») et rafraîchissement en temps réel | Éviter les conflits sans complexité excessive |
| Langues | `react-i18next` et `Intl` pour dates et nombres | C6 |
| Export PDF | `pdf-lib`, généré dans le navigateur à partir des originaux | Haute définition, réservé au propriétaire |
| Invitations par e-mail | Envoi par le service en ligne (fonction serveur et service d'e-mails) | Notifier le destinataire |

### Schéma de données côté serveur (simplifié)

```text
profiles(id, email, display_name, locale, created_at)
sources(id, owner_id, type[local|drive|gphotos], label, settings)
photos(id, owner_id, source_id, source_ref, fingerprint, taken_at, width, height, gps, favorite)
albums(id, owner_id, title, format_profile, theme, layout_json, updated_at, deleted_at)
album_shares(album_id, grantee_email, grantee_id, role[viewer|coauthor], invited_at, accepted_at)
album_assets(album_id, photo_id, share_copy_path)   -- copies de partage redimensionnées
album_versions(album_id, version, layout_json, author_id, created_at)
```

Les données de visages **n'ont pas de table côté serveur**. Elles vivent uniquement dans le navigateur (`faces`, `persons` en IndexedDB).

Mise en page (`layout_json`) : liste des pages, chacune avec un modèle, des cases (photo et recadrage `{x, y, zoom}`) et des légendes (`captions`).

## 8. Fonctionnalités inspirées du marché

Suivies dans un document dédié : **`backlog-idees-marche.md`**. Celles qui sont retenues sont reportées dans les lots du § 9.

## 9. Découpage en lots

| Lot | Contenu |
|---|---|
| **MVP** (usage par Richard et sa femme) | Connexion Google ; Supabase ; source locale et Drive (mode cercle familial) ; galerie ; favoris ; plusieurs albums ; modèles 1/2/4 photos avec légende ; remplissage automatique ; aperçu ; **bascule FR/EN** ; menus « Mes albums » et « Partagés avec moi » (vide au départ) ; **pérennité : aucun album supprimé sans accord, archive réimprimable, format versionné (D-41)** ; épreuve économique |
| **V1** (ouverture à la famille) | **Partage album par album, lecteur et co-auteur**, invitations par e-mail, copies de partage ; Google Photos Picker ; recadrage et zoom ; événements ; doublons ; alerte de qualité ; export PDF Saal Digital et JPG ; liseuse en ligne ; modèle « Livre de l'année » **avec création automatique par intention (IDEA-01, D-42)** ; relecture par un proche et orthographe (D-40) ; exemplaires « grands-parents » ; dates imprimées ; corbeille ; historique des versions |
| **V2** | **Reconnaissance des visages en local (§ 5.7)** ; idées du backlog marquées V2 ; détection du flou ; profils imprimeurs supplémentaires ; tablette |

## 10. Exigences non fonctionnelles

- **Simplicité** : actions courantes en 1 ou 2 clics ; vocabulaire non technique dans les deux langues.
- **Performance** : galerie fluide avec 8 000 photos ; première indexation de quelques minutes, pouvant être reprise ; ouverture suivante en moins de 3 secondes.
- **Sécurité** : cloisonnement garanti par des règles en base (testées automatiquement) ; aucune écriture sur les sources d'origine ; photos d'origine jamais envoyées au serveur, seules les copies de partage le sont ; HTTPS partout.
- **RGPD** : hébergement UE ; export et suppression des données par l'utilisateur ; information claire sur ce qui est stocké ; reconnaissance des visages uniquement en local et sur activation explicite (§ 5.7).
- **Smartphone first (D-17)** : chaque parcours fonctionne d'abord sur un téléphone, d'une main, sans zoom ; boutons principaux sur une ligne, zones tactiles de 48 px au moins, actions principales à portée du pouce ; le bouton « Retour » du téléphone revient d'un écran (ou ferme la fenêtre ouverte) et ne fait jamais quitter Ambrea par surprise.
- **Accessibilité** : contraste, navigation au clavier, tailles de texte lisibles (grands-parents).
- **Principes produit (D-43)** : rien n'est supprimé sans l'accord de l'utilisateur (D-41) ; aucune commande ni aucun envoi automatique ; aucune retouche appliquée sans le dire (toute amélioration est proposée, avec aperçu avant / après) ; export toujours en pleine définition depuis l'original ; aperçu du livre à l'échelle réelle avant export ; parité téléphone / PC sur les gestes clés.
- **Respect du design system** : l'interface utilise exclusivement les tokens Ambrea (§ 13) ; aucune couleur écrite en dur ; contraste AA ; vérifié par des tests automatiques (UT-DS-01 à 03).

## 11. Points ouverts

1. **Imprimeur cible** (proposition : Saal Digital).
2. **Comptes techniques à créer** : projet Google Cloud (écran d'autorisation, liste des utilisateurs de test), compte Supabase, hébergement du site, éventuellement un nom de domaine.
3. **Coût** : les offres gratuites de Supabase et de l'hébergeur devraient suffire pour une famille. À confirmer selon le volume des copies de partage.
4. ~~Le disque D: sera-t-il branché sur le PC de la femme de Richard ?~~ **Clos** par D-17 : `D:` est le disque externe de Richard, un cas d'usage parmi d'autres ; le téléphone passe en premier.
5. **Nom de domaine** pour Ambrea (pistes : ambrea.app, ambrea.photos, monambrea.fr) et dépôt de marque, seulement si l'application s'ouvre au-delà de la famille.
6. ~~Renommage du dépôt~~ : **clos** par la décision D-11 (13/12/2026).

## 12. Journal des décisions

| ID | Date | Décision | Conséquences |
|---|---|---|---|
| D-01 | 12/12/2026 | Partage **album par album uniquement** pour le moment, pas de partage de bibliothèque | § 4.2 ; aucune table de partage de bibliothèque ; à réexaminer après la V1 si besoin |
| D-02 | 12/12/2026 | Reconnaissance des visages **acceptée en local seulement**, désactivée par défaut, activée explicitement par chaque utilisateur, réversible | § 5.7 ; lot V2 ; aucune donnée de visage côté serveur |
| D-03 | 12/12/2026 | Photos d'origine en lecture seule ; recadrages enregistrés comme réglages | C2 |
| D-04 | 12/12/2026 | Légende propre à l'album, intégrée au modèle de page | § 5.5 |
| D-05 | 12/12/2026 | 100 % navigateur pour l'utilisateur, avec un service en ligne Supabase (UE) pour les comptes et les partages | C1, § 7 |
| D-06 | 12/12/2026 | Nom de l'application : **Ambrea**, écriture anglaise uniquement ; devise **« Every moment, forever. »**, en anglais et jamais traduite | § 1, § 13 ; clé i18n `brand.tagline` identique en FR et EN |
| D-07 | 12/12/2026 | Palette **« Light & Airy »** : blanc et gris clair dominants, ambre en touches (logo, bouton principal, sélection), jamais pour du texte | § 13.3 ; tokens `--amb-*` ; test UT-DS-01 |
| D-08 | 12/12/2026 | Intégration de la marque **« Warm »** : marque visible à l'accueil, dans les écrans vides, les titres d'albums et la confirmation de sauvegarde ; éditeur d'album neutre | § 13.4 |
| D-09 | 12/12/2026 | Communication : albums « prêts à imprimer via nos partenaires imprimeurs », sans citer d'imprimeur ni de format. Mention « Made with Ambrea » sur la dernière page de l'album imprimé, **activée par défaut et désactivable** | § 13.5 ; § 6 reste la référence technique interne |
| D-10 | 13/12/2026 | **Copies identiques** : option « Dédoublonnage automatique », proposée là où l'on choisit un dossier, cochée par défaut et décochable ; les fichiers au contenu identique ne s'affichent qu'une fois. Rien n'est supprimé ni déplacé. Les quasi-doublons (rafales, retouches) restent en V1 | Règle n° 6 du `CLAUDE.md` amendée ; § 5.2 ; v0.4.1 ; avertissement quand un dossier choisi en contient un déjà ajouté |
| D-11 | 13/12/2026 | Dépôt GitHub et adresse renommés **`ambrea`** : https://richardburguin-sketch.github.io/ambrea/ | Base du navigateur conservée sous son nom technique d'origine, pour garder les bibliothèques déjà analysées |
| D-12 | 13/12/2026 | **Harnais de pratiques** (cycle de jalon en 8 étapes, relecture hors contexte avec revue de sécurité, recette commune, fiche utilisatrice) et **Trajectoire** (plan d'évolution version après version) adoptés comme cadre de travail durable | `00 Pilotage/` ; résumé dans le `CLAUDE.md` du dépôt |
| D-13 | 13/12/2026 | **Dédoublonnage natif** : les copies identiques ne s'affichent qu'une fois, toujours, sans case à cocher. Remplace l'option prévue par D-10. Rien n'est supprimé ni déplacé sur le disque | Règle n° 6 du `CLAUDE.md` ; v0.4.2 ; l'avertissement « dossier imbriqué » est conservé |
| D-14 | 13/12/2026 | **Cadrage de J3 (éditeur)** : 6 modèles de page pour le POC (1 photo pleine page, 1 photo avec légende, 2 côte à côte, 1 grande et 1 petite, grille de 4, couverture) ; **remplissage automatique** inclus ; **vue en double page** comme un livre ouvert | § 5.4 ; les autres modèles du § 5.4 viendront après le POC ; campagne TF-J3 |
| D-15 | 13/12/2026 | **Harnais v1.3 « mode économe »** : le dépôt Git devient la seule source de vérité des documents (Drive et projet Claude = copies rafraîchies à la clôture des jalons) ; plus d'archives manuelles du cahier des charges (étiquettes Git `cdc-vX.Y`) ; voie rapide pour les correctifs ; développement dans Claude Code sur un PC local | Harnais § 5 et § 10 ; `docs/ETAT.md`, `docs/TRAJECTOIRE.md` |
| D-16 | 13/12/2026 | **Cadrage de J4 (export)** : trois profils d'impression dès J4 (Saal Digital, Blurb « PDF to Book », générique 3 mm) ; PDF prêt à imprimer, JPG page par page (archive .zip), PDF de partage léger ; mention « Made with Ambrea » activée par défaut, désactivable par album ; **EV-05 intégré** : format choisi à la création (carré 30 × 30, paysage 28 × 21, carré 20 × 20), fixé ensuite ; les albums existants sont en 30 × 30. Pages dessinées par Ambrea à 300 dpi (polices dans l'image) ; couverture en fichier à part pour l'imprimeur ; aucune donnée EXIF ni GPS dans les fichiers | `docs/export-profils.md` ; `docs/tests/campagne-TF-J4.md` ; v0.6.0 |
| D-17 | 13/12/2026 | **Smartphone first** (recette RM-J2 sur Android) : Ambrea vise de nombreux utilisateurs aux pratiques différentes ; chaque écran est conçu d'abord pour un téléphone (412 × 915), puis adapté à la tablette et au PC. `D:` est le disque externe de Richard, un cas d'usage parmi d'autres. Critère de « terminé » de chaque jalon | § 10 ; harnais v1.4 § 2 et § 3 ; EV-27 |
| D-18 | 13/12/2026 | **Geste sur une photo de la bibliothèque** : toucher (ou clic) = sélectionner, pour en choisir beaucoup à la volée ; appui long (double-clic, Entrée) = ouvrir en grand. Le mode « Sélectionner » disparaît ; les actions de sélection flottent en bas de l'écran | v0.6.1 ; EV-26 |
| D-19 | 13/12/2026 | **Favoris → « Coups de cœur »** : trier sans album ; « Ajouter mes coups de cœur de cette période » à la création d'un album ; la mise en page automatique place les coups de cœur en grand et les propose pour la couverture. Le cœur quitte les vignettes (vue en grand et barre de sélection). Les favoris existants sont conservés | v0.7 ; EV-25 |
| D-20 | 13/12/2026 | **Photos HEIC (iPhone) dans le POC** : des early testers auront un iPhone. Décodage dans le navigateur, sans requête externe ; la règle n° 6 du `CLAUDE.md` est modifiée en conséquence au démarrage du jalon | v0.8 ; EV-04 |
| D-21 | 14/12/2026 | **Cadrage J3.5 – photos choisies sur le téléphone** : le navigateur d'un téléphone ne permet pas de relire les originaux après un rechargement. Ambrea garde donc une **copie locale** des photos choisies avec « Choisir des photos », dans son espace privé du navigateur (stockage d'origine privé, persistant sur demande). Les originaux du téléphone ne sont jamais modifiés ; les copies sont supprimées quand on retire la source ; l'espace occupé est affiché. Les dossiers du PC (`D:`) restent lus sur place. La règle n° 5 du `CLAUDE.md` est précisée en conséquence | v0.7 ; EV-23 |
| D-22 | 14/12/2026 | **Cadrage J3.5 – éditeur sur téléphone** : pages les unes sous les autres, défilement vertical, une page par ligne ; la double page reste sur tablette et PC, avec une planche de vignettes de toutes les pages | v0.7 ; A-RM-06, A-RM-07 |
| D-23 | 14/12/2026 | **Cadrage J3.5 – captures d'écran masquées par défaut** : repérées automatiquement (nom du fichier, dimensions d'écran, absence d'appareil photo dans les métadonnées) et masquées, avec « N captures masquées · Afficher » ; toute photo peut être masquée à la main ; tout est réversible (filtre « Photos masquées ») et rien n'est touché sur le disque | v0.7 ; EV-22 |
| D-24 | 14/12/2026 | **Mode sombre** : par défaut, Ambrea suit le réglage de l'appareil (`prefers-color-scheme`) ; un choix **Auto / Clair / Sombre** permet de changer, mémorisé dans le navigateur. **Interface seule** : les pages d'album restent claires, pour un aperçu fidèle au livre imprimé. Un jeu de tokens `--amb-*` sombres complétera le design system | Décision du cadrage du 14/12, reprise de la PR #23 (jamais fusionnée) ; reportée après la décision MVP par D-28 ; EV-42 |
| D-25 | 15/12/2026 | **Blurb retiré du POC, reporté au MVP** : son outil « PDF to Book » exige un PDF/X-3 en CMJN, au moins 20 pages et une couverture en PDF séparé (constat RM-04 sur pièces) ; l'export propose Saal Digital et « Autre imprimeur (générique) » ; le profil Blurb reste dans le code | v0.7.8 ; EV-38 → MVP |
| D-26 | 15/12/2026 | Recette utilisatrice d'abord : un jalon ne démarre qu'une fois le précédent clos avec la note de la testeuse ; plus de clôture « avec réserves » (chaque réserve devient une anomalie datée, sinon le jalon reste ouvert) ; une mini-fiche cliquable de 5 min (1 mission, 3 notes) après chaque version visible remplace la grande fiche de fin de jalon | Une seule fiche notée (3,3/5) pour 7 versions livrées ; J2 et J3 clos avec réserves ; harnais § 3 quater |
| D-27 | 15/12/2026 | Un testeur iPhone est recherché pour la 0.8 (facultatif) ; sans testeur, HEIC recetté sur fichiers HEIC du banc et sous WebKit, vrai iPhone reporté à J5 ou au MVP | Pas d'iPhone sur le banc ; EV-07 avancé en partie |
| D-28 | 15/12/2026 | 0.9 recentrée sur la simplicité (EV-21, EV-28, EV-39, EV-34 à 37, EV-19) ; personnalisation (EV-40 à 42) après la décision MVP ; PR #23 fermée sans être refaite, D-24 reste au journal | Le POC doit prouver l'usage ; note de la testeuse < 4 |
| D-29 | 15/12/2026 | Pas de livre imprimé réel pendant le POC : RM-04 reste un contrôle sur pièces ; commande d'un vrai livre Saal au MVP (EV-47) | Choix de Richard |
| D-30 | 15/12/2026 | Format du livre = réglage de l'album : plus demandé à la création ; 30 × 30 par défaut ; modifiable dans les réglages de l'album, avec remise en page automatique | Remplace « fixé ensuite » de D-16 (EV-05) ; § 5.3 ; fiche J3.5-soir |
| D-31 | 15/12/2026 | Coups de cœur par date proposés dans « Ajouter des photos », à tout moment pendant l'édition, plus à la création de l'album | Précise D-19 ; écran de création réduit au nom |
| D-32 | 15/12/2026 | « Made with Ambrea » obligatoire et visible (logo, couleurs) sur le PDF de partage ; activée par défaut et désactivable pour l'album imprimé | Précise D-16 ; § 13.5 ; rendu à valider avec la plateforme de marque |
| D-33 | 15/12/2026 | Légende facultative sur tous les modèles de page, invisible tant qu'elle est vide (la photo reprend la place) | Étend D-14 ; § 5.5 ; règle A-J3.5-RM-08 |
| D-34 | 15/12/2026 | Ajouter / supprimer des pages **par deux** (double page ; nombre pair imposé par l'impression, confirmé par Richard le 15/12 au soir) dans le correctif J3.5 ; pages créées automatiquement pour les photos ajoutées après la mise en page | Règle A-J3.5-RM-03 |
| D-35 | 15/12/2026 | Textes longs : la taille se réduit jusqu'à un minimum lisible, puis la saisie s'arrête ; compteur de caractères | Règle A-J3.5-RM-04 ; § 5.5 |
| D-36 | 15/12/2026 | Le Galaxy S20 FE devient l'appareil dédié du banc : réinitialisé, tests destructifs autorisés sans sauvegarde ; il porte un corpus de vraies photos prises avec lui, qu'on conserve | Remplace « téléphone de Richard » au harnais § 3 et § 3 quinquies ; la recette utilisatrice reste sur de vrais téléphones (testeuse, S25 FE de Richard) |
| D-37 | 15/12/2026 | Boîte dédiée `ambrea.recette@gmail.com` pour toute la recette : la fiche cliquable y envoie les retours ; les mails à la testeuse en partent, envoyés par Claude après accord explicite de Richard pour chaque mail ; le connecteur Gmail de Claude est relié à cette boîte ; c'est aussi le compte Google de test du banc ; historique Ambrea transféré puis mis à la corbeille de la boîte perso | Libérer la boîte personnelle de Richard ; remplace `richard.burguin+ambrea@` (EV-49) ; harnais § 3 ter |
| D-38 | 16/12/2026 | Retours de recette dans Supabase, sans connexion, prénom facultatif, lien « Donner mon avis » (EV-53) | Reporté du projet claude.ai le 19/12 ; développé en 2.0.0-beta.1 (dans « Mon compte ») |
| D-39 | 16/12/2026 | Connexion Google, premier jalon du MVP (EV-54) | Reporté du projet claude.ai le 19/12 ; développé en 2.0.0-beta.1 |
| D-40 | 17/12/2026 | Relecture avant export en 0.9 : EV-37 et EV-39 étendues (photo ou visage sur le pli, page vide, même photo deux fois) ; orthographe des légendes et relecture par un proche en V1 | Analyse concurrentielle du 17/12 : service de relecture humaine de Rosemood ; irritants récurrents chez Rosemood et Flexilivre (têtes coupées, photo sur la reliure) ; EV-55, EV-60, EV-63 |
| D-41 | 17/12/2026 | Pérennité au MVP : « Ambrea ne supprime jamais un album sans votre accord », archive réimprimable, export complet, format de projet versionné avec migration garantie | Contre-exemples : CGV Photobox (suppression sans commande), avis Rosemood, brouillons Google Photos supprimés à 90 jours, migration Photobox de 2024 ; incarne « Every moment, forever » ; EV-57, EV-58 |
| D-42 | 17/12/2026 | IDEA-01 (création automatique à partir des temps forts) avancée de V2 en V1, avec le Livre de l'année : démarrage par intention (pour qui, quelle occasion), analyse locale | Création automatique devenue la norme en 2026 (CEWE, Popsa, Mixbook Story Mode) ; EV-64 |
| D-43 | 17/12/2026 | Principes produit : rien n'est supprimé sans accord ; aucune commande ni aucun envoi automatique ; aucune retouche invisible ; export toujours en pleine définition ; aperçu à l'échelle réelle ; parité téléphone / PC sur les gestes clés | Irritants relevés chez Photobox, Chatbooks, FamilyAlbum, CEWE et Journi ; § 10 |
| D-44 | 17/12/2026 | Modèle économique : gratuit, sans publicité ni abonnement ; à l'ouverture, rémunération par affiliation chez les imprimeurs | Modèle Popsa ; critiques des abonnements Chatbooks et Tinybeans ; cohérent avec la valeur « Intimité » |
| D-45 | 19/12/2026 | *Provisoire (expérimentation)* – Nom d'album saisi limité à 60 caractères, comme le titre de couverture ; un nom plus long enregistré avant la 0.7.10 est conservé, jamais coupé | A-v079-02 ; D-35 ; à confirmer par Richard |
| D-46 | 19/12/2026 | *Provisoire (expérimentation)* – Notification de sauvegarde ramenée à « Enregistré. » / « Saved. » (la goutte ambre reste) | A-J3.5-RM-06 : « pour toujours » inquiétait ; design system § 5 ; à confirmer par Richard |
| D-47 | 19/12/2026 | Expérimentation « autonomie » : Claude avance seul jusqu'au MVP 2.0 ; D-26 levée le temps de l'expérimentation (jalons clos techniquement, recette groupée à la fin par Richard sur une fiche cliquable) ; fusion sur `main` si CI verte, relecture hors contexte sans bloquant et contrôle S20 ; arbitrages de cadrage pris par Claude et notés « provisoires » ; Richard n'intervient que pour ce qui est techniquement nécessaire (Google Cloud, connexions, accès) ; ni achat ni mail à la testeuse | Choix de Richard le 19/12 ; bilan à la fin de l'expérimentation |
| D-48 | 19/12/2026 | *Provisoire (expérimentation)* – Photos HEIC / HEIF : décodées par le navigateur quand il sait (Safari), sinon par libheif compilé en WebAssembly (`libheif-js`, LGPL-3.0, ~2 Mo), hébergé dans l'app et chargé seulement à la première photo HEIC ; CSP élargie à `'wasm-unsafe-eval'` (aucun autre site) ; la vue en grand passe par une copie JPEG en mémoire | D-20, EV-04, EV-29 ; règle 3 respectée (rien hors de l'app) ; licence LGPL acceptable pour une bibliothèque chargée à part et non modifiée, texte livré dans `public/licenses/libheif.txt` ; deux exemplaires du décodeur (page et worker), ~730 Ko compressés chacun, téléchargés au premier HEIC seulement ; à confirmer par Richard |
| D-49 | 19/12/2026 | *Provisoire (expérimentation)* – HEIC : orientation lue dans le fichier (`irot`, appliquée par le décodeur), l'orientation EXIF n'est pas appliquée une seconde fois ; date et appareil lus dans le bloc EXIF (TIFF) du fichier | Évite les photos iPhone couchées ou tournées deux fois ; UT-HEIC-02, 03 ; à vérifier sur de vrais HEIC d'iPhone (D-27) |
| D-50 | 19/12/2026 | *Provisoire (expérimentation)* – Placement automatique d'une photo : centrée en largeur, au tiers haut quand elle est plus haute que sa case (au lieu du centre) | EV-39 (têtes coupées, recette RM-05) ; « Recentrer » garde le centre ; à confirmer par Richard |
| D-51 | 19/12/2026 | *Provisoire (expérimentation)* – Export par intention : « Faire imprimer un livre », « Envoyer à la famille », puis « Images JPG page par page » ; l'imprimeur est replié (ouvert d'office s'il ne fait pas le format) ; la mention du PDF à partager est imposée et sans case (D-32) | EV-21, EV-52 ; à confirmer par Richard |
| D-52 | 19/12/2026 | *Provisoire (expérimentation)* – Service en ligne du MVP : Ambrea reste utilisable sans compte et n'envoie rien tant qu'on ne se connecte pas ou qu'on ne donne pas son avis ; connecté, chaque album (mise en page, légendes, références des photos par empreinte) est gardé en ligne et synchronisé, la modification la plus récente gagnant album par album ; les photos ne quittent jamais l'appareil ; un album supprimé est seulement marqué en ligne, jamais effacé ; CSP élargie au seul domaine Supabase du projet. Limites connues (relecture de la PR #39) : un album supprimé connecté disparaît de tous les appareils et n'est gardé qu'en ligne, sans bouton de restauration (EV-72) ; un album modifié ailleurs depuis la dernière synchronisation revient au lieu d'être supprimé ; une date distante plus de 10 min dans le futur est ramenée à maintenant + 10 min ; album limité à 10 Mo en ligne ; deux onglets ouverts synchronisent chacun de leur côté (sans perte : la modification la plus récente gagne) ; au-delà de 1 000 albums par compte, la lecture n'est pas paginée (EV-73). Schéma versionné dans `supabase/migrations/` | D-05, D-39, D-41, D-43 ; règle 3 adaptée au MVP ; à confirmer par Richard |
| D-53 | 20/12/2026 | Accès à Ambrea : la première page est une page d'accueil de présentation (raison d'être d'Ambrea, envie d'essayer), seule page sans compte, sans aucune requête réseau pour un visiteur sans compte ; tout le reste (bibliothèque, albums, avis) demande « Continuer avec Google » ; une fois connecté, Ambrea marche aussi hors ligne ; à la première connexion, les albums déjà sur l'appareil sont rattachés au compte sans question ; les albums gardés en ligne par un autre compte du même appareil ne sont jamais envoyés au compte connecté ; hors ligne, la session gardée sur l'appareil ouvre Ambrea (une session révoquée ailleurs n'est refusée qu'au retour du réseau) ; « Se déconnecter » retire la session de l'appareil même hors ligne ; textes de l'accueil écrits par Claude depuis la plateforme de marque, provisoires | Demande de Richard le 20/12 (4 choix validés) ; remplace « Ambrea reste utilisable sans compte » de D-52 ; règle 3 et en-tête du CLAUDE.md adaptés ; campagne TF-ACC |
| D-54 | 21/12/2026 | Stockage des photos : scénarios B + C. Les photos **utilisées dans un album** (et leurs miniatures) sont copiées dans le stockage d'Ambrea (Supabase, Europe, accès réservé au compte par des règles par ligne), pour que l'album soit complet sur tous les appareils et imprimable depuis n'importe quel écran ; le reste de la bibliothèque reste sur l'appareil (A) ; les espaces cloud deviennent des sources de photos : Google Drive d'abord, puis OneDrive et Dropbox | Fiche EXP-1 (M2 jugée dégradée : « Photo introuvable » sur l'autre appareil) ; smartphone first ; décision de Richard le 21/12. **Modifie la règle 5** (« référencée, jamais copiée ») : la copie est limitée aux photos des albums ; règle 5, règle 3 et en-tête du CLAUDE.md à adapter avec EV-85 ; textes de l'accueil et politique de confidentialité avec EV-88 |
| D-55 | 21/12/2026 | Connexion : un seul bouton « Se connecter », qui propose Google et le lien magique par e-mail ; Apple plus tard | Fiche EXP-1 (deux « Continuer avec Google ») ; l'e-mail sert à ceux qui n'ont pas de compte Google ; Apple demande le compte développeur payant et un iPhone pour tester (EV-89). L'envoi d'e-mails intégré à Supabase est limité à quelques messages par heure : suffisant pour la recette, pas pour une ouverture (EV-74) |
| D-56 | 21/12/2026 | Nom de domaine : pas maintenant ; l'écran de consentement Google continue d'afficher le domaine supabase.co | Décision de Richard le 21/12 ; à rouvrir avant toute ouverture au-delà de la famille (consentement Google, service d'envoi d'e-mails), EV-74 |
| D-57 | 21/12/2026 | Suite du MVP : (1) les photos des albums sont gardées chez Ambrea **en fichier d'origine** (précise D-54) ; (2) ordre des lots : 2.0.0-beta.4 « compte » (EV-75, 76, 77, 78, 79, 81, 83), puis 2.0.0-beta.5 « stockage » (EV-85, 88) ; (3) une fiche de recette pour plusieurs lots ; (4) les 4 albums supprimés le 20/12 à l'étape M2-E4 restent supprimés (gardés en ligne, D-41) | Choix de Richard le 21/12. Fichier d'origine : impression parfaite à tout format, environ 3 Mo par photo. Recette groupée : retours plus tardifs, risque déjà noté dans le rapport du 20/12 |
| D-58 | 21/12/2026 | Connexion par e-mail : la personne reçoit un **code à 6 chiffres** qu'elle recopie dans Ambrea (`signInWithOtp` puis `verifyOtp`), et non un lien magique ; modèles d'e-mail de Supabase (« Magic Link » et « Confirm signup ») à mettre à jour avec le code | Lot 2.0.0-beta.4 ; un lien ouvert depuis l'appli de messagerie du téléphone s'ouvre souvent dans un autre navigateur, et la connexion échoue ; le code marche quel que soit l'appareil où l'on lit l'e-mail. Précise D-55 |
| D-59 | 21/12/2026 | Envoi des e-mails de connexion : on garde l'envoi intégré à Supabase pour la recette (quelques e-mails par heure pour tout le site) | Décision de Richard ; un service d'envoi viendra avec le domaine (EV-74, D-56). En recette, prévoir peu de connexions par e-mail d'affilée |
| D-60 | 21/12/2026 | État de la sauvegarde (EV-78) : un petit nuage dans la barre du haut, juste à gauche du bouton du compte, avec trois états (sauvegardé, en cours, hors ligne) et une courte explication au toucher | Lot 2.0.0-beta.4 ; toujours visible, aussi sur téléphone ; remplace « Mettre à jour maintenant » (EV-77) |
| D-61 | 21/12/2026 | La connexion par code e-mail (D-58) est **développée mais masquée** en 2.0.0-beta.4 (réglage de construction `VITE_EMAIL_CODE`, actif seulement pour les tests) : la version publiée se connecte avec Google seul | Supabase n'autorise pas à modifier ses modèles d'e-mail avec son propre envoi (D-59) : son e-mail ne contient qu'un lien, en anglais, sans code. Choix de Richard le 21/12. Activée avec un envoi d'e-mails à Ambrea (domaine, EV-74), EV-90 |
| D-62 | 21/12/2026 | Espace de stockage : on reste sur l'offre gratuite de Supabase pendant la bêta (1 Go pour tout le projet, environ 300 photos en fichier d'origine) ; « Mon compte » montre l'espace utilisé par le compte et prévient à partir de 80 % | Lot 2.0.0-beta.5 ; passage à l'offre payante à décider avant l'ouverture (EV-74) |
| D-63 | 21/12/2026 | Une photo est envoyée dans le stockage d'Ambrea **dès qu'elle entre dans un album**, en arrière-plan, avec reprise si la connexion coupe (pas de réserve Wi-Fi) | Lot 2.0.0-beta.5 ; le nuage montre l'envoi en cours |
| D-64 | 21/12/2026 | La copie d'une photo est supprimée du stockage **quand plus aucun album ne l'utilise** ; les albums supprimés mais gardés en ligne (D-41) comptent encore | Lot 2.0.0-beta.5 ; une copie n'est jamais retirée tant qu'un album peut revenir |
| D-65 | 21/12/2026 | Les photos des albums existants sont envoyées aussi, au premier lancement de la 2.0.0-beta.5, depuis l'appareil qui les a | Lot 2.0.0-beta.5 ; les albums deviennent complets sur tous les appareils |
| D-66 | 21/12/2026 | Textes de la page d'accueil, version A (clôt l'hésitation sur D-53) : titre « Donnez à vos plus belles photos la place qu'elles méritent. » ; « Transmettre » parle de beaux albums imprimés faits pour durer (plus de PDF à envoyer) ; « Partout avec vous » remplace « Sur le téléphone d'abord » | Fiche EXP-1 (M1) ; choix de Richard le 21/12 ; EV-92 |
| D-67 | 21/12/2026 | Refonte de l'export (EV-93) précédée d'une séance de travail avec Richard, sur un support de 3 pistes préparé par Claude ; elle reprend EV-82, A-v200b2-03 (avertissements avant export) et l'hésitation sur D-51 | Fiche EXP-1 (M3 : clarté 3/5) ; choix de Richard le 21/12 |
| D-68 | 21/12/2026 | D-48 validée (libheif, LGPL, chargé au premier HEIC) ; la bibliothèque et sa licence seront citées dans l'application (EV-94). D-52 remplacée par D-54 | Fiche EXP-1 (M6) ; choix de Richard le 21/12 ; recette HEIC à faire dès qu'un iPhone est disponible |
| D-69 | 21/12/2026 | Prochain jalon : 2.0.0-beta.6 « finitions » (EV-92, EV-82, EV-84, EV-72) développé tout de suite ; la recette regroupera les versions 2.0.0-beta.3 à 2.0.0-beta.6 | Choix de Richard le 21/12, malgré l'alerte de rythme du harnais (§ 3 quater) : trois versions attendaient déjà la recette |
| D-70 | 21/12/2026 | Restaurer un album supprimé (EV-72) : « Mon compte › Albums supprimés », liste avec la date de suppression et « Restaurer » ; l'album revient sur tous les appareils ; pas de suppression définitive (D-43) | Lot 2.0.0-beta.6 ; choix de Richard |
| D-71 | 21/12/2026 | Ouvrir l'album exporté (EV-82) : un bouton « Ouvrir le PDF » dans la fenêtre d'export une fois le fichier prêt (nouvel onglet ou visionneuse du téléphone), pas d'ouverture automatique | Lot 2.0.0-beta.6 ; les navigateurs bloquent les ouvertures automatiques |
| D-72 | 21/12/2026 | Capture d'écran dans l'avis (EV-84) : une image par avis, 5 Mo au plus, réencodée en JPEG de 2 000 px au plus (lieu et métadonnées retirés), seau privé `feedback-captures` sans aucune lecture par le site ni les utilisateurs (lecture par Richard via Supabase), 10 captures par compte et par jour | Lot 2.0.0-beta.6 ; contrôles validés par Richard ; migration à appliquer avec son accord |
| D-73 | 21/12/2026 | « Supprimer définitivement » (EV-97), **revient sur D-43** : dans « Mon compte › Albums supprimés », à côté de « Restaurer », après une confirmation qui dit que c'est irréversible. L'album est effacé du serveur (seul un album déjà supprimé peut l'être), puis les copies de ses photos qu'aucun autre album n'utilise quittent le stockage (D-64). Les photos d'origine restent sur les appareils. Version 2.0.0-beta.7, avant la recette groupée | Demande de Richard le 21/12 (besoin rapide, espace de stockage) ; migration : effacement de ses propres albums déjà supprimés |
| D-74 | 21/12/2026 | Espace gestionnaire en deux temps : **V1** tableau de bord réservé au compte de Richard (comptes, espace utilisé par compte, albums, avis et captures, comptes inactifs avec relance puis suppression après délai) ; **V2** suivi des commandes, de l'impression et de l'expédition avec l'imprimeur partenaire | Demande de Richard le 21/12 ; d'ici là, gestion depuis le tableau de bord de Supabase |
| D-75 | 21/12/2026 | Les originaux des photos d'album sont rangés **uniquement dans le cloud personnel de l'utilisateur** (dossier « Ambrea » ; Google Drive d'abord, puis OneDrive et Dropbox) ; Ambrea ne garde que les miniatures et les données des albums. **Remplace la partie « copie chez Ambrea » de D-54** ; D-62 à D-65 deviennent caducs pour les originaux une fois EV-98 développée (reprise des copies de la beta.5). Les règles 3 et 5 du CLAUDE.md seront adaptées à ce moment | Pistes de Richard 21/12 ; confiance (« vos photos restent chez vous »), coût de stockage nul pour Ambrea, gratuité tenable. Recommandation de Claude (hybride) non retenue |
| D-76 | 21/12/2026 | Rangement et doublons entre clouds : Ambrea peut déplacer ou supprimer des photos de l'utilisateur **après confirmation explicite**. **Modifiera la règle non négociable n° 1** (lecture seule) au développement d'EV-99 : contenu d'un fichier jamais modifié ; déplacement ou suppression seulement après confirmation listant les fichiers ; suppression par la corbeille du cloud, jamais définitive ; journal et annulation | Pistes de Richard 21/12. Demande le droit Google complet `drive` (restreint : vérification par Google, audit annuel si les fichiers passent par un serveur) : opérations faites dans le navigateur, après EV-74. Recommandation de Claude (montrer seulement) non retenue |
| D-77 | 21/12/2026 | Impression : **cible = marque blanche** (Ambrea vend, un imprimeur à API imprime et expédie). Étape intermédiaire : pilote d'API sur cadres et tirages, affiliation gardée pour les livres jusqu'à validation de la qualité | Pistes de Richard 21/12 ; complète D-44 (l'affiliation devient une étape) ; vente seulement en V3 (D-82) |
| D-78 | 21/12/2026 | IA : Ambrea s'appuie sur l'IA déjà présente chez l'utilisateur. Socle : petits modèles locaux qui fonctionnent sur téléphone ; bonus : IA intégrée au navigateur quand elle est disponible (Chrome, ordinateur seulement) ; plus tard : connecteur pour l'assistant de l'utilisateur (EV-111). Aucune IA en ligne payée par Ambrea, jamais d'envoi de visages (D-02 maintenue) | Pistes de Richard 21/12 ; cohérent avec D-75 ; Google Photos ne permet pas de réutiliser ses regroupements de visages |
| D-79 | 21/12/2026 | Ambition : Ambrea devient une **vraie entreprise**, exploitée **en autonomie agentique autant que possible** (à partir de la V3, D-82). La place de l'humain est définie domaine par domaine (niveaux N0 à N3) et revue à chaque jalon (EV-112) | Réponse de Richard 21/12 |
| D-80 | 21/12/2026 | Connexion : **Facebook, Microsoft et Apple livrés ensemble**, avec le compte multi-connecté (EV-103) et les boutons en logos (EV-102) ; rattachement automatique seulement sur e-mail vérifié | Réponse de Richard 21/12 ; préalables : domaine et marque validée (EV-74), application Meta et examen, compte développeur Apple |
| D-81 | 21/12/2026 | Création d'un **MVP 3 « clouds et connexions » (version 2.5)** entre le MVP 2.0 et la V1 (qui garde le numéro 3.0), en tests familiaux | Tout ne tient pas dans le MVP 2.0 ; règle de rythme du harnais (38 évolutions ajoutées le 21/12, recette groupée non faite) |
| D-82 | 21/12/2026 | **Le volet « entreprise agentique » arrive en V3 (version 5.0), après la V2.** Jusque-là, Ambrea reste en **tests au sein de la famille** : pas de vente, pas de paiement, pas d'ouverture au public | Précision de Richard 21/12 ; business plan (EV-109) et étude des imprimeurs (EV-104) avancent sans développement d'ici là |
| D-83 | 21/12/2026 | Partage d'album (lecteur, co-auteur) et **mise en commun des photos** dans un album partagé, livrés ensemble en V1 3.0 | Demande de Richard ; les co-auteurs ajoutent leurs propres photos, rangées dans leur cloud (D-75) ; le MVP reste centré sur le couple |
| D-84 | 21/12/2026 | Carnet d'adresses de livraison (les siennes et celles des proches) **seulement avec la commande intégrée**, donc en V3 5.0 avec la vente en marque blanche (D-77, D-82) | Sans commande passée par Ambrea, le carnet ne sert à rien ; adresses = données personnelles à protéger (RGPD) |
| D-85 | 21/12/2026 | Fonds stylisés (EV-41) : **catalogue maison intégré à l'application**, fonds libres (CC0) ou créés pour Ambrea, source et licence notées, 300 dpi | Respecte la règle 3 (aucune requête vers un tiers) et la qualité d'impression ; pas de banque d'images en ligne |
| D-86 | 22/12/2026 | **2.0.0-beta.11 = petit lot, après la recette des beta.9 et beta.10** : EV-116, A-B10-01 et anomalies de cette recette ; ni export (EV-93) ni Google Drive (EV-98) | Choix de Richard le 22/12 ; D-69 et rythme (§ 3 quater) : 4 majeures corrigées le 21/12, pas encore recettées |
| D-87 | 22/12/2026 | Accueil, « Retrouver » : « Toutes vos photos réunies et rangées au même endroit. Vos albums, eux, vous suivent sur tous vos appareils : téléphone, tablette, PC. » | Choix de Richard le 22/12 ; seules les photos d'album sont en ligne (EV-85), le texte ne doit pas promettre plus |
| D-88 | 22/12/2026 | Accueil allégé : sections « Vos souvenirs, en sécurité » et « Votre premier album vous attend » (avec son bouton) retirées, ainsi que la phrase « Votre compte garde vos albums… » (gardée dans la fenêtre de connexion) ; lien vers la politique de confidentialité conservé en bas de page | Retours de Richard (TF-B6-09) ; la politique reste lisible sans compte (EV-88) |
| D-89 | 22/12/2026 | Restaurer une copie fait aussi revenir un album supprimé définitivement, sous une nouvelle identité | Accord de Richard le 22/12 ; la copie est la promesse que rien ne se perd (D-41) |
| D-90 | 22/12/2026 | « Mon compte » est une page (piste C des maquettes) : Mon profil, Sauvegardes, Aide ; ouverte par l'initiale en haut à droite | Choix de Richard le 22/12 parmi trois pistes |
| D-91 | 22/12/2026 | Trois jalons développés d'affilée (2.0.0-beta.13 à beta.15), une PR chacun, avec une seule recette et une seule fiche utilisateur | Demande de Richard le 22/12 ; déroge au « un jalon à la fois » du harnais § 1 |
| D-92 | 22/12/2026 | Clouds : une photo déjà dans le cloud de l'utilisateur est utilisée là où elle est, sans copie ; une photo venue d'un appareil, d'un disque ou d'une clé est copiée dans l'espace principal ; Ambrea ne garde que miniatures et données d'album. **Ambrea ne supprime jamais une photo dans le cloud de l'utilisateur** | Précise D-75 ; Richard le 22/12 |
| D-93 | 22/12/2026 | Plusieurs clouds reliés en même temps : Ambrea parcourt leurs photos et les présente par année, lieu, etc., sans rien déplacer. L'utilisateur désigne son **espace de stockage principal**, avec une explication de ce que cela implique, modifiable dans « Mon compte » | Richard le 22/12 ; étend EV-80 et EV-86 |
| D-94 | 22/12/2026 | Ranger les clouds est une fonction à part, activée par l'utilisateur, qui indique ses règles et le dossier cible ; les doublons vont dans un dossier « Doublons » qu'il vide lui-même. **Remplace la corbeille de D-76** | Richard le 22/12 ; EV-99 |
| D-95 | 22/12/2026 | Parcours complet du cloud (droit Google restreint) avec des comptes déclarés testeurs pendant la phase familiale, tout dans le navigateur ; vérification par Google avant l'ouverture au public ; règles exactes à confirmer au cadrage | Richard le 22/12 (option A) |
| D-96 | 22/12/2026 | Cloud plein : Ambrea continue de fonctionner, la photo nouvelle reste sur l'appareil et c'est signalé. Accès refusé : miniatures seules, « Mon compte » dit comment débloquer. Les copies déjà chez Ambrea sont effacées au passage à Google Drive, sans reprise | Richard le 22/12 ; annule la reprise prévue par EV-98 |
| D-97 | 22/12/2026 | Avant l'export, un avertissement qui montre uniquement les photos concernées | Richard le 22/12 ; EV-93 |
| D-98 | 22/12/2026 | Export en pas à pas (piste C) : vérifier les photos concernées, choisir livre ou PDF, puis récupérer le fichier avec la marche à suivre chez l'imprimeur | Choix de Richard le 22/12 ; pourra accueillir d'autres options d'impression ; EV-93, D-67 |
| D-99 | 22/12/2026 | Un album supprimé est gardé **30 jours**, puis supprimé définitivement par le service, avec les copies de ses photos qu'aucun autre album n'utilise. C'est dit avant de supprimer et dans « Albums supprimés » (date d'effacement). **Revient sur D-41 et D-70** pour les albums supprimés ; un album non supprimé n'est jamais effacé | Choix de Richard le 22/12 ; le délai est compté par le service, jamais par l'horloge d'un appareil |
| D-100 | 22/12/2026 | Jalons par lots : deux ou trois jalons développés d'affilée, une recette et une fiche communes (harnais § 1 bis) | Demande de Richard le 22/12 après le lot beta.13 à beta.15 |
| D-101 | 22/12/2026 | « Ajouter des photos » : piste A, avec un mois de début et un mois de fin sur une ligne et « Ajouter mes coups de cœur sur la période » (EV-123). Pages sur téléphone : piste A, on voit et on déplace la double page (EV-124) | Choix de Richard le 22/12 sur maquettes |
| D-102 | 22/12/2026 | Quatrième de couverture : une photo et un texte facultatifs, titre sur la tranche (EV-125), après l'export | Choix de Richard le 22/12 sur maquette |
| D-103 | 22/12/2026 | Copie en attente d'envoi : une photo d'un dossier ajoutée à un album est copiée dans l'espace privé du navigateur jusqu'à son envoi, puis la copie est effacée. Étend l'exception D-21 à la règle 5 ; les originaux restent en lecture seule | Accord de Richard le 22/12 (A-B19-01 : Android retire l'accès au dossier après un rechargement) |
| D-104 | 22/12/2026 | Quand la sauvegarde attend une action, Ambrea la demande à l'endroit où l'on agit : au moment d'« Ajouter », en haut de l'album, avant d'imprimer. Le nuage n'est plus qu'un indicateur | Richard le 22/12 : « c'est trop discret si on attend une action de l'utilisateur » |
| D-105 | 22/12/2026 | « Ajouter des photos » : écran retouché selon la maquette (bouton dans un bandeau plein, coups de cœur sur une ligne, titre réduit au nom de l'album) (EV-129) ; ajout de photos ouvert dès la création d'un album (EV-130) ; un coup de cœur au dos avec le placement automatique (EV-131) | Accord de Richard le 22/12 sur maquette |

## 13. Identité de marque et design system (décisions D-06 à D-09)

### 13.1 Plateforme de marque
| Élément | Valeur |
|---|---|
| Nom | **Ambrea** (sans accent, aucune variante française) |
| Devise | **Every moment, forever.** (anglais uniquement, jamais traduite) |
| Positionnement | *Ambrea turns your thousands of scattered photos into timeless memories, shared with the ones you love.* (FR, usage interne : « Ambrea transforme vos milliers de photos éparpillées en souvenirs intemporels, partagés avec ceux qui vous sont chers. ») |
| Message d'accueil | « Your first album is waiting. » / « Votre premier album vous attend. » |
| Valeurs | Préserver · Transmettre · Simplicité · Intimité · Ensemble |
| Référence | `docs/plateforme-de-marque.md` |

### 13.2 Logos
- **A – Symbole** : goutte d'ambre contenant une silhouette parent-enfant (accueil, écrans vides).
- **B – Monogramme** : « a » dans la goutte, sur une tuile ambre (icône d'application, favicon).
- **C – Logotype** : « ambrea » en minuscules Fraunces, terminé par une goutte d'ambre (barre d'application).

### 13.3 Palette « Light & Airy » (D-07)
| Token | Valeur | Usage |
|---|---|---|
| `--amb-white` | `#FDFDFC` | Fond de page |
| `--amb-mist` | `#F4F3F1` | Barre latérale, cartes, panneaux |
| `--amb-line` | `#E7E4E0` | Bordures |
| `--amb-ink` | `#2B2420` | Texte principal |
| `--amb-stone` | `#6B6560` | Texte secondaire |
| `--amb-resin` | `#7A4A1E` | Texte d'accent, anneau de focus |
| `--amb-amber` | `#E8A33D` | Logo, bouton principal, sélection – jamais pour du texte |

Typographie : **Fraunces** (nom, titres, titres d'albums) et **Inter** (interface), hébergées dans l'application.

### 13.4 Intégration « Warm » (D-08)
- Accueil et écrans vides : symbole A, « Your first album is waiting. », un bouton principal.
- Titres d'albums en Fraunces ; notification « Saved. » / « Enregistré. » avec une goutte animée (D-46).
- Éditeur d'album neutre : aucun ornement de marque autour des pages.

### 13.5 Impression et communication (D-09)
- Dans l'application et la communication : « Prêts à imprimer via nos partenaires imprimeurs ». Les imprimeurs et formats du § 6 restent une référence technique interne.
- Mention « Made with Ambrea » au bas de la dernière page, activée par défaut, désactivable dans les réglages de l'album.

### 13.6 Design system
Livré dans le kit Claude Code (`claude/kit-claude-code/design-system/`) : `tokens.css`, `tokens.ts`, `Logo.tsx`, `favicon.svg`, guide `design-system.md` et tests `design-tokens.test.ts` (UT-DS-01 à 03). Une page de référence « Ambrea Design System » est consultable en ligne.

## 14. Avancement (au 23/12/2026)

| Jalon | Version | Contenu | État |
|---|---|---|---|
| J0 | 0.1 | Socle : Vite + React + TypeScript, FR/EN, tests, CI, déploiement GitHub Pages | Livré |
| J1 | 0.2 – 0.2.1 | Bibliothèque : dossier local en lecture seule, indexation, galerie, favoris, vue grand format ; dates lues dans le nom de fichier | Livré, recetté |
| J1.5 | 0.3 | Design system Ambrea, nom, adresse `/ambrea/` | Livré, recetté (RM-DS-01 validé) |
| J2 | 0.4 – 0.4.2 | Albums multiples, barre latérale, sauvegarde, favoris stables, CSP ; arrêter l'analyse, gérer ses dossiers, dédoublonnage natif | **Clos le 15/12** avec réserves : TF 21/21 ; fiche RM-J2 3,3/5 (reprise avec J3.5) ; TF-J2-30 à 32 (0.4.2) à la recette J4.5 |
| J3 | 0.5 – 0.5.1 | Éditeur de pages : 6 modèles, légendes, recadrage, remplissage automatique, vue en double page (D-14) ; correctifs clavier (A-J3-02 à 05) | **Clos le 15/12** avec réserves : TF-J3 24 OK, 1 bloqué ; fiche RM-02 interrompue (reprise avec J3.5) |
| J4 | 0.6 – 0.6.1 | Export : PDF imprimeur (Saal Digital, Blurb, générique), JPG page par page, PDF de partage, mention « Made with Ambrea », formats d'album (EV-05) – D-16 ; correctif 0.6.1 issu de RM-J2 / RM-02 (retour arrière, repères, gestes D-18) | **Clos le 15/12** : TF-J4 20/20 avec la 0.7.7 ; RM-05 OK ; RM-04 sur pièces ; Blurb reporté au MVP (D-25, 0.7.8) |
| J3.5 | 0.7 | **Smartphone first** (D-17) : éditeur pensé pour le téléphone, masquer photos et captures, « Choisir des photos », estimation du temps, coups de cœur (D-19) | Livré (0.7 à 0.7.8), recetté sur le banc (TF-J3.5 : 19 OK) ; fiches de la testeuse le 15/12 au soir, puis clôture |
| J4.5 | 0.8 | **iPhone** : photos HEIC (D-20, D-48) | Livré le 19/12 (expérimentation D-47) ; non recetté sur iPhone |
| J4.8 | 0.9 | Simplicité : export par intention, relecture avant export (D-50, D-51) | Livré le 19/12 ; export à retravailler (fiche EXP-1) |
| J5 | 1.0 | Recette et rapport | Non fait : le MVP a été avancé (D-47) |
| MVP | 2.0.0-beta.1 – beta.2 | Compte Google, albums en ligne (D-52), accueil et connexion obligatoire (D-53), avis | En ligne depuis le 20/12 ; fiche EXP-1 de Richard : 2 KO de synchronisation, retours EV-74 à 85 |
| MVP | 2.0.0-beta.3 – beta.22 | Photos des albums en ligne (D-54), « Mon compte », export en pas à pas (D-98), pages par deux et dos du livre (D-101, D-102), ajout de photos retouché (D-105) | En ligne ; fiches B11 à B18 à 4,0 / 5 ; fiche B22 attendue. Reste au MVP : Google Drive |

Application en ligne : https://richardburguin-sketch.github.io/ambrea/ · Rapports de recette : `docs/tests/rapports/`.

## Sources

- Google – Picker API et changements de la Library API (Google Photos) : https://developers.googleblog.com/en/google-photos-picker-api-launch-and-library-api-updates/
- Google – Choix des droits d'accès à l'API Drive : https://developers.google.com/workspace/drive/api/guides/api-specific-auth
- Google – Vérification des droits restreints : https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification
- Saal Digital – formats acceptés : https://saal-digital.com/service/professional-zone/resolution-colour-space-and-file-formats
- Blurb – PDF to Book : https://blurb.co.uk/pdf-to-book
- CEWE – PDF to Book : https://www.cewe.co.uk/pdf-to-book-user-guide.html
- Comparatif livres photo 2026 (Tom's Guide) : https://www.tomsguide.fr/livre-photo-quel-est-le-meilleur-service-dalbum-photo/
