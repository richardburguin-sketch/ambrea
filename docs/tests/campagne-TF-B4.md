# Campagne TF-B4 – Lot « compte » (v2.0.0-beta.4)

*v1.0 – 21/12/2026. Décisions : D-55, D-57, D-58 (code à 6 chiffres), D-59 (envoi de Supabase), D-60 (nuage de sauvegarde). Évolutions : EV-75, 76, 77, 78, 79, 81, 83. Écrite avant le développement. La recette humaine se fait avec le lot 2.0.0-beta.5 « stockage », dans une seule fiche (D-57).*

**D-61** : le code par e-mail est masqué dans la version publiée. TF-B4-03 à 05 restent vérifiés par les E2E (construction de test) ; TF-B4-13 et 14 attendent EV-90.

## Préparation (une fois)

- Contrôle de mise en ligne : le pied de page affiche 2.0.0-beta.4.
- Sauvegarde : « Mon compte › Télécharger une copie de mes albums » sur le PC avant la recette.

## Cas

| ID | Exécutant | Étapes | Résultat attendu |
|---|---|---|---|
| TF-B4-01 | Claude `[auto]` E2E-B4-01 | Non connecté, page d'accueil : toucher « Se connecter » (en haut ou en bas) | Une seule fenêtre « Se connecter » s'ouvre, avec « Continuer avec Google » (et un champ e-mail « Recevoir un code par e-mail » une fois EV-90 faite) ; « Retour » la ferme |
| TF-B4-02 | Claude `[auto]` E2E-B4-01 | Dans cette fenêtre, « Continuer avec Google » | Départ vers la connexion Google, retour prévu sur Ambrea (comme TF-ACC-05) |
| TF-B4-03 | Claude `[auto]` E2E-B4-02 | Saisir une adresse e-mail, « Recevoir un code » | Ambrea demande le code à Supabase pour cette adresse, puis affiche « Saisissez le code reçu à … » avec un champ de 6 chiffres |
| TF-B4-04 | Claude `[auto]` E2E-B4-02 | Saisir un code faux, puis le bon | Code faux : message clair, on peut réessayer ; bon code : Ambrea s'ouvre, connecté (sur la bibliothèque, ou sur l'écran « Choisir des photos » tant qu'elle est vide) |
| TF-B4-05 | Claude `[auto]` E2E-B4-03 | Adresse mal écrite ; trop de demandes (limite de Supabase, D-59) | Le bouton reste inactif tant que l'adresse n'est pas valide ; la limite donne un message qui invite à réessayer plus tard ou à utiliser Google |
| TF-B4-06 | Claude `[auto]` E2E-B4-04 | Connecté, ouvrir Ambrea avec une bibliothèque | Ambrea s'ouvre sur la bibliothèque ; le menu n'a plus « Accueil » ; une ancienne adresse `#/home` mène à la bibliothèque |
| TF-B4-07 | Claude `[auto]` E2E-B4-05 | Connecté, regarder la barre du haut, toucher le nuage | Un nuage à gauche du bouton du compte, avec son état (sauvegardé, en cours, hors ligne) ; au toucher, une courte explication et l'heure de la dernière sauvegarde |
| TF-B4-08 | Claude `[auto]` UT-B4-01 | Passer hors ligne, puis revenir | Le nuage passe à « hors ligne », puis à « sauvegardé » |
| TF-B4-09 | Claude `[auto]` E2E-B4-06 | Ouvrir « Mon compte » | Plus de bouton « Mettre à jour maintenant » ; « Télécharger une copie de mes albums » et « Remettre une copie » sont là ; « Mes albums » ne les montre plus |
| TF-B4-10 | Claude `[auto]` E2E-B4-07 | Dans l'éditeur, écrire une légende puis toucher ✓ | Le bouton ✓ apparaît pendant la saisie ; il enregistre et ferme le clavier ; toucher en dehors marche toujours |
| TF-B4-11 | Claude `[auto]` E2E-B4-08 | « Donner mon avis », connecté | Un seul formulaire : note en étoiles (facultative) et commentaire ; ni prénom, ni « mission de test » ; l'envoi part avec le compte |
| TF-B4-12 | Claude `[auto]` E2E-B4-09 | Accessibilité et téléphone 360 px, texte à 150 % | Aucune violation grave (axe) dans la fenêtre « Se connecter », le nuage et l'avis ; rien ne dépasse en largeur |
| TF-B4-13 | 👤 Richard (après EV-90) | Sur le téléphone, se connecter par e-mail avec une adresse qui n'est pas Google | Le code arrive par e-mail en moins d'une minute ; le recopier ouvre Ambrea, connecté |
| TF-B4-14 | 👤 Richard (après EV-90) | Se connecter par e-mail avec l'adresse de son compte Google | On retrouve les mêmes albums qu'avec Google (même compte) |
| TF-B4-15 | 👤 Richard | Utiliser Ambrea normalement, sur le PC puis le téléphone | Le nuage est compréhensible sans aide ; il ne gêne pas |
| TF-B4-16 | 👤 Richard | Écrire une légende sur le téléphone et valider avec ✓ | Geste naturel ; la légende est gardée |
| TF-B4-17 | 👤 Richard | Donner un avis avec une note | L'avis arrive (vérifié par Claude dans Supabase) |

## Nettoyage

Aucune donnée de test laissée en ligne en dehors du compte de test ; les avis de test sont marqués dans le rapport.
