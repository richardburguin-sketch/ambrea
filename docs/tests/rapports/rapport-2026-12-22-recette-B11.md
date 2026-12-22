# Rapport – Recette de la 2.0.0-beta.11 (TF-B11)

*22/12/2026, 10 h 40 – 11 h 30, version en ligne (PR #61). Claude : PC (Chrome 159) et S20 du banc (360 px), compte `ambrea.recette`, contrôles dans Supabase. Richard : fiche cliquable B11 reçue à 11 h 30, PC et téléphone.*

**Verdict : 11 cas OK sur 12, 1 anomalie mineure (A-B11-02), aucune majeure.** Trois demandes d'amélioration, toutes de présentation.

| ID | Statut | Constat |
|---|---|---|
| TF-B11-01 à 06 | OK | `[auto]` : CI verte sur la PR #61 et sur `main` |
| TF-B11-07 deux onglets, en ligne | OK | 3 albums créés sur le S20, gardés dans les 2 onglets du PC et en ligne (3 suppressions sur 3 en beta.10) |
| TF-B11-08 S20 | OK | « Conditions réelles » : 13 contrôles sur 13, grand texte compris ; message de l'avis visible au-dessus du vrai clavier |
| TF-B11-09 deux comptes sur un PC | OK | Fiche M1 : chacun ne voit que ses albums et ses photos, aucun album perdu. Supabase : aucune photo commune aux deux comptes |
| TF-B11-10 avis avec capture de la galerie | OK | Fiche M2 ; reçu à 11 h 28 dans Supabase (5 étoiles, image de 84 Ko) |
| TF-B11-11 dossier Lab à réautoriser | **KO** | Fiche M1 cochée OK, puis corrigée par Richard à 11 h 32 : pas de ✓, mais aucune action proposée. Vérifié dans Chrome : accès au dossier accordé, dossier illisible (disque Lab branché mais pas monté) – A-B11-02 |
| TF-B11-12 accueil | OK (hésitation) | Fiche M3 : textes conformes ; « Simple, vraiment » jugé inutile (EV-119) |
| Relecture en boucle (A-B10-04) | OK | Environ 38 lectures par minute et par appareil avant, 4 à 8 après |

## Anomalie

| ID | Niveau | Description | Pour reproduire |
|---|---|---|---|
| A-B11-02 | Mineure | Disque d'un dossier débranché ou pas monté, alors que Chrome a gardé l'accès : le nuage compte les photos comme « introuvables sur cet appareil », sans nommer le dossier ni proposer d'action. Seul l'accès expiré était prévu (A-B-01) | Album avec des photos de Lab pas encore en ligne ; démonter Lab ; ouvrir Ambrea ; toucher le nuage |

## Demandes de Richard (au registre)

- EV-117 : dans l'avis, placer la capture avant le message.
- EV-118 : remercier par « Merci d'avoir partagé votre avis ! ».
- EV-119 : accueil, retirer « Simple, vraiment ».

## Indicateurs

- Anomalies trouvées en recette : 1, dont 0 majeure (cible : 0 majeure).
- Tests automatiques : 349 (203 unitaires et composants, 146 E2E).
- Note de la fiche : 4,0 / 5 (4, 4, 4 ; cible ≥ 4). Confiance pour garder les albums : 4 / 5.
- Vitesse d'indexation : non mesurée (indexation non modifiée).

## Restes et nettoyage

- Compte personnel : pendant la recette, Richard a supprimé définitivement ses deux anciens albums de test (confirmé par lui) ; les copies de leurs photos ont quitté le stockage, sans copie orpheline. Son nouvel album « Test » a 6 photos de Lab, pas encore en ligne tant que le disque Lab n'est pas monté.
- Compte de test : 3 albums vides « Recette B11 », à supprimer avec l'accord de Richard.

## Rétrospective (proposée, à valider par Richard)

Bien marché : recette faite dans la foulée, relecture hors contexte utile (6 cas de perte rares trouvés et testés). Coincé : la perte d'albums avec deux onglets n'était couverte par aucun test ni aucune campagne. **Action** : le cas « deux onglets ouverts sur le PC » entre dans la recette de chaque version qui touche à la sauvegarde (liste de contrôle).
