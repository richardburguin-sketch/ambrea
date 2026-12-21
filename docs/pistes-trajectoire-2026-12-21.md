# Pistes pour la trajectoire d'Ambrea – 21/12/2026

*Note de cadrage, sans développement. Source : idées de Richard du 21/12/2026, enrichies par Claude. À ranger dans `docs/` ; les lignes EV-98 à EV-110 sont à reporter dans `TRAJECTOIRE.md`. Aucune décision D-xx n'est prise ici : les choix à faire sont listés en fin de document.*

---

## 1. Stockage : s'appuyer sur les clouds personnels

**Idée de Richard.** Ne plus stocker en local. Une photo locale peut toujours être ajoutée, mais quand elle entre dans un album, Ambrea propose de la ranger dans un des espaces cloud de l'utilisateur (Google Drive, Dropbox, OneDrive). Plus tard : rangement et dédoublonnage des photos entre ces espaces.

**Ce que ça change.** Revient en partie sur **D-54**, prise ce matin : aujourd'hui, les photos d'album sont copiées chez Ambrea (Supabase). Les clouds sont déjà prévus comme **sources** (EV-86 Drive au MVP, EV-87 OneDrive et Dropbox en V1), pas comme lieux de **rangement**.

**Compléments proposés**

- **Modèle hybride** : Ambrea garde les miniatures et un aperçu léger (pour un affichage rapide sur tous les appareils) ; les originaux vont dans le cloud choisi par l'utilisateur, ou chez Ambrea (avec un quota gratuit) s'il n'a pas de cloud.
- **Droits limités, sans audit** : Ambrea n'écrit que dans son propre dossier « Ambrea » : Google `drive.file` (droit non sensible : seulement les fichiers créés par Ambrea), Dropbox « App folder », OneDrive `Files.ReadWrite.AppFolder`. À vérifier pour chacun.
- **Impression depuis n'importe quel écran** : au moment de l'export, le navigateur récupère les originaux dans le cloud (connexion au cloud à garder active).
- Page **« Mon compte › Où sont mes photos »** : espace utilisé par lieu de stockage, changement de lieu, export complet (pérennité, EV-57).

**Points de vigilance**

- Si l'utilisateur supprime ou déplace un fichier dans son dossier « Ambrea », on retombe sur « Photo introuvable », le défaut qui a mené à D-54. Il faut détecter, prévenir, garder la miniature.
- Quota du cloud de l'utilisateur (15 Go gratuits chez Google, partagés avec Gmail), jetons de connexion qui expirent, trois intégrations à maintenir.
- Smartphone first : envoi sur données mobiles, reprise après coupure (comme D-63).
- **Le coût n'est pas le premier argument** : au tarif public de Supabase (à vérifier : environ 25 $/mois avec 100 Go, puis environ 0,02 $ par Go et par mois), 1 000 comptes avec environ 1,2 Go de photos d'album chacun coûteraient environ 25 à 50 $/mois de stockage. Le vrai gain, c'est la **confiance** (« vos photos restent chez vous »), en phase avec la valeur « Intimité ». Autre gain : un Ambrea gratuit reste tenable (voir § 5).

**Rangement et dédoublonnage entre stockages : deux points bloquants à trancher**

1. **Règle non négociable « photos d'origine en lecture seule »** : ranger ou supprimer chez l'utilisateur, c'est modifier ses originaux. Proposition : Ambrea **montre** les doublons et l'utilisateur supprime lui-même, ou Ambrea n'agit que dans son propre dossier.
2. **Droits Google** : parcourir tout le Drive demande `drive.readonly`, un droit « restreint » (vérification par Google, et audit de sécurité annuel payant si les données passent par un serveur ; déjà noté dans le cahier des charges). Côté technique, chaque cloud calcule son propre type d'empreinte (MD5 chez Google, empreinte maison chez Dropbox, QuickXorHash chez OneDrive) : comparer d'un cloud à l'autre oblige à télécharger les fichiers ou à calculer une empreinte visuelle. C'est lourd sur un téléphone.

