# Campagne TF-MVP – Compte Google, sauvegarde en ligne, avis (v2.0.0-beta.1)

*v1.0 – 19/12/2026, expérimentation « autonomie » (D-47). Décisions : D-05, D-38, D-39, D-41, D-43, D-52 (provisoire). Évolutions : EV-53, EV-54, EV-57 (en partie).*

Configuration faite le 19/12 (Claude dans le Chrome de Richard, secrets saisis par Richard) : projet Google Cloud « ambrea » (écran de consentement en mode test, 3 utilisateurs de test), ID client OAuth, fournisseur Google dans Supabase, Site URL et Redirect URLs, clé API Picker (variable GitHub `VITE_GOOGLE_API_KEY`). Base : tables `feedback` (envoi seul) et `albums` (lecture et écriture par le seul propriétaire, jamais d'effacement) avec RLS.

| ID | Exécutant | Étapes | Résultat attendu |
|---|---|---|---|
| TF-MVP-01 | Claude `[auto]` E2E-MVP-01 | Utiliser Ambrea sans compte | Aucune requête vers le service en ligne ; tout marche comme avant |
| TF-MVP-02 | Claude `[auto]` E2E-MVP-02 | « Se connecter » dans la barre du haut | Fenêtre « Vos albums, sur tous vos appareils » : pourquoi se connecter, « Vos photos restent sur vos appareils », promesse de non-suppression, « Continuer avec Google » ; Retour la ferme |
| TF-MVP-03 | Claude `[auto]` E2E-MVP-03, UT-CLOUD-04 | « Donner mon avis », avis libre, prénom facultatif | Envoyé ; « Merci ! Votre avis est bien arrivé. » ; ligne dans la table `feedback` [EV-53] |
| TF-MVP-04 | Claude `[auto]` E2E-MVP-03 | Mission de test sans note, puis envoi en échec | « Envoyer » grisé sans note ; message d'échec clair |
| TF-MVP-05 | 👤 Richard | « Continuer avec Google » avec son compte Google (utilisateur de test), sur le PC | Écran Google (application en test), retour dans Ambrea, initiale « R » en haut ; « Albums sauvegardés en ligne à … » |
| TF-MVP-06 | 👤 Richard | Se connecter sur le téléphone avec le même compte | Les albums du PC apparaissent (photos : celles présentes sur le téléphone ; les autres « Photo introuvable ») |
| TF-MVP-07 | 👤 Richard | Modifier un album sur le téléphone, rouvrir sur le PC | La modification arrive (la plus récente gagne) |
| TF-MVP-08 | 👤 Richard | Supprimer un album sur un appareil | Il disparaît de l'autre ; il reste gardé en ligne, marqué supprimé (D-41) |
| TF-MVP-09 | 👤 Richard | Couper Internet, modifier un album, remettre Internet | « Hors ligne… » puis sauvegarde au retour |
| TF-MVP-10 | 👤 Richard | « Se déconnecter » | Les albums restent sur l'appareil ; plus d'envoi |
| TF-MVP-11 | 👤 Richard | Connecté, « Mes albums » | Onglets « Mes albums » / « Partagés avec moi » (vide, partage en V1) |
| TF-MVP-12 | Claude | Base Supabase : conseils de sécurité | Aucun avertissement ; un compte ne lit jamais les albums d'un autre (RLS) |
