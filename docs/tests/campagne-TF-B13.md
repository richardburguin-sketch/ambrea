# Campagne TF-B13 – Page « Mon compte » et clé USB (v2.0.0-beta.13)

*v1.0 – 22/12/2026. Décision : D-90 (piste C, maquettes du 22/12). Évolutions : EV-120, EV-121. Anomalies : A-B12-01, A-B12-04. Écrite avant le développement.*

| ID | Exécutant | Étapes | Résultat attendu |
|---|---|---|---|
| TF-B13-01 | Claude `[auto]` UT-B13-01, 02 | Une autre clé USB contient une photo au même chemin | La photo de l'autre clé n'est jamais envoyée, ni imprimée, ni affichée à la place de l'original ; le nuage dit que la photo est introuvable et quoi faire |
| TF-B13-02 | Claude `[auto]` UT-B13-03 | Même photo dans deux dossiers, le premier débranché ou remplacé (lettre de disque changée, dossier rajouté) | Elle part depuis le second |
| TF-B13-03 | Claude `[auto]` E2E-B13-02 | Toucher l'initiale en haut à droite, PC et 360 px, FR et EN, texte 150 % | Une page « Mon compte » : Mon profil, Sauvegardes, Aide ; « Retour » revient à l'écran précédent ; accessible |
| TF-B13-04 | Claude `[auto]` E2E-B13-03 | Donner son avis depuis l'éditeur | L'avis garde l'écran d'où l'on vient, pas « Mon compte » |
| TF-B13-05 | Claude `[auto]` E2E-B12-02, E2E-B4-06 | « Enregistrer une copie », « Restaurer une copie » | Nouveaux libellés, même comportement |
| TF-B13-06 | Claude, banc | Deux onglets sur le PC, album créé sur le S20 (compte de test) | L'album reste partout |
| TF-B13-07 | Claude, banc | S20 : conditions réelles, page « Mon compte » | Tout OK |
| TF-B13-08 | 👤 Richard (fiche) | Parcourir la page « Mon compte » sur PC et téléphone | Tout se trouve sans aide |