---

## 2. Connexion : Facebook et autres, boutons en logos, compte multi-connecté

**Ce qui existe.** D-55 : un seul « Se connecter », avec Google et le code par e-mail (masqué, D-61) ; Apple plus tard (EV-89) ; domaine propre avant ouverture (EV-74).

**Compléments proposés**

- **Facebook** : possible avec Supabase. Il faut une application Meta, une politique de confidentialité et une adresse de suppression des données, et passer par l'examen de Meta pour aller au-delà du profil et de l'e-mail. Intérêt : les grands-parents. Mais se connecter avec Facebook ne donne **pas** accès aux photos Facebook (droit `user_photos` soumis à examen). Le faire après EV-74, quand l'écran de consentement porte la marque Ambrea.
- **Microsoft** : plus logique que Facebook dès qu'on fait OneDrive (EV-87), car une seule connexion peut aussi ouvrir l'accès aux photos.
- **Apple** : rien n'oblige un site web à le proposer, mais c'est utile pour les testeurs iPhone (EV-89 ; « Masquer mon e-mail » à gérer, voir plus bas).
- **Boutons en logos** : une ligne « Se connecter avec » suivie de [G] [Apple] [Microsoft] [f] [✉]. Respecter les chartes de chaque marque (Google autorise le bouton icône seule), cible tactile de 44 px, libellé lu par les lecteurs d'écran, ligne qui tient dans 360 px.

**Préconisation pour un compte multi-connecté**

1. **Un compte Ambrea = une personne**, à laquelle on rattache plusieurs moyens de connexion (liaison d'identités de Supabase).
2. **Rattachement automatique seulement si l'e-mail est vérifié par le fournisseur et identique** (c'est le cas chez Google, Apple et Microsoft ; pas toujours chez Facebook). Sinon : « Un compte existe déjà avec cette adresse : connectez-vous avec Google pour y relier Facebook. » Cela évite qu'un tiers s'empare d'un compte avec une adresse non vérifiée.
3. **« Mon compte › Moyens de connexion »** : voir, ajouter, retirer (jamais le dernier) ; e-mail d'alerte quand un moyen est ajouté.
4. **Apple « Masquer mon e-mail »** : l'adresse relais ne correspond à rien, donc rattachement manuel depuis « Mon compte ».
5. **Fusion de deux comptes qui existent déjà** : rare, à traiter depuis l'espace gestionnaire (EV-95), pas dans le site.
6. **Se connecter n'est pas donner accès à ses photos** : l'accès au Drive ou à OneDrive se demande à part, au moment où on choisit cette source (consentement progressif).

---

## 3. Partenaires imprimeurs : catalogue et produits

**Ce qui existe.** D-44 : affiliation ; profil Saal Digital ; EV-70 (Flexilivre, Rosemood) ; EV-71 (calendrier) ; EV-96 (suivi des commandes en V2) ; communication sans citer d'imprimeur.

**Deux façons de travailler avec un imprimeur**

