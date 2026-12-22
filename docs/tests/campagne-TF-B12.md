# Campagne TF-B12 – Suites de la fiche B11 (v2.0.0-beta.12)

*v1.0 – 22/12/2026. Demande de Richard (22/12, 11 h 35). Évolutions : EV-117 à EV-119. Anomalies : A-B11-01, A-B11-02. Écrite avant le développement.*

| ID | Exécutant | Étapes | Résultat attendu |
|---|---|---|---|
| TF-B12-01 | Claude `[auto]` E2E-B12-01 | Dossier dont le disque est débranché, album avec ses photos ; toucher le nuage | Le dossier est nommé, « branchez-le et ouvrez-le », bouton « Réessayer » |
| TF-B12-02 | Claude `[auto]` E2E-B12-01 | Rebrancher, « Réessayer » | Les photos partent, le nuage passe au ✓, sans recharger la page |
| TF-B12-03 | Claude `[auto]` E2E-B12-02, UT-B12-03 à 10 | Télécharger une copie, supprimer un album, remettre la copie | L'album revient et reste, en ligne aussi ; la version la plus récente l'emporte toujours sur la copie, supprimée ou non |
| TF-B12-04 | Claude `[auto]` UT-B12-05 | Même chose après « Supprimer définitivement » | L'album revient, sous une nouvelle identité (la trace en ligne reste vide) |
| TF-B12-05 | Claude `[auto]` E2E-B12-03 | « Donner mon avis », FR et EN | Capture avant le message ; « Merci d'avoir partagé votre avis ! » |
| TF-B12-06 | Claude `[auto]` E2E-B12-04 | Accueil à 360 px, FR et EN | Plus de « Simple, vraiment » ; mise en page propre |
| TF-B12-07 | Claude, banc | Deux onglets sur le PC, album créé sur le S20 (compte de test) | L'album reste partout (liste de contrôle, A-B10-02) |
| TF-B12-08 | Claude, banc | S20 : contrôle « conditions réelles » | Tout OK |
| TF-B12-09 | 👤 Richard | Sur le PC, disque Lab pas monté, ajouter une photo de Lab à un album, toucher le nuage ; ouvrir le disque ; « Réessayer » | Message clair, puis ✓ |
