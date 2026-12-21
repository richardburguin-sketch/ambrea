# Backlog – Idées issues du marché

*Dernière mise à jour : 17/12/2026 (analyse concurrentielle) – lié au cahier des charges v0.3 (`Cahier des charges/cahier-des-charges.md`)*

Ce document recense les fonctionnalités observées chez les acteurs du livre photo et de la gestion de photos (CEWE, Photobox, Google Photos, Lightroom, Myposter…). Chacune peut être reprise dans l'application. Une idée **retenue** est reportée dans les lots du cahier des charges (§ 9).

**Statuts** : `Retenue MVP` · `Retenue V1` · `Retenue V2` · `À arbitrer` · `Écartée`

| ID | Fonctionnalité | Ce qu'on observe sur le marché | Valeur pour la famille | Statut | Réf. CdC |
|---|---|---|---|---|---|
| IDEA-01 | **Création automatique d'album** à partir des temps forts | L'application CEWE propose des livres déjà mis en page à partir des meilleurs moments | Gain de temps énorme pour démarrer un album | Retenue V2 | § 5.2 « Meilleurs moments » |
| IDEA-02 | **Mise en page automatique** | Photobox la met en avant pour son livre de l'année | Base d'album en un clic, ajustée ensuite | Retenue MVP | § 5.4 « Remplir automatiquement » |
| IDEA-03 | **Livre de l'année** : modèle d'album pré-structuré par mois | Le « yearbook » est un produit phare chez Photobox | Rituel familial annuel | Retenue V1 | § 9 |
| IDEA-04 | **Partage par lien ou QR code**, en lecture seule | Google Photos et Lightroom proposent le partage d'album par QR code | Montrer un album aux grands-parents sans qu'ils créent de compte | Retenue V2 (lien nominatif ou à durée limitée, à cadrer avec la règle C3) | § 4.2 |
| IDEA-05 | **Ajout de photos depuis son téléphone** en scannant un QR code | Myposter le propose : on scanne un QR code sur le site pour envoyer ses photos | Récupérer les photos des smartphones sans passer par un câble | Retenue V2 | – |
| IDEA-06 | **Contribution familiale** à un album commun | Google Photos permet de contribuer à un album partagé | Albums d'événements (anniversaires, vacances communes) | Retenue V1 (rôle co-auteur) | § 4.2 |
| IDEA-07 | **Amélioration automatique** (luminosité, netteté), non destructive | Photobox propose un rehausseur d'images par IA | Meilleur rendu à l'impression | Retenue V2 | – |
| IDEA-08 | **Page « carte »** des lieux d'un voyage, à partir du GPS | Fréquent dans les livres de voyage | Mise en récit des vacances | Retenue V2 | – |
| IDEA-09 | **QR code imprimé dans l'album**, renvoyant vers une vidéo du moment | Relie l'album papier aux vidéos | Les vidéos des enfants accessibles depuis le livre | Retenue V2 | – |
| IDEA-10 | **Commentaires et réactions** sur un album partagé | Usage familial naturel | Lien avec la famille éloignée | Retenue V2 | § 4.2 (lecteur) |
| IDEA-11 | **Liseuse en ligne** : feuilletage plein écran et diaporama (tablette, TV) | Standard des applications de photos | Consultation par les grands-parents | Retenue V1 | § 9 |
| IDEA-12 | **Suggestion de légendes** (date, lieu, événement), toujours modifiables | Assistant de rédaction | Aide à l'écriture | Retenue V2 | § 5.5 |
| IDEA-13 | **Souvenirs** : « Il y a un an… », avec proposition de créer un album | Ressort classique des applications de photos | Incite à faire des albums régulièrement | Retenue V2 | – |
| IDEA-14 | **Reconnaissance des visages** : « toutes les photos de Léa » | Très répandue (Google Photos, Apple Photos…) | Tri par enfant, très utile | **Retenue V2, avec conditions (décision D-02)** : 100 % local, désactivée par défaut, réversible, jamais partagée | § 5.7 |
| IDEA-15 | **Estimation du prix** chez l'imprimeur choisi, selon le nombre de pages | Aide à la décision | Maîtrise du budget | Retenue V2 | § 6 |

## Idées à creuser plus tard (non évaluées)

- Calendrier photo et autres produits (posters, cartes de vœux) à partir des mêmes modèles.
- Fil narratif guidé (« raconter une journée ») pour les albums de voyage.
- Vidéos courtes générées à partir d'un album (diaporama animé et musique).

## Analyse concurrentielle du 17/12/2026

Rosemood, Photobox, CEWE (et Cheerz), Flexilivre, Saal Digital, Journi, Popsa, Mixbook, Chatbooks, FamilyAlbum, Tinybeans, Google Photos. Constats : la création automatique est devenue la norme ; le service humain (relecture Rosemood) est le différenciant haut de gamme ; la conservation des données est le point faible des imprimeurs ; les applications familiales vivent de l'abonnement et en paient le prix dans les avis. Ambrea se distingue par le tri de toute la photothèque, la confidentialité par conception, la co-écriture d'un livre et l'indépendance vis-à-vis de l'imprimeur. Message de marque à porter : « trie toute la photothèque familiale sans l'envoyer, et les albums ne disparaissent jamais ».

