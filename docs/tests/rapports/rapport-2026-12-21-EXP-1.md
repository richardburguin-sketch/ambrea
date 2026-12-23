# Rapport – Fiche EXP-1 (expérimentation « autonomie », D-47)

*Fiche remplie par Richard (et non par la testeuse) le 20/12/2026 sur la 2.0.0-beta.2, format « ambrea-fiche v1 ». Version condensée, ajoutée au dépôt le 23/12/2026, des deux documents du projet Claude (tri du 21/12 et relevé automatique). Les suites sont au registre de `docs/TRAJECTOIRE.md`.*

## Synthèse

**4,0 / 5 (6 notes), cible atteinte tout juste.** 35 étapes : 20 OK, 7 hésitations, 2 KO, 6 sans réponse. Verdict de Richard : résultat bon et acceptable au regard du gain, à faire évoluer sur cette base. Réserve : une seule personne, qui est aussi le concepteur.

| Mission | OK | Hésitation | KO | Sans réponse | Notes |
|---|---|---|---|---|---|
| M1 Accueil et compte (PC) | 4 | 1 (TF-ACC-09) | 1 (TF-ACC-07) | 0 | 4, 4 |
| M2 Albums sur deux appareils | 4 | 1 (TF-MVP-09) | 1 (TF-MVP-07) | 0 | 5 |
| M3 Livre sur téléphone | 8 | 1 (TF-J48-02) | 0 | 0 | 4, 3 |
| M4 HEIC (pas d'iPhone) | 0 | 0 | 0 | 4 | – |
| M5 Avis (remarques seulement) | 0 | 0 | 0 | 2 | – |
| M6 Décisions | 4 (D-45, 46, 47, 50) | 4 (D-48, 51, 52, 53) | 0 | 0 | 4 |

## Anomalies

| ID | Niveau | Constat |
|---|---|---|
| A-v200b2-01 | Majeure | Après connexion sur le PC, bibliothèque et albums d'avant absents ; le PC ne voit pas les albums du téléphone. En ligne, 4 albums sur 5 marqués supprimés le 20/12 à 23 h 44, rien d'effacé (D-41) |
| A-v200b2-02 | Mineure | La légende changée sur le téléphone n'arrive pas sur le PC |
| A-v200b2-03 | Mineure | Hésitation devant les avertissements avant l'export |

## Évolutions et décisions qui en sont sorties

| Sujet | Demande ou constat | Suite |
|---|---|---|
| Connexion et compte | Le consentement Google affiche un domaine « supabase.co » ; un seul bouton « Se connecter » ; accueil masqué une fois connecté ; état de la sauvegarde visible ; copies manuelles rangées dans « Mon compte » | EV-74 à EV-79, D-55, D-56 |
| Accueil | Titre trop négatif ; « Transmettre » doit parler du livre imprimé et non du PDF ; dire que le site marche sur tous les écrans | EV-92, D-66 |
| Bibliothèque | Photos rangées par année, puis par lieu | EV-80 |
| Éditeur et export | ✓ pour valider une légende ; ouvrir l'album exporté ; clarté de l'export 3/5 | EV-81, EV-82, EV-93 |
| Avis | Sans prénom si connecté, une seule forme, capture jointe et contrôlée | EV-83, EV-84 |
| Stockage des photos | Trois scénarios comparés : A sur les appareils, B copie des photos d'album chez Ambrea, C clouds de l'utilisateur. Recommandation : B + C | EV-85, D-54, remplacée en partie par D-75 |

## Outillage

La fiche ouvrait Thunderbird (lien `mailto:`) ; corrigé le 21/12 : « Envoyer avec Gmail » ouvre Gmail avec le message rempli.
