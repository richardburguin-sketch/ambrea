# Campagne TF-B18 – Dos du livre et tranche (v2.0.0-beta.18)

*v1.0 – 22/12/2026. Décision : D-102. Évolution : EV-125. Écrite avant le développement.*

| ID | Exécutant | Étapes | Résultat attendu |
|---|---|---|---|
| TF-B18-01 | Claude `[auto]` E2E-B18-01 | PC : mise en page, « Couverture » | Le dos, la tranche avec le titre et le devant se voient à plat, comme un livre ouvert posé |
| TF-B18-02 | Claude `[auto]` E2E-B18-01 | Mettre une photo et un texte au dos, recharger | Gardés ; « Annuler » les retire ; le dos reste vide si on n'y touche pas |
| TF-B18-03 | Claude `[auto]` E2E-B18-02 | Téléphone (360 px) | Le dos est à la fin du livre ; photo et texte s'y mettent comme sur une page ; texte à 150 %, FR et EN |
| TF-B18-04 | Claude `[auto]` UT-B18-01 à 03 | Déplacer, ajouter, supprimer des pages ; « Replacer automatiquement » ; retirer la photo de l'album ; enregistrer puis restaurer une copie | Le dos suit : gardé, sauf la photo retirée de l'album ; un ancien album sans dos s'ouvre comme avant |
| TF-B18-05 | Claude `[auto]` UT-B18-04, E2E-B18-03 | Livre Saal 19 × 19, 26 à 74 pages : télécharger la couverture | Un seul PDF : dos, tranche avec le titre, devant, aux mesures publiées par Saal pour ce nombre de pages |
| TF-B18-06 | Claude `[auto]` E2E-B18-03 | Autres livres : télécharger la couverture | Le devant en JPG, le dos en JPG s'il est rempli, et le titre de la tranche à recopier |
| TF-B18-07 | Claude `[auto]` E2E-B18-03 | PDF pour la famille, images JPG | Le dos rempli est la dernière page, avec « Made with Ambrea » ; un dos vide n'ajoute rien |
| TF-B18-08 | Claude, banc PC et S20 | TF-B18-01 à 03 en conditions réelles, dos présent sur l'autre appareil | Tout OK |
| TF-B18-09 | 👤 Richard (fiche) | Mettre une photo et une phrase au dos d'un album | Sans hésiter |
| TF-B18-10 | Claude, banc | Sans réseau : supprimer un album, en modifier un autre, puis remettre le réseau | Les deux sont enregistrés en ligne, le nuage passe à « enregistré » (A-B18-01) |