### Nouvelles idées (reportées au registre de la trajectoire)

| ID | Idée | Observé chez | Registre | Lot |
|---|---|---|---|---|
| IDEA-16 | Relecture avant export : pli, page vide, photo en double ; orthographe des légendes | Rosemood (relecture humaine) ; irritants Rosemood, Flexilivre | EV-55, EV-63 (D-40) | 0.9 puis V1 |
| IDEA-17 | Relecture par un proche avant impression | Transposition du service Rosemood ; garantie CEWE sur les coquilles | EV-60 (D-40) | V1 |
| IDEA-18 | Album réimprimable à vie, promesse de non-suppression, format versionné | Contre-exemples Photobox, Rosemood, Google Photos, Lifecake | EV-57, EV-58 (D-41) | MVP |
| IDEA-19 | Exemplaires et variantes « grands-parents » | FamilyAlbum, CEWE (remise dès 5 exemplaires) | EV-61 | V1 |
| IDEA-20 | Dates et lieux imprimés, ordre chronologique | Journi, FamilyAlbum | EV-62 | V1 |
| IDEA-21 | Cahier du mois qui alimente le Livre de l'année | FamilyAlbum, Chatbooks | EV-66 | V2 |
| IDEA-22 | Résumé par e-mail aux lecteurs | Tinybeans, Google Photos (nov. 2026) | EV-67 | V2 |
| IDEA-23 | Épreuve économique en petit format | Saal Digital, CEWE (petits formats) | EV-59 | MVP |
| IDEA-24 | Équilibre par enfant dans l'album | Déduit (filtre par personne de Google Photos) | EV-69 | V2 |
| IDEA-25 | Pagination expliquée selon l'imprimeur | Irritant CEWE (pages par 4) | EV-56 | MVP |
| IDEA-26 | Mode hors ligne complet | Logiciels de bureau CEWE et Photobox | – | À arbitrer |

### Idées existantes enrichies

- **IDEA-01** avancée en V1 avec le Livre de l'année, démarrage par intention (D-42, EV-64) : CEWE, Popsa, Mixbook Story Mode (juin 2026).
- **IDEA-02** : réglages avant remplissage (pages, densité, place du texte) et aucune photo centrale sur le pli (Rosemood, Flexilivre).
- **IDEA-05** : collecte d'un événement par QR, validée par l'auteur (Cheerz) – EV-68.
- **IDEA-07** : désactivée par défaut, aperçu avant / après, jamais appliquée en silence (critique de l'optimisation automatique CEWE) – D-43.
- **IDEA-10** : réactions gratuites (payantes chez FamilyAlbum).
- **IDEA-11** : mode grand-parent, diffusion sur la TV (FamilyAlbum Pro) – EV-65.
- **IDEA-12** : légendes factuelles locales, pas d'IA générative distante par défaut (Popsa, Mixbook).
- **IDEA-15** : prix livré, pas seulement le prix catalogue (comparatif Skoqo).
- **Calendrier** : premier produit dérivé (Rosemood, Cheerz, CEWE) – EV-71.

### Modèle économique et partenariats

Gratuit, sans publicité ni abonnement ; à l'ouverture, affiliation chez les imprimeurs (D-44, modèle Popsa). Partenariat Saal Digital (code de bienvenue, profil certifié). Débouchés français à vérifier : Flexilivre (prix), Rosemood (beau livre, atelier nantais) – EV-70. **Mise à jour du 21/12 (D-77, D-82)** : la cible devient la vente en marque blanche via un imprimeur à API, avec l'affiliation comme étape ; aucune vente avant la V3 « Ambrea entreprise ».

### Pièges à éviter (D-43)

Suppression de créations sans accord ; migrations qui cassent les projets ; prix réel seulement en promotion ; expédition automatique et crédits qui expirent ; compression silencieuse ; IA qui « optimise » sans le dire ; mise en page qui coupe les visages ou utilise le pli ; paywall avant la première photo ; application mobile en retrait du web ; taille du livre mal communiquée.

## Sources

- CEWE – application Livre Photo (App Store FR) : https://apps.apple.com/fr/app/id583713833
- Photobox – application (App Store FR) : https://apps.apple.com/FR/app/id574408353
- Google Photos – partage d'album par QR code : https://www.blog-nouvelles-technologies.fr/329542/google-photos-mise-a-jour-10-ans-ia/
- Lightroom mobile – partage d'albums par lien ou QR code : https://helpx.adobe.com/ie/lightroom/mobile/whats-new/adobe-lightroom-on-mobile-release-notes.html
- Comparatif livres photo 2026, Myposter et Flexilivre (Tom's Guide) : https://www.tomsguide.fr/livre-photo-quel-est-le-meilleur-service-dalbum-photo/
- Analyse concurrentielle du 17/12/2026 (rapport de recherche dans la conversation claude.ai du projet) : rosemood.fr, photobox.fr (CGU), cewe.fr, Trustpilot, App Store, Skoqo (comparatif oct. 2026), Mixbook Story Mode (PR Newswire, 11/06/2026), blog Google Photos (nov. 2026), aide FamilyAlbum.
