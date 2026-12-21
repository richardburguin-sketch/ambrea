# Campagne TF-B6 – Lot « finitions » (v2.0.0-beta.6)

*v1.0 – 21/12/2026. Décisions : D-66 (textes de l'accueil), D-68 (licences), D-69 (lot), D-70 (restaurer), D-71 (ouvrir le PDF), D-72 (capture dans l'avis). Évolutions : EV-92, EV-94, EV-72, EV-82, EV-84. Écrite avant le développement. Recette humaine groupée avec TF-B4 et TF-B5 (D-69).*

## Préparation (une fois)

- Contrôle de mise en ligne : le pied de page affiche 2.0.0-beta.6.
- Claude vérifie dans Supabase le seau privé `feedback-captures` (aucune lecture permise au site) et la colonne `feedback.capture_path`.

## Cas

| ID | Exécutant | Étapes | Résultat attendu |
|---|---|---|---|
| TF-B6-01 | Claude `[auto]` E2E-B6-01 | Page d'accueil, FR puis EN | Titre « Donnez à vos plus belles photos la place qu'elles méritent. » ; « Transmettre » parle d'albums imprimés, plus de PDF ; « Partout avec vous » |
| TF-B6-02 | Claude `[auto]` E2E-B6-01 | « Confidentialité » | Une section « Logiciels libres » cite libheif (LGPL 3.0) et les polices Fraunces et Inter (SIL OFL 1.1) |
| TF-B6-03 | Claude `[auto]` E2E-B6-02 | Supprimer un album, puis « Mon compte › Albums supprimés » | L'album est dans la liste, avec sa date ; « Restaurer » le ramène dans « Mes albums », et en ligne il n'est plus marqué supprimé |
| TF-B6-04 | Claude `[auto]` UT-B6-01 | Restaurer | La ligne en ligne repasse à `deleted = false` avec une date plus récente : les autres appareils le retrouvent ; ses photos n'ont jamais quitté le stockage (D-64) |
| TF-B6-05 | Claude `[auto]` E2E-B6-03 | Exporter un PDF | Une fois le fichier prêt, « Ouvrir le PDF » ouvre le PDF dans un nouvel onglet ; pour l'export JPG, pas de bouton |
| TF-B6-06 | Claude `[auto]` E2E-B6-04 | Avis avec une capture | L'image part réencodée en JPEG (2 000 px au plus, sans métadonnées) dans `<compte>/…` du seau `feedback-captures`, puis l'avis avec son chemin |
| TF-B6-07 | Claude `[auto]` UT-B6-02 | Capture trop lourde, ou qui n'est pas une image | Message clair, l'avis reste à envoyer ; rien n'est envoyé |
| TF-B6-08 | Claude `[auto]` E2E-B6-05 | Accessibilité, téléphone 360 px, texte à 150 % | Aucune violation grave dans « Albums supprimés », l'avis et l'export ; rien ne dépasse |
| TF-B6-09 | 👤 Richard | Lire la page d'accueil sur le téléphone | Les nouveaux textes donnent envie et sont exacts |
| TF-B6-10 | 👤 Richard | Supprimer un album sur le téléphone, le restaurer sur le PC | Il revient sur les deux appareils, complet |
| TF-B6-11 | 👤 Richard | Exporter un PDF sur le téléphone et l'ouvrir | Le PDF s'ouvre dans la visionneuse du téléphone |
| TF-B6-12 | 👤 Richard | Donner un avis avec une capture d'écran | Claude retrouve l'avis et la capture dans Supabase |

## Nettoyage

Les avis et captures de test sont marqués dans le rapport ; les albums restaurés pour le test sont supprimés à nouveau si Richard le souhaite.
