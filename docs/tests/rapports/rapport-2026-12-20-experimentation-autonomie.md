# Rapport – Expérimentation « autonomie » (19 au 20/12/2026)

*Claude a avancé seul sur la trajectoire, de la 0.7.10 au MVP 2.0.0-beta.2. Richard est intervenu au minimum (D-47). Ce rapport tient lieu des étapes 7 et 8 de chaque jalon de la période. La recette utilisatrice est groupée dans la fiche de Richard (étape 5, à venir).*

## Ce qui a été livré (tout est en ligne)

| Version | PR | Contenu | Contrôles |
|---|---|---|---|
| 0.7.10 | #35 | Fin des correctifs J3.5 (A-v079-01 à 05, RM-05 à 07) ; D-45, D-46 | CI verte ; relecture : 0 bloquant ; S20 17/17 |
| outillage | #36 | Jeu de recette importable, contrôle S20 en conditions réelles (17 points), harnais v2 (liste de contrôle) | CI verte ; relecture : 4 points traités |
| 0.8.0 | #37 | Photos HEIC (libheif, D-48, D-49) | Relecture : **1 bloquant réel** (fuite mémoire ~3 Go / 1 000 photos), corrigé avec un test qui échoue sans le correctif ; S20 17/17 |
| 0.9.0 | #38 | Simplicité : export par intention, relecture avant export, placement au tiers haut, album supprimé (D-50, D-51) | Relecture : 0 bloquant ; S20 17/17 |
| 2.0.0-beta.1 | #39, #40 | Compte Google (Supabase), sauvegarde en ligne et synchronisation, avis (D-52) | Relecture : 11 points (dont 2 pertes de données possibles), tous traités ; Supabase : 0 alerte ; S20 : 6 KO grand texte → correctif #40 |
| 2.0.0-beta.2 | #41 | Page d'accueil de présentation, connexion obligatoire (D-53, demandée par Richard le 20/12) | Relecture : 5 points (déconnexion hors ligne, retour du réseau…), tous traités ; accueil vérifié sur le S20 (360 px, 100 à 150 %) |

## Indicateurs

| Indicateur | Valeur |
|---|---|
| Durée | ~28 h calendaires (19/12 17 h 54 → 20/12 22 h), dont nuit |
| Interventions de Richard | 7 : lancement ; prise en main de son Chrome ; case du règlement Google ; secret OAuth (fait deux fois) ; clé API dans GitHub ; reprise après pause ; demande D-53 (choix produit) |
| Interventions évitables | 1 (secret OAuth refait : fenêtre fermée trop tôt) |
| PR fusionnées | 7 (#35 à #41) |
| Tests automatiques | 240 (163 unitaires et composants, 77 E2E) contre 220 avant |
| Bloquants trouvés par la relecture hors contexte | 1 (HEIC) + 2 risques de perte de données (synchro) + 1 contournement hors ligne |
| Décisions provisoires prises par Claude | D-45, D-46, D-48 à D-52 (à valider dans la fiche, mission 6) |

## Ce qui a bien marché

- **La relecture hors contexte est le meilleur filet** : elle a trouvé tout ce qui était grave, et aucun de ces défauts n'était visible dans les tests.
- **Le banc S20 piloté depuis le PC** (sans accès aux dossiers) a permis 5 contrôles en conditions réelles, dont un qui a trouvé un vrai défaut (grand texte, A-v200b1-01).
- La configuration Google Cloud et Supabase faite dans le Chrome de Richard : Richard n'a saisi que les secrets.

## Ce qui a moins bien marché (à retenir)

- **ETAT.md n'a pas été tenu pendant l'expérimentation** (resté au 17/12 jusqu'au bilan) : écart au harnais.
- **TF-J4.8 écrite pendant le développement** et non avant : écart au harnais (étape 2).
- **La recette utilisatrice n'a pas eu lieu** (D-26 levée) : six versions passent ensemble dans une seule fiche, donc les retours arrivent tard.
- La limite d'utilisation de 5 h a interrompu une relecture. La reprise a marché sans perte.
- Depuis D-53, le contrôle S20 ne voit plus que l'accueil, car la connexion Google ne s'automatise pas. Il faut une session de test sur le S20 (compte ambrea.recette, connecté une fois par Richard) pour retrouver les 17 points.

## Reste à faire

- **Recette de Richard** : fiche « Fiche de recette Ambrea – expérimentation » (artefact claude.ai), 6 missions, ~1 h 20, réponses à ambrea.recette@gmail.com.
- Décisions provisoires D-45, D-46, D-48 à D-52 et textes de l'accueil (D-53) à valider dans la mission 6.
- Facultatif : désactiver l'ancien secret OAuth inutilisé dans Google Cloud.
- MVP : Google Drive comme source (clé API posée), EV-59 (restauration d'un album supprimé), EV-60 (synchronisation), 0.9.1 (EV-19, 28, 50, 51).
- Banc : connecter une fois le compte de test sur le Chrome du S20.
