---
description: Préparer et exécuter une campagne de tests fonctionnels – argument : campagne, ex. B21
---
Campagne : $ARGUMENTS

1. Lis `docs/tests/campagne-TF-<campagne>.md` (J0 à J3 : `docs/tests/tests-fonctionnels.md`).
2. Pour chaque cas automatisable (libellés FR/EN, clavier, formats d'écran, journal réseau, CSP, persistance après rechargement, performance) : écris ou complète le test Playwright correspondant et marque le cas `[auto]`. Lance `npm run e2e` ; ne lis que les échecs.
3. Si `sample-photos/` existe, lance aussi les E2E concernés sur ce jeu local.
4. Sauvegarde le profil de recette **au début** (`scripts/recette/profil-chrome.sh sauver`), puis déroule sur le banc Linux (harnais § 3 quinquies) les cas que Claude peut faire. Ce qui reste à Richard passe par la fiche cliquable (harnais § 3 ter), pas par une liste.
5. En recette Chrome : lis les pages en texte ; capture seulement en cas de KO ou de contrôle visuel. Termine par le nettoyage du compte de test (harnais § 3).
