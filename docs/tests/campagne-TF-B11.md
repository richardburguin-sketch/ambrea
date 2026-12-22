# Campagne TF-B11 – Petit lot « accueil » et anomalies de la recette B9-B10 (v2.0.0-beta.11)

*v1.0 – 22/12/2026. Décisions : D-86 à D-88. Évolution : EV-116. Anomalies : A-B10-01 à A-B10-05. Écart : campagne écrite pendant le développement, et non avant.*

| ID | Exécutant | Étapes | Résultat attendu |
|---|---|---|---|
| TF-B11-01 | Claude `[auto]` E2E-B11-01, 02 | Deux onglets d'Ambrea sur le même compte ; créer un album dans l'un, ou sur un autre appareil | L'album reste en ligne et apparaît dans les deux onglets |
| TF-B11-02 | Claude `[auto]` E2E-B11-03 | Supprimer un album dans un onglet, puis le restaurer depuis l'autre | Il disparaît partout, puis revient partout |
| TF-B11-03 | Claude `[auto]` E2E-B11-04 | Album restauré à la main dans Supabase | Pas de relecture en boucle |
| TF-B11-04 | Claude `[auto]` E2E-B11-05 | « Mes albums » à 360 px, texte à 115, 130 et 150 % | Aucun débordement en largeur |
| TF-B11-05 | Claude `[auto]` E2E-B11-06 | Avis sur téléphone, clavier ouvert | Le message reste visible au-dessus des boutons |
| TF-B11-06 | Claude `[auto]` E2E-B11-07 | Accueil à 360 px, FR et EN | Textes D-87 et EV-116 ; sections retirées ; « Confidentialité » en bas de page |
| TF-B11-07 | Claude, banc | En ligne : deux onglets sur le PC, un album créé sur le S20 (compte de test) | L'album reste sur les deux appareils (3 suppressions sur 3 en beta.10) |
| TF-B11-08 | Claude, banc | S20 : contrôle « conditions réelles », avis avec le vrai clavier | Tout OK |
| TF-B11-09 | 👤 Richard (fiche) | Passer d'un compte à l'autre sur le même PC | Chacun ne voit que ses albums et ses photos |
| TF-B11-10 | 👤 Richard (fiche) | Envoyer un avis avec une capture choisie dans la galerie | « Merci ! », avis et capture dans Supabase |
| TF-B11-11 | 👤 Richard (fiche) | Ouvrir Ambrea sur le PC sans réautoriser le dossier Lab | Le nuage est « à compléter » et propose de réautoriser le dossier |
| TF-B11-12 | 👤 Richard (fiche) | Lire l'accueil | Textes conformes à l'intention |
