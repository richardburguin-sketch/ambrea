# Harnais v2 – liste de contrôle (EV-46)

*Une page par étape, à cocher. Le détail et les raisons restent dans `harnais-de-pratiques.md` ; une rétrospective modifie une ligne ici au lieu d'ajouter un paragraphe là-bas.*

## Cadrer (jalon) – 15 min
- [ ] **Lot composé** (harnais § 1 bis, D-100) : 3 jalons au plus, décisions prises, contenu annoncé à Richard
- [ ] `docs/ETAT.md` lu ; évolutions du registre concernées listées (EV-xx, A-xx)
- [ ] 2 ou 3 décisions posées avec une recommandation (D-xx) ; exigences des tiers vérifiées (imprimeur, Google…)
- [ ] Critère « terminé » écrit : téléphone 412 et 360 px d'abord (D-17)

## Écrire la campagne TF – avant le code
- [ ] Un cas par comportement visible, marqué `[auto]` (E2E) ou `[banc]` (geste humain, ressenti)
- [ ] Jeu de recette prêt : `node scripts/recette/jeu-de-recette.mjs <dossier> jeu.json` (EV-44), importé dans le profil Chrome de recette ou sur le S20 (supprimer d'abord les albums « Test »)

## Développer
- [ ] Une branche ; chaque fonctionnalité avec son test (identifiant en commentaire)
- [ ] Chaque cas `[auto]` couvert par un E2E, à 412 et 360 px s'il touche le téléphone
- [ ] `npm run verify` vert ; captures à 360 px relues

## Intégrer
- [ ] PR en français : contenu, tests, sécurité
- [ ] CI verte ; relecture hors contexte sans bloquant ; points « à corriger » au registre
- [ ] Fusion ; contrôle de mise en ligne sur le S20 (depuis D-53, avec le compte de test connecté) :
      `node ~/ambrea-lab/tel.mjs scripts/recette/s20-conditions-reelles.mjs <version>` → « tout OK » (EV-43)

## Recetter
- [ ] Recette sur le compte `ambrea.recette` dans le profil de recette (jamais le compte de Richard) ; cas 👤 envoyés par la fiche cliquable (§ 3 ter), pas dans le chat.
- [ ] Cas `[banc]` sur le S20 et sur la vraie bibliothèque (lecture seule) ; si la version touche à la sauvegarde : **deux onglets ouverts sur le PC** pendant qu'un album est créé sur le S20 (A-B10-02)
- [ ] Contrôle « grands-parents » : grand texte 150 %, clavier
- [ ] **Une fiche commune au lot** : 3 missions, 3 étapes au plus chacune, 15 minutes au plus ; remplie (testeuse, ou Richard pendant l'expérimentation D-47)
- [ ] Compte de test nettoyé une fois la fiche traitée : albums de l'essai supprimés, aucune photo orpheline (« Recette B8 » gardé), noté dans le rapport

## Corriger
- [ ] Chaque anomalie : identifiant, test qui échoue d'abord, correctif, re-recette dans la foulée

## Rendre compte et clore
- [ ] Rapport court dans `docs/tests/rapports/`
- [ ] Rétrospective : une ligne de cette page modifiée, fusionnée ou supprimée (jamais seulement ajoutée)
- [ ] `docs/ETAT.md` à jour **à chaque fusion** (oublié pendant l'expérimentation D-47), `docs/TRAJECTOIRE.md` à la clôture ; copies (projet Claude : ETAT, TRAJECTOIRE, cahier des charges, harnais) rafraîchies dans la foulée