| | A. Affiliation (aujourd'hui) | B. Impression via une API, en marque blanche |
|---|---|---|
| Parcours | L'utilisateur exporte un PDF et commande chez l'imprimeur | L'utilisateur commande dans Ambrea ; l'imprimeur imprime et expédie |
| Catalogue | Pas d'accès au catalogue (la plupart des imprimeurs grand public n'ont pas d'API publique : à vérifier) | Catalogue, formats, prix et délais lus par l'API |
| Revenu | Commission (quelques % du panier) | Marge fixée par Ambrea |
| Charges | Aucune | Ambrea devient **vendeur** : paiement, TVA, conditions de vente, service client, réclamations |

**Imprimeurs qui ont une API (à évaluer)** : Gelato, qui imprime localement dans 32 pays et affiche des livres photo à partir de 5,77 $ (couverture souple, abonnement Gelato+) ; RPI Print, l'imprimeur de Blurb, qui livre dans un emballage neutre ; Peecho, qui fait partie du groupe Prodigi ; Cloudprinter, un réseau néerlandais de 381 sites d'impression ; également Lulu et Printful. À comparer sur la qualité (commander des échantillons), les délais en France et le prix livré.

**Compléments proposés**

- **Profil produit interne** (format, fond perdu, nombre de pages minimum et maximum, multiple de pages, résolution, prix) alimenté par l'API, dans le prolongement de `export-profils.md`.
- **Le catalogue passe par le serveur d'Ambrea**, mis en cache et rafraîchi chaque jour : le navigateur ne contacte jamais l'imprimeur (règle « aucune requête vers un tiers »).
- **Produits possibles** : livre (souple, rigide, à plat), cadre avec photo, toile, poster, tirages, calendrier (EV-71), cartes.
- **Piste raisonnable** : un pilote avec un imprimeur à API sur des produits simples (cadre, tirages), en gardant l'affiliation pour les livres tant que leur qualité n'est pas validée.

---

## 4. Gestion des photos et des albums

**Ce qui existe.** EV-80 (rangement par année puis par lieu, V1) ; IDEA-08 (carte, V2) ; **D-02** (visages en local seulement, sur activation, V2) ; EV-69 ; IDEA-12 (pas d'IA générative distante par défaut) ; piège D-43 « IA qui optimise sans le dire ».

**Compléments proposés**

- **Albums suggérés par événement** : regroupement par dates proches et par lieu (« Week-end à Brest, 3 jours, 84 photos : créer l'album ? »). Nom de lieu calculé hors ligne, avec une base de villes intégrée, pour ne rien envoyer à un tiers.
- **Visages** : en local et sur activation (D-02). Sur téléphone, l'analyse est lente et use la batterie : la proposer d'abord sur ordinateur, de façon progressive. Les données de visage sont des données biométriques au sens du RGPD : elles ne doivent jamais partir sur un serveur.
- **Tri automatique** : détection du flou, des yeux fermés, choix de la meilleure photo d'une rafale, doublons (V1).
- **Améliorations automatiques**, toujours **non destructives** : recadrage centré sur les visages, horizon redressé, exposition. Elles s'appliquent à la photo dans l'album, jamais à l'original, et sont signalées (« Améliorée automatiquement – Annuler »).
- **Légendes suggérées** : date et lieu calculés en local (IDEA-12).
- **Question centrale, l'IA** : en local (gratuite, privée, plus lente sur téléphone) ou en ligne (meilleure, payante à l'appel, photos envoyées à un tiers, contraire à la règle actuelle). Recommandation de Claude : en local par défaut, en ligne seulement sur activation et fonction par fonction, jamais pour les visages.

---

## 5. Business plan

**Ce qui existe.** D-44 : gratuit, sans publicité ni abonnement ; affiliation chez les imprimeurs à l'ouverture.

**Les sources de revenus peuvent-elles se cumuler ? Oui, pour la plupart :**

1. **Affiliation** (D-44) : sans risque, mais quelques euros par commande.
2. **Marge sur l'impression** via une API (§ 3) : nettement plus par commande, avec les charges de vendeur.
3. **Options à l'acte** : fonds et thèmes premium, livre de l'année généré automatiquement, relecture humaine avant impression, carte cadeau « offrir un album ».
4. **Stockage au-delà d'un quota** : contraire à « sans abonnement ». C'est ici que le § 1 compte : si les originaux vont dans le cloud de l'utilisateur, la gratuité reste tenable sans faire payer le stockage.
5. **Exclus** : publicité et revente de données (cohérent avec la marque).

Attention : affiliation et vente directe se font concurrence sur un même produit. Il faut choisir produit par produit.

**Coûts de structure pour passer à l'échelle l'an prochain (ordres de grandeur à vérifier, hors marketing)**

| Poste | Ordre de grandeur |
|---|---|
| Supabase Pro + stockage et trafic | environ 300 à 600 €/an selon le volume |
| Hébergement du site | **GitHub Pages n'est pas prévu pour une activité commerciale** : passer à Cloudflare Pages, Netlify ou Vercel (gratuit ou environ 20 $/mois) avant de vendre |
| Domaine + e-mails transactionnels (EV-74, EV-90) | environ 15 €/an + 0 à 240 €/an |
| Compte développeur Apple (EV-89) | 99 $/an |
| Vérification Google | 0 € si on reste sur `drive.file` ; audit annuel payant (souvent plusieurs milliers d'euros) si droit restreint |
| Société, comptable, assurance responsabilité civile professionnelle | environ 1 000 à 2 500 €/an selon la forme (micro-entreprise ou SASU) |
| Juridique de départ (CGU, CGV, RGPD) | ponctuel, quelques centaines d'euros si fait avec un modèle relu |
| Paiement (en vente directe) | commission par transaction (environ 1,5 % + 0,25 € par carte européenne chez Stripe, à vérifier) |
| **Total fixe** | **environ 2 500 à 4 000 €/an**, sans marketing ni rémunération |

**Ventes nécessaires pour couvrir ces coûts (hypothèses à valider)**

- Avec l'affiliation seule, à environ 3 € par commande : environ **1 000 commandes par an**.
- Avec une marge directe d'environ 10 € par commande : environ **300 commandes par an**.
- Si 10 % des comptes actifs commandent un album par an, il faut **3 000 à 10 000 comptes actifs**. L'acquisition est donc le vrai sujet du business plan.

**À vérifier avant toute activité commerciale** : la clause d'exclusivité ou de loyauté de son contrat de travail, et la forme juridique.

---

## 6. Questions ouvertes pour Richard

1. **Stockage des originaux** : modèle hybride (cloud perso au choix, Ambrea par défaut avec quota), cloud perso obligatoire, ou on garde D-54 tel quel ?
2. **Rangement et doublons** : Ambrea montre et l'utilisateur supprime (règle de lecture seule gardée), ou Ambrea déplace et supprime après confirmation (la règle change) ?
3. **Impression** : affiliation seule, pilote d'une API pour cadres et tirages, ou tout en marque blanche ?
4. **IA** : locale seulement, locale par défaut avec du « en ligne » sur activation, ou en ligne autorisée par défaut ?
5. **Connexion** : quel ordre entre Facebook, Microsoft et Apple ? Les testeurs visés ont-ils surtout Facebook ou un iPhone ?
6. **Ambition** : projet personnel qui s'autofinance, ou véritable entreprise ? À quel horizon ? Cela fixe le budget marketing et la forme juridique.
7. **Calendrier** : ces pistes sont-elles à placer après le MVP 2.0, ou certaines (logos de connexion, stockage) doivent-elles y entrer ?

---

### Réponses de Richard (21/12/2026, midi)

- Question 1 : **cloud perso obligatoire** (contre la recommandation « hybride »).
- Question 2 : **Ambrea agit après confirmation** (contre la recommandation « montrer seulement ») : la règle non négociable de lecture seule change.
- Questions 3 (impression) et 4 (IA) : sans réponse, restent ouvertes. Questions 5 à 7 : non encore posées.

### Décisions à reporter au journal (`cahier-des-charges.md`)

| D | Date | Décision | Justification |
|---|---|---|---|
| D-75 | 21/12/2026 | Les originaux des photos d'album sont rangés **uniquement dans le cloud personnel de l'utilisateur** (dossier « Ambrea » ; Google Drive d'abord, puis OneDrive et Dropbox) ; Ambrea ne garde que les miniatures et les données des albums. **Remplace la partie « copie chez Ambrea » de D-54** et rend caducs D-62 à D-65 pour les originaux | Pistes de Richard 21/12 ; confiance (« vos photos restent chez vous »), coût de stockage nul pour Ambrea, gratuité tenable (§ 5) |
| D-76 | 21/12/2026 | Rangement et doublons entre clouds : Ambrea peut déplacer ou supprimer des photos de l'utilisateur **après confirmation explicite**. **Modifie la règle non négociable « photos d'origine en lecture seule »**, qui devient : contenu d'un fichier jamais modifié ; déplacement ou suppression seulement après confirmation listant les fichiers ; suppression par la corbeille du cloud, jamais définitive ; journal des actions et annulation | Pistes de Richard 21/12 |

| D-77 | 21/12/2026 | Impression : **cible = marque blanche** (Ambrea vend, un imprimeur à API imprime et expédie). À court terme : pilote d'API sur des produits simples (cadre, tirages) et affiliation gardée pour les livres jusqu'à validation de la qualité | Pistes de Richard 21/12 ; complète D-44 (l'affiliation devient une étape) ; suppose une structure juridique et un business plan (EV-109) |

### Question 4 (IA) : piste de Richard, « s'appuyer sur les IA déjà accessibles à l'utilisateur »

| IA déjà chez l'utilisateur | Faisable ? | Limites |
|---|---|---|
| **IA intégrée au navigateur** (Chrome : Gemini Nano, API « Prompt », qui accepte des images) | Oui, gratuite et locale | Ordinateur seulement : pas encore sur Chrome Android ni iOS ; il faut 16 Go de mémoire vive ou une carte graphique de plus de 4 Go, et 22 Go libres ; disponibilité générale à vérifier. Utile en bonus sur ordinateur, pas en base (smartphone first) |
| **IA de Google Photos ou du téléphone** (visages déjà regroupés) | Non | Les API de Google Photos ne donnent accès qu'aux photos choisies ou créées par l'appli, et le règlement de Google interdit de s'en servir pour regrouper des visages |
| **Abonnement IA de l'utilisateur** (ChatGPT, Gemini, Claude) : il colle sa clé d'API | Possible | Un abonnement ne donne pas de clé d'API (facturation à part) ; trop technique pour la cible familiale ; clé à protéger |
| **Ambrea comme connecteur dans l'assistant de l'utilisateur** (MCP) : « Fais-moi l'album du week-end à Brest » | Possible, à plus long terme | L'IA est payée par l'abonnement de l'utilisateur, mais les photos vont chez ce fournisseur (avec son compte et son accord) ; public averti |

**Recommandation de Claude** : oui, en logique « la meilleure IA déjà présente chez l'utilisateur », cohérente avec D-75 (tout chez l'utilisateur, aucun coût pour Ambrea). Socle commun : petits modèles locaux qui marchent aussi sur téléphone (visages, flou). Bonus : IA du navigateur quand elle est disponible. Pour les utilisateurs avertis, plus tard : connecteur pour leur assistant. **Pas d'IA en ligne payée par Ambrea.** Validé par Richard le 21/12 (D-78).

| D | Date | Décision | Justification |
|---|---|---|---|
| D-78 | 21/12/2026 | IA : Ambrea s'appuie sur l'IA déjà présente chez l'utilisateur. Socle : petits modèles locaux qui fonctionnent aussi sur téléphone. Bonus : IA intégrée au navigateur quand elle est disponible. Plus tard : connecteur pour l'assistant de l'utilisateur (EV-111). Aucune IA en ligne payée par Ambrea, jamais d'envoi de visages (D-02 maintenue) | Pistes de Richard 21/12 ; cohérent avec D-75 (tout chez l'utilisateur) ; coût nul pour Ambrea ; Google Photos ne permet pas de réutiliser ses regroupements de visages |

### Conséquences à traiter au prochain cadrage

- **Sans cloud, pas d'album ?** Comme la connexion Google est obligatoire (D-53), tous les comptes Google ont un Drive. Mais les comptes « code par e-mail » (D-55), Facebook ou Apple devront relier un cloud avant leur premier album. Il faut un écran pour cela, et un message si le cloud est plein.
- **Reprise de l'existant** : les copies déjà envoyées chez Ambrea par la 2.0.0-beta.5 (EV-85) doivent être transférées vers le Drive de chaque compte, puis effacées du stockage d'Ambrea. La jauge et le quota (D-62, EV-91) n'ont plus de raison d'être pour les originaux.
- **Droits Google** : écrire dans son propre dossier reste possible avec `drive.file` (non sensible). En revanche, D-76 (déplacer ou supprimer des fichiers qu'Ambrea n'a pas créés) exige le droit complet `drive`, classé **restreint** : vérification par Google, plus un audit de sécurité annuel payant si les fichiers passent par un serveur. D'où la recommandation de tout faire dans le navigateur, et de placer EV-99 après EV-74 (domaine et marque validée).
- **« Photo introuvable »** : si l'utilisateur touche lui-même au dossier « Ambrea », l'album perd des photos. Il faut détecter le problème, prévenir et proposer de retrouver la photo (par son empreinte) ailleurs dans le cloud.
- **Smartphone first** : envoi direct du téléphone vers le Drive, avec reprise après coupure.

## 6 bis. Ambition, connexions et découpage (réponses de 12 h 10)

### Décisions

| D | Date | Décision | Justification |
|---|---|---|---|
| D-79 | 21/12/2026 | Ambition : Ambrea devient une **vraie entreprise**, exploitée **en autonomie agentique autant que possible** (à partir de la V3, D-82). La place de l'humain (« human in the loop ») est définie domaine par domaine et revue à chaque jalon (EV-112) | Réponse de Richard 21/12 (question 6) ; fixe le cadre du business plan (EV-109) et de la forme juridique |
| D-80 | 21/12/2026 | Connexion : **Facebook, Microsoft et Apple livrés ensemble**, dans le même lot, avec le compte multi-connecté (EV-103) et les boutons en logos (EV-102) | Réponse de Richard 21/12 (question 5). Préalables communs : domaine et marque validée (EV-74), application Meta et examen, compte développeur Apple |
| D-81 | 21/12/2026 | Tout ne tient pas dans le MVP 2.0 : on crée un **MVP 3 « clouds et connexions » (version 2.5)**, entre le MVP 2.0 et la V1, qui garde son numéro 3.0. Le MVP 3 reste en tests familiaux | Volume (38 évolutions ajoutées au registre le 21/12) et règle de rythme du harnais (§ 3 quater) : la recette groupée des beta.3 à beta.7 n'est pas faite |
| D-82 | 21/12/2026 | **Le volet « entreprise agentique » arrive en V3 (version 5.0), après la V2.** Jusque-là, Ambrea reste en **tests au sein de la famille** : pas de vente, pas de paiement, pas d'ouverture au public. Société, hébergement commercial, marque blanche avec paiement, suivi des commandes et exploitation par agents sont regroupés en V3 | Précision de Richard le 21/12 ; le business plan (EV-109) et l'étude des imprimeurs (EV-104) peuvent avancer sans développement d'ici là |

### Répartition (prime sur la colonne « version cible » du § 7)

| Version | Public | Contenu |
|---|---|---|
| **MVP 2.0** (en cours) | Richard et sa femme | Fin des lots en cours et recette groupée (D-69) ; séance « export » puis EV-93 ; Google Drive comme source (EV-86) ; **D-75 appliquée à Google Drive** (originaux dans le Drive, reprise des copies de la beta.5), à faire tôt pour ne pas laisser grossir le stockage chez Ambrea ; boutons en logos pour Google et l'e-mail (EV-102) |
| **MVP 3 « clouds et connexions »** (2.5) | Famille proche | Domaine, marque validée, e-mails (EV-74, EV-90) ; **toutes les connexions ensemble** (D-80 : EV-89, EV-100, EV-101, EV-103) ; OneDrive et Dropbox comme sources et lieux de rangement (EV-87, EV-98) |
| **V1 3.0** | Ouverture à la famille élargie | Partage album par album, invitations ; albums suggérés par événement (EV-106, EV-80) ; espace gestionnaire V1 (EV-95) |
| **V2 4.0** | Famille | IA selon D-78 (EV-108, EV-107, EV-69) ; rangement et doublons entre clouds (EV-99, droit Google restreint) |
| **V3 5.0 « Ambrea entreprise »** (nouvelle) | Public | Société, CGU, CGV, business plan finalisé (EV-109) ; hébergement commercial (EV-110) ; marque blanche avec paiement, d'abord cadres et tirages puis livres (EV-105) ; suivi des commandes (EV-96, déplacée de la V2) ; exploitation agentique selon la carte du « human in the loop » (EV-112) |
| **Après V3** | Public | Connecteur pour l'assistant de l'utilisateur (EV-111) |

Sans développement, à tout moment : affiner le business plan (EV-109) et étudier les imprimeurs, échantillons compris (EV-104). La carte du « human in the loop » s'applique déjà au développement (harnais) et s'étendra à l'exploitation en V3.

### Alerte de rythme (harnais § 3 quater)

Le registre a grossi de 38 lignes en une journée, alors que la recette groupée des versions beta.3 à beta.7 n'est pas faite. Recommandation : ne rien ouvrir du MVP 3 avant la clôture du MVP 2.0, et faire la recette groupée en premier.

*Note : la carte ci-dessous est une proposition de départ pour la V3 (D-82). D'ici là, seules les lignes « code, tests, relecture », « mise en production » et « relève des retours » s'appliquent.*

### Human in the loop : proposition de départ (EV-112)

Quatre niveaux, revus à chaque jalon :

- **N0** : l'humain fait.
- **N1** : l'agent prépare, l'humain valide avant l'action.
- **N2** : l'agent agit, l'humain est prévenu et peut annuler.
- **N3** : l'agent agit seul, avec un contrôle a posteriori.

| Domaine | Niveau de départ | Pourquoi |
|---|---|---|
| Code, tests, relecture | N2 (déjà le cas) | Harnais, intégration continue, recette |
| Mise en production, migrations de base de données | N1 | Actions difficiles à annuler (déjà la pratique : accord de Richard pour chaque migration) |
| Suppression de données, purge des comptes inactifs (D-74) | N1 | Irréversible |
| Prix, remises, contrats avec les imprimeurs | N0 | Engage l'entreprise |
| Remboursements, litiges, réclamations | N1 au départ, N2 sous un plafond par la suite | Argent et relation client |
| Support de premier niveau (questions, aide) | N2, puis N3 | Fort volume, faible risque |
| Relève et tri des avis, des retours et des anomalies | N3 (déjà en place, tâche du matin) | Aucun effet extérieur |
| Demandes RGPD (accès, suppression) | N1 | Obligation légale, délai d'un mois |
| Incident de sécurité ou fuite de données | N0 | Notification à la CNIL sous 72 h, décision humaine |
| Contenus signalés (photos partagées en V1) | N1 | Responsabilité légale |
| Communication externe (e-mails à tous les utilisateurs, réseaux sociaux, presse) | N1 | Image de marque |
| Comptabilité, TVA, déclarations | N1 (agent prépare, expert-comptable et Richard valident) | Obligation légale |
| Qualité d'impression (échantillons, choix d'un imprimeur) | N0 | Jugement physique sur le produit |

## 7. Lignes à reporter au registre (`TRAJECTOIRE.md`)

| EV | Évolution | Source | Version cible | Statut |
|---|---|---|---|---|
| EV-98 | Originaux des photos d'album **uniquement dans le cloud de l'utilisateur** (dossier « Ambrea », `drive.file`, App folder), miniatures chez Ambrea ; écran « Relier un cloud » avant le premier album ; transfert des copies de la beta.5 puis effacement chez Ambrea ; page « Où sont mes photos » | Pistes 21/12 ; **D-75** (remplace en partie D-54) | Version à fixer au prochain cadrage (Google Drive d'abord, avec EV-86) | Planifiée |
| EV-99 | Rangement et doublons entre clouds, **avec action après confirmation** : liste des fichiers, corbeille du cloud, journal, annulation ; droit Google restreint, donc vérification Google (opérations faites dans le navigateur) | Pistes 21/12 ; **D-76** | V2 4.0, après EV-74 | Planifiée |
| EV-100 | Connexion Facebook (application Meta, examen, suppression des données), après EV-74 | Pistes 21/12 ; D-55 | V1 3.0 | Proposée |
| EV-101 | Connexion Microsoft, couplée à OneDrive (EV-87) | Pistes 21/12 | V1 3.0 | Proposée |
| EV-102 | Boutons de connexion en logos (chartes des marques, 44 px, accessibles, 360 px) | Pistes 21/12 ; EV-75 | MVP 2.0 | Proposée |
| EV-103 | Compte multi-connecté : liaison d'identités sur e-mail vérifié, « Mon compte › Moyens de connexion », alerte à l'ajout, fusion par le gestionnaire (EV-95) | Pistes 21/12 | V1 3.0 | Proposée |
| EV-104 | Étude des imprimeurs à API (Gelato, Prodigi et Peecho, RPI Print, Cloudprinter, Lulu, Printful) : catalogue, qualité sur échantillons, délais en France, prix livré | Pistes 21/12 ; D-44, EV-70 | Avant V1 | Proposée |
| EV-105 | Catalogue de produits par API, via le serveur d'Ambrea : pilote cadre et tirages, puis livres, toile, calendrier (EV-71) ; paiement et conditions de vente | Pistes 21/12 ; **D-77** | V1 3.0 (pilote), marque blanche complète ensuite | Planifiée, dépend d'EV-104 |
| EV-106 | Albums suggérés par événement (dates + lieu hors ligne) ; étend EV-80 | Pistes 21/12 | V1 3.0 | Proposée |
| EV-107 | Tri et améliorations automatiques non destructifs et signalés (flou, rafales, recadrage sur les visages, horizon, exposition) | Pistes 21/12 ; D-43 | V2 4.0 | Proposée |
| EV-108 | Politique d'IA : utiliser la meilleure IA déjà présente chez l'utilisateur (modèles locaux, IA du navigateur si disponible), sans IA en ligne payée par Ambrea, jamais d'envoi de visages | Pistes 21/12 ; D-02, IDEA-12 | V2 4.0 | Planifiée (**D-78**) |
| EV-112 | Carte du « human in the loop » par domaine (niveaux N0 à N3), intégrée au harnais et revue à chaque jalon | D-79, D-82 | V3 5.0 (développement : dès maintenant), puis à chaque jalon | Planifiée |
| EV-113 | Créer la version V3 5.0 « Ambrea entreprise » dans `TRAJECTOIRE.md` et y déplacer EV-96, EV-105, EV-109 (finalisation), EV-110 et EV-112 (exploitation) | D-82 | Prochain dépôt de documentation | Planifiée |
| EV-111 | Ambrea comme connecteur (MCP) dans l'assistant IA de l'utilisateur (ChatGPT, Claude, Gemini) | Pistes 21/12 | Après V2 | Idée |
| EV-109 | Business plan v1 : sources de revenus, coûts de structure, seuil de rentabilité, acquisition | Pistes 21/12 ; D-44 | Avant ouverture | Proposée |
| EV-110 | Hébergement du site compatible avec une activité commerciale (sortie de GitHub Pages) | Pistes 21/12 | Avant toute vente | Proposée |

## Sources

- Gelato, livres photo : https://www.gelato.com/fr/products/photo-books
- RPI Print API (Blurb) : https://secure.blurb.co.uk/print-api-software
- Peecho : https://europeanpurpose.com/tool/peecho
- Cloudprinter : https://europeanpurpose.com/tool/cloudprinter
- Cahier des charges Ambrea (D-02, D-44, D-54, D-55, droits Google) et `backlog-idees-marche.md`
