# Rapport – Recette groupée 2.0.0-beta.3 à 2.0.0-beta.8 (TF-B4 à TF-B7)

*21/12/2026, 20 h – 21 h. Claude (banc Linux, Chrome 159 + Claude in Chrome, Supabase) et Richard (téléphone Android, navigateur Ecosia/Chrome 158 ; S20 du banc pour les captures). Version recettée : 2.0.0-beta.8 (pied de page vérifié). Fiche cliquable B3-B8 reçue sur ambrea.recette à 20 h 42.*

**Écart de méthode** : la première partie (20 h – 20 h 30) a été déroulée sur le **compte personnel de Richard** et avec des consignes dans le chat, contrairement au harnais (§ 3 ter fiche cliquable, § 3 quinquies compte de test `ambrea.recette`). Cause : skill `ambrea-recette` en retard sur le harnais v1.8. Corrigé à 20 h 35 (fiche B3-B8, compte de test) ; skill à mettre à jour (proposition faite à Richard) et ligne ajoutée à la liste de contrôle du harnais. Pas de sauvegarde avant la recette (choix de Richard).

## Cas

| ID | Statut | Constat |
|---|---|---|
| Cas `[auto]` | Non vérifié ici | CI non consultée depuis la session (API GitHub refusée) ; à confirmer par Claude Code |
| TF-B4-13, 14 | Non exécuté | Attendent EV-90 (D-61) |
| TF-B4-15 | OK | Nuage compréhensible (fiche M1-Q1 5/5) ; mais voir A-B-01 |
| TF-B4-16 | OK | Légende + ✓ sur téléphone (chat puis fiche M1-E3) |
| TF-B4-17 | **KO** | Aucun avis enregistré (table `feedback` inchangée depuis le 20/12, aucun POST dans les journaux) – A-B-02 |
| TF-B5-10 | OK | PC : envoi en arrière-plan dès l'accès à Lab rendu (13 → 23 photos de « Test », 151 Mo) ; téléphone : fiche M1-E1 OK |
| TF-B5-11 | OK / KO | Album « Recette B8 » (téléphone → PC) complet (fiche M1-E5) ; album « Test1263… » (téléphone, 20/12) : 41 « Photo introuvable » sur le PC, jamais envoyées – A-B-01 |
| TF-B5-12 | Non exécuté | PDF pleine définition depuis le PC : à faire sur le compte de test après le correctif |
| TF-B5-13 | OK | Politique claire et exacte (fiche M3, 4/5) |
| TF-B5-14 | OK | Espace « Mon compte » (82 puis 151 Mo) = Supabase ; aucune copie orpheline |
| TF-B6-09 | KO (mineure) | Textes de l'accueil à reprendre (liste de Richard ci-dessous) |
| TF-B6-10 | OK | Supprimé sur téléphone, restauré sur PC, revenu partout (compte perso) – voir A-B-03 |
| TF-B6-11 | OK | « Ouvrir le PDF » sur téléphone |
| TF-B6-12 | **KO** | Avis avec capture non reçu ; seau `feedback-captures` vide – A-B-02 |
| TF-B7-04 | OK | Fait par Richard le 21/12 à 11 h 45 (3 albums effacés) |
| TF-B7-05 | OK | 3 traces vides ; aucune copie orpheline |
| A-v200b7-01 | OK | Liste « Changer la photo » défile sous le doigt (chat + fiche M1-E2) |
| A-v200b7-02 | OK | ✓ du titre de couverture (chat + fiche M1-E4) |
| A-v200b2-01, 02 | OK (réserve) | Changement de couverture fait sur le téléphone arrivé sur le PC (fiche M1-E6 OK) ; une fois, l'éditeur du PC s'est retrouvé sur « Mes albums » sans geste connu – à surveiller |
| Journal réseau | OK | Seuls github.io et le projet Supabase d'Ambrea |
| Indexation | OK | 15,7 photos/s sur Lab (PC) |

## Anomalies

