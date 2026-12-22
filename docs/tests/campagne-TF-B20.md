# Campagne TF-B20 – Photos d'un dossier du téléphone (v2.0.0-beta.20)

*v1.0 – 22/12/2026. Décisions : D-103, D-104. Anomalie : A-B19-01 (majeure). Écrite avant le développement.*

| ID | Exécutant | Étapes | Résultat attendu |
|---|---|---|---|
| TF-B20-01 | Claude `[auto]` E2E-B20-01 | Dossier dont l'accès est perdu : choisir des photos, « Ajouter » | Ambrea redemande l'accès tout de suite ; accepté, les photos partent en ligne |
| TF-B20-02 | Claude `[auto]` UT-B20-01, E2E-B20-02 | Ajouter sans réseau, perdre l'accès, recharger, remettre le réseau | Les photos partent quand même (copie en attente), puis la copie est effacée |
| TF-B20-03 | Claude `[auto]` E2E-B20-03 | Accès refusé | Bandeau en haut de l'album avec le nombre de photos et « Terminer la sauvegarde » ; le bouton redemande l'accès, puis le bandeau disparaît |
| TF-B20-04 | Claude `[auto]` E2E-B20-04 | Ouvrir l'album sur un autre appareil | Bandeau « encore sur l'appareil où vous les avez ajoutées », sans bouton inutile |
| TF-B20-05 | Claude `[auto]` UT-B20-03, E2E-B20-04 | « Imprimer ou partager » sur cet appareil | Première étape : chaque photo absente est signalée |
| TF-B20-06 | Claude `[auto]` UT-B20-01, 02 | Copies en attente | Une par compte, contrôlées par leur contenu, effacées une fois la photo en ligne ou retirée de tous les albums ; originaux jamais modifiés |
| TF-B20-07 | Claude, banc S20 | Photos de « Choisir des photos » : non-régression ; bandeau absent quand tout est en ligne | OK |
| TF-B20-08 | 👤 Richard (fiche) | Téléphone, dossier DCIM : recharger, ajouter des photos à un album, ouvrir l'album sur le PC | Toutes les photos s'affichent sur le PC |
