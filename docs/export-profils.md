# Profils d'export – Ambrea (J4, décision D-16)

*v1.0 – 13/12/2026. Valeurs codées dans `src/export/profiles.ts` (tests UT-J4-01 à 03). À revoir après la recette RM-04 (dépôt réel du PDF chez l'imprimeur).*

## Ce que produit Ambrea

| Export | Contenu | Résolution | Fond perdu |
|---|---|---|---|
| PDF pour l'imprimeur | Pages intérieures seules (nombre pair) ; la couverture se télécharge à part en JPG | 300 dpi, JPEG qualité 0,92, sRGB | Selon le profil ; TrimBox et BleedBox renseignées |
| Images JPG page par page | Toutes les pages, couverture comprise (`<titre> - page 01.jpg`…), dans un seul `.zip` | 300 dpi | Aucun |
| PDF à partager | Toutes les pages | 110 dpi, JPEG qualité 0,75 | Aucun |

Les pages sont dessinées par Ambrea (même moteur que l'écran : modèles en %, recadrage `cropStyle`, orientation EXIF appliquée). Les textes font partie de l'image : aucune police à intégrer, aucun écart de rendu chez l'imprimeur. Les images sont ré-encodées depuis un canevas : **aucune donnée EXIF ni position GPS** ne sort. Tout est calculé dans le navigateur (règle n° 3) ; les originaux ne sont que lus (règle n° 1).

## Profils

**Décision D-25 (15/12/2026)** : Blurb est retiré du POC et reporté au MVP (EV-38). Son outil « PDF to Book » exige un PDF/X-3 en CMJN, au moins 20 pages pour un livre photo et une couverture en PDF séparé d'une seule page. Le profil ci-dessous reste dans le code, mais n'est plus proposé.

| Profil | Format Ambrea → livre | Fond perdu | Limite | Sources |
|---|---|---|---|---|
| Saal Digital | Carré 30 × 30 → 30 × 30 cm (Professional Line) ; carré 20 × 20 → 19 × 19 cm ; paysage 28 × 21 → **non proposé** | 3 mm sur les 4 côtés | 200 Mo par fichier | saal-digital.com, zone professionnelle (création PDF / InDesign) ; gammes 19 × 19, 28 × 19, 21 × 28, 30 × 30 |
| Blurb « PDF to Book » | Carré 30 × 30 → Large Square 12 × 12 po (304,8 mm) ; carré 20 × 20 → Small Square 7 × 7 po ; paysage → **non proposé** | 0,125 po (3,175 mm) en haut, en bas et côté extérieur ; **rien côté reliure** | Non connue | blurb.com, calculateur PDF to Book (ex. 8 × 10 po → PDF 8,125 × 10,25 po) |
| Générique | Format de l'album tel quel | 3 mm sur les 4 côtés | Aucune | Pratique courante des imprimeurs européens |

Quand l'imprimeur n'a pas de livre de la forme de l'album, l'écran le dit et propose « Autre imprimeur (générique) ».

## Couverture (EV-125, D-102)

| Livre | Ce qu'Ambrea donne | Pourquoi |
|---|---|---|
| Saal 19 × 19, 26 à 74 pages | Un PDF d'un seul tenant : dos, tranche, devant | Mesures publiées par nombre de pages : feuille de 414,4 à 421,4 × 206 mm, tranche de 12 à 20 mm, pli de 9 mm (11 mm dès 56 pages), fond perdu 10,2 mm sur les côtés et 7 mm en haut et en bas |
| Saal 30 × 30 (Professional Line) | Le devant, et le dos s'il est rempli, en JPG | Avec la couverture proposée par défaut (acrylique et similicuir), Saal ne demande que le devant |
| Autre imprimeur | Le devant, et le dos s'il est rempli, en JPG ; titre de la tranche à recopier | Chaque imprimeur a ses mesures |

Source : https://www.saal-digital.com/photo-book/professional-zone/, lue le 22/12/2026 pour le livre 7,5 × 7,5 po, couverture mate, non rembourrée, papier photo brillant, sans code-barres. La largeur de la tranche change avec ces options et avec le papier : à relire si l'une d'elles change. **Dépôt réel chez Saal encore à faire.** Code : `src/export/coverSheet.ts` (UT-B18-04).

## Points à confirmer (RM-04)


- 15/12/2026 : Saal Digital conforme sur pièces (webshop : PDF, 200 Mo au plus, sRGB, CMJN refusé) ; Blurb non conforme (voir D-25).

- Saal Digital : le fond perdu exact du 30 × 30 est donné par leurs « joboptions » ; 3 mm retenu, comme les outils tiers compatibles.
- Blurb : la 1re page intérieure est une page de droite ; Ambrea calcule le fond perdu en conséquence (EV-18 pour l'affichage dans l'éditeur).
- Taille des fichiers sur un très grand album (EV-19).