| ID | Niveau | Description | Pour reproduire |
|---|---|---|---|
| **A-B-04** | **Majeure (confidentialité)** | Les comptes ne sont pas cloisonnés sur un appareil : la base locale `albums-photo` (albums, sources, photos, miniatures) est commune à tous les comptes et la déconnexion ne la vide pas. Après passage du compte de Richard au compte `ambrea.recette` sur le PC, Ambrea a affiché les albums et la bibliothèque Lab de Richard, et **a envoyé 14 photos de ses albums dans le stockage du compte de test** (20 h 45 – 20 h 46). Les lignes `albums` n'ont pas été copiées. Les copies ont ensuite été retirées par le nettoyage D-64 lancé depuis un autre appareil du compte de test. Onglet du PC fermé par Claude à 20 h 50 | Compte A avec albums et dossier local ; se déconnecter ; se connecter avec le compte B : albums et photos de A visibles, envoi vers `B/<empreinte>` |
| **A-B-01** | **Majeure** | Le nuage dit « sauvegardé » alors que des photos d'album ne sont pas en ligne : (1) accès au dossier Lab en attente (`queryPermission` = `prompt`) : 10 photos de « Test » non envoyées ; (2) album « Test1263… » fait le 20/12 sur téléphone : 41 photos jamais envoyées (source « photos de l'appareil » plus lisible), « Photo introuvable » sur le PC | Ouvrir Ambrea sur le PC sans réautoriser le dossier ; toucher le nuage |
| **A-B-02** | **Majeure** | Avis impossible à envoyer : (1) dans l'éditeur sur téléphone, le panneau « Photos de l'album / Choisir une photo pour la case » reste **au-dessus** de la fenêtre « Mon compte » et cache « Donner mon avis » (capture `Screenshot_20261221_204023_Chrome.jpg`) ; (2) la barre du haut d'Ambrea est absente dans l'éditeur sur téléphone (`…204050…`) ; (3) aucun avis enregistré depuis le 20/12, quel que soit le compte (fiche M2 : 3 KO, 2/5) | Téléphone, éditeur ouvert, « Mon compte » ; puis envoyer un avis noté avec capture et vérifier `feedback` |
| A-B-03 | Mineure | Titre long sans espace : déborde en largeur dans « Albums supprimés » (barre de défilement horizontale) | Album « Test1263… », Mon compte › Albums supprimés |

## Retours de Richard sur l'accueil (TF-B6-09) – évolution à cadrer

Supprimer « Votre premier album vous attend – Se connecter » en bas de page et la phrase « Votre compte garde vos albums… sur votre ordinateur » ; supprimer la section « Vos souvenirs en sécurité » jusqu'à « Ambrea ne supprime jamais un album sans votre accord » ; **Retrouver** : « Toutes vos photos réunies et rangées au même endroit, accessibles depuis tous vos appareils (ex : téléphone, tablette, PC) » ; **Raconter** : « Il ne vous reste qu'à raconter l'histoire » (au lieu de « … ajouter vos mots ») ; **Transmettre** : « Transformez vos photos en beaux albums imprimés, faits pour durer et traverser le temps avec vous ».

## Indicateurs

- Anomalies trouvées en recette : 4, dont 3 majeures.
- Tests automatiques : 278 (selon ETAT) ; CI à vérifier.
- Vitesse d'indexation : 15,7 photos/s (≥ 8 : OK).
- Note fiche : M1 5/5, M2 2/5, M3 4/5 (moyenne 4,0).

## Nettoyage

Avis de test : aucun enregistré. Album « Test1263… » restauré dans le compte de Richard (à resupprimer s'il le souhaite). Copies fuitées : déjà retirées (vérifié dans Supabase, 21 h). Captures du S20 : `~/ambrea-tests/captures-2026-12-21/`. Chrome garde l'autorisation « à chaque visite » sur Lab.

## Suite

Correctif **2.0.0-beta.9** (A-B-04, A-B-01, A-B-02, A-B-03) avant tout nouveau lot (D-69), puis re-recette par une fiche courte sur le compte de test. Recette en retard sur les livraisons et 3 majeures : ralentir le rythme des lots.
