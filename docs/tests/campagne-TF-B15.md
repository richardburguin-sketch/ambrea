# Campagne TF-B15 – Solidité de la sauvegarde (v2.0.0-beta.15)

*v1.0 – 22/12/2026. Évolutions : EV-73, EV-15. Anomalies : A-B12-02, A-B12-03. Écrite avant le développement.*

| ID | Exécutant | Étapes | Résultat attendu |
|---|---|---|---|
| TF-B15-01 | Claude `[auto]` UT-B15-01, 02 | Plus de 500 albums ou photos en ligne | Tout est lu, par paquets ; rien n'est renvoyé ni écrasé parce qu'il manquait à la lecture |
| TF-B15-02 | Claude `[auto]` UT-B15-03 à 05, E2E-B15-01 | Deux onglets ouverts, photos à envoyer | Un seul onglet envoie à la fois, chaque photo part une fois ; un onglet bloqué n'arrête pas l'autre ; se déconnecter n'attend pas l'autre onglet |
| TF-B15-03 | Claude `[auto]` UT-B15-06 | Album supprimé par un appareil dont l'horloge avance, copie restaurée ici | L'album revient et reste |
| TF-B15-04 | Claude `[auto]` UT-B15-07 | Disque débranché pendant l'envoi | Le nuage nomme le disque aussitôt |
| TF-B15-05 | Claude `[auto]` E2E-B15-02 | « Réessayer » au clavier, puis hors ligne | Le focus reste dans la fenêtre |
| TF-B15-06 | Claude, banc | PC : deux onglets, album créé sur le S20, photos ajoutées | Tout arrive partout, une seule fois |
