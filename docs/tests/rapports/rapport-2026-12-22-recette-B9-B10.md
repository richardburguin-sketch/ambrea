# Rapport – Recette des 2.0.0-beta.9 et 2.0.0-beta.10

*22/12/2026, 9 h 18 – 9 h 45. Version recettée : 2.0.0-beta.10 (pied de page vérifié). Claude, sur le PC (Chrome 159) et le S20 du banc (Chrome 159, 360 px), compte `ambrea.recette` partout, contrôles dans Supabase.*

## Synthèse

| OK | KO | Non exécuté | Total |
|---|---|---|---|
| 9 | 1 | 3 | 13 |

**Verdict : les corrections des beta.9 et beta.10 tiennent, mais la version n'est pas validée.** Une nouvelle anomalie majeure (A-B10-02) supprime des albums en ligne quand deux onglets d'Ambrea sont ouverts.

## Cas

| ID | Statut | Constat |
|---|---|---|
| Mise en ligne | OK | 2.0.0-beta.10 affichée sur le PC et le S20 |
| A-B-04 comptes cloisonnés | OK (réserve) | Même Chrome sur le PC : 7 917 photos dans la base du compte de Richard, 11 visibles avec le compte de test. Aucune photo de l'un dans le stockage de l'autre depuis les connexions des deux comptes le 21/12 au soir. Bascule de compte non rejouée ce matin |
| A-B-01 nuage | OK | Envoi des photos bloqué sur le S20 : le PC affiche « 2 photos ne sont pas encore en ligne », puis ✓ une fois l'envoi rétabli. Le téléphone affiche « n'a pas abouti » pendant le blocage |
| A-B-02 éditeur sur téléphone | OK | Barre du haut toujours visible ; « Mon compte » passe au-dessus du panneau de photos ; « Donner mon avis » atteignable (vrais appuis sur l'écran) |
| A-B-02 avis sans capture | OK | Reçu dans Supabase (4 étoiles, 9 h 25) |
| A-B-02 avis avec capture | OK | Reçu avec son image JPEG (110 Ko) ; fichier fourni par script, pas choisi à la main dans la galerie |
| A-B-03 titre long | OK | 60 caractères sans espace : aucun débordement à 360 px |
| A-B9-01 base neuve | OK | Base du S20 effacée : les 2 albums et les 13 photos reviennent, rien n'est supprimé en ligne |
| TF-B5-12 PDF depuis le PC | OK | Album fait au téléphone : 6 pages, 300 dpi, 30 × 30 cm + 3 mm de fond perdu, sans avertissement d'aperçu réduit |
| S20 « conditions réelles » | **KO** | 11 contrôles OK, 2 KO : grand texte 130 % et 150 % (A-B10-03) |
| Bascule entre deux comptes | Non exécuté | Demande la connexion Google de Richard |
| Dossier Lab à réautoriser (A-B-01) | Non exécuté | Disque Lab non monté ; couvert par UT-B9-06, 07 |
| CI GitHub | Non exécuté | Accès refusé à la session. En local : 190 tests unitaires et composants OK, 6 E2E des beta.9 et beta.10 OK ; reste des E2E non lancé |

## Anomalies

| ID | Niveau | Description | Pour reproduire |
|---|---|---|---|
| **A-B10-02** | **Majeure (perte d'album)** | **Avec deux onglets d'Ambrea sur le même appareil et le même compte, un album créé ou reçu dans l'un est marqué supprimé en ligne par l'autre**, puis disparaît de tous les appareils. Vu 3 fois sur 3 (« Recette B10 », « bis », « ter »). Journaux Supabase : création par le téléphone à 9 h 26 min 33,9 s, suppression par le PC à 9 h 26 min 34,2 s. L'album reste récupérable dans « Albums supprimés » | E2E-B10-02a et 02b (en échec) ; témoin à un seul onglet : OK |
| A-B10-03 | Mineure | Grand texte : « Mes albums » déborde en largeur, de 16 px à 115 %, 53 px à 130 %, 104 px à 150 %. Cause : `.albums__shelves` (« Mes albums / Partagés avec moi ») ne se replie pas | S20, police de la page à 115 % ou plus |
| A-B10-04 | Mineure | Ambrea relit les albums toutes les 1,5 à 2 s, sans fin, si la date de la ligne en ligne est plus récente que celle de l'album. Ici, « Recette B8 », restauré à la main dans Supabase le 21/12. Consomme réseau et batterie, et accélère A-B10-02 | Test A-B10-04 (en échec) : 10 lectures en 15 s |
| A-B10-05 | Mineure | Avis sur téléphone, clavier ouvert : les boutons « Annuler / Envoyer » cachent presque tout le champ du message | S20, « Donner mon avis », toucher le message |

### Cause de A-B10-02

La mémoire de synchronisation (`syncMemory`) est partagée entre les onglets, mais la liste d'albums (`useAlbums`) reste en mémoire dans chacun. L'onglet qui n'a pas relu la base trouve un album « connu », absent de sa liste, et `planSync` le met dans `markDeleted`. La mémoire était déjà partagée en beta.8 (`localStorage`) : l'anomalie est probablement antérieure à la beta.9 (non vérifié).

**Piste recommandée** : ne marquer supprimé en ligne que ce que la personne a vraiment supprimé (suppression notée dans la base au moment du geste), au lieu de le déduire d'une absence. En complément, relire la base avant chaque synchronisation.

## Indicateurs

- Anomalies trouvées : 4, dont 1 majeure (cible : 0).
- Note de fiche et vitesse d'indexation : non mesurées.

## Observations

- `scripts/recette/s20-conditions-reelles.mjs` cherche encore l'écran « Accueil », retiré en beta.4 : à corriger (copie adaptée utilisée).
- « Il se trouve dans vos téléchargements » s'affiche même si Chrome demande encore où enregistrer le fichier.
- Écart de méthode : PC recetté dans le Chrome de tous les jours, avec le compte de test, et non dans le profil de recette ; pas de sauvegarde préalable. Règle n° 1 : disque Lab non monté, bibliothèque non touchée, pas d'empreinte.

## Restes de la recette (compte de test)

Album « Recette B10 nuage » (2 photos) ; 4 albums vides dans « Albums supprimés » ; 2 avis « TEST RECETTE B10 » dont un avec capture. Captures et PDF : `~/ambrea-tests/captures-2026-12-22/` ; photos d'essai : `~/ambrea-tests/jeu-b10/`.

## Suite

1. Mettre A-B10-02 en tête de la 2.0.0-beta.11, avec A-B10-03 à 05.
2. Ajouter `tests/e2e/b10-onglets.spec.ts` au dépôt : 3 tests en échec aujourd'hui, à faire passer.
3. Après la beta.11 : fiche cliquable courte pour Richard (bascule entre deux comptes, avis avec une capture choisie dans la galerie, dossier Lab à réautoriser).
