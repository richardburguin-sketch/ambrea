# Campagne TF-ACC – Page d'accueil et connexion obligatoire (v2.0.0-beta.2)

*v1.0 – 20/12/2026. Décision : D-53 (demande de Richard, 4 choix validés le 20/12). Écrite avant le développement.*

| ID | Exécutant | Étapes | Résultat attendu |
|---|---|---|---|
| TF-ACC-01 | Claude `[auto]` E2E-ACC-01 | Ouvrir Ambrea sans être connecté | Seule la page d'accueil : devise, titre, raison d'être, deux boutons « Continuer avec Google » ; ni barre de navigation, ni « Mon compte », ni choix de photos ; une ancienne adresse (`#/albums`) mène aussi à l'accueil |
| TF-ACC-02 | Claude `[auto]` E2E-ACC-01 | Même chose, en surveillant le réseau | Aucune requête hors de l'application |
| TF-ACC-03 | Claude `[auto]` E2E-ACC-02 | Accessibilité, en français puis en anglais | Aucune violation grave (axe) ; textes traduits |
| TF-ACC-04 | Claude `[auto]` E2E-ACC-03 | Téléphone 360 px, texte à 150 % | Le bouton est sur le premier écran ; rien ne dépasse en largeur |
| TF-ACC-05 | Claude `[auto]` E2E-ACC-04 | « Continuer avec Google » | Départ vers la connexion Google, retour prévu sur Ambrea |
| TF-ACC-06 | Claude `[auto]` UT-CLOUD-09 | Second compte sur le même appareil | Les albums gardés en ligne par le premier compte ne sont pas envoyés au second |
| TF-ACC-07 | 👤 Richard | Se connecter sur un appareil qui a déjà des albums | Les albums restent et sont sauvegardés en ligne avec le compte |
| TF-ACC-08 | 👤 Richard | Se déconnecter | Retour à la page d'accueil ; les albums restent sur l'appareil |
| TF-ACC-09 | 👤 Richard | Lire la page d'accueil sur le téléphone | Elle explique pourquoi Ambrea existe et donne envie (textes provisoires à valider) |
| TF-ACC-10 | 👤 Richard | Déjà connecté, rouvrir Ambrea hors ligne | Ambrea s'ouvre normalement (la session est gardée sur l'appareil) |
