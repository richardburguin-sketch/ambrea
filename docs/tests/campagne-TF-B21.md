# Campagne TF-B21 – Écran d'ajout retouché, ajout direct, dos automatique (v2.0.0-beta.21)

*v1.0 – 22/12/2026. Décision : D-105. Évolutions : EV-129 à EV-131. Écrite avant le développement.*

| ID | Exécutant | Étapes | Résultat attendu |
|---|---|---|---|
| TF-B21-01 | Claude `[auto]` E2E-B21-01 | « Ajouter des photos » à 360 px | « Annuler » et le nom de l'album seuls en haut ; période, puis « Ajouter mes coups de cœur (N) » sur une ligne |
| TF-B21-02 | Claude `[auto]` E2E-B21-01 | Toucher ce bouton, puis « Retirer » | « N coups de cœur choisis », puis retour à l'état de départ ; les autres photos choisies le restent |
| TF-B21-03 | Claude `[auto]` E2E-B21-01 | Bas de l'écran | Bandeau plein sur toute la largeur, aucune photo derrière ; « Touchez les photos à ajouter » tant que rien n'est choisi |
| TF-B21-04 | Claude `[auto]` E2E-B21-01 | Fin de la liste | « Prendre d'autres photos » ; la dernière photo n'est pas cachée par le bandeau |
| TF-B21-05 | Claude `[auto]` E2E-B21-02 | Créer un album | L'ajout de photos s'ouvre aussitôt ; « Annuler » mène à l'album ; Retour aussi, puis à « Mes albums » ; après « Ajouter N photos », Retour ne rouvre pas l'ajout |
| TF-B21-06 | Claude `[auto]` UT-B21-01, E2E-B21-03 | « Placer les photos pour moi » | Une photo au dos : un coup de cœur différent de celui du devant, sinon la dernière photo ; un dos rempli à la main n'est jamais changé |
| TF-B21-07 | Claude, banc S20 | TF-B21-01 à 06 au doigt, texte à 150 %, FR et EN | Tout OK |
| TF-B21-08 | 👤 Richard (fiche) | Créer un album et le mettre en page sur le téléphone | Sans hésiter |
