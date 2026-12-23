---
description: Lancer un jalon (étapes 1 à 3 du harnais) – argument : identifiant du jalon, ex. J4
---
Jalon visé : $ARGUMENTS

1. Lis `docs/ETAT.md`, puis uniquement les sections utiles de `docs/TRAJECTOIRE.md` et `docs/cahier-des-charges.md`.
2. **Cadrer** : pose à Richard 2 ou 3 décisions au plus, chacune avec ta recommandation, en une question groupée. Attends ses réponses. Note-les dans le journal des décisions (D-xx) du cahier des charges (modification ciblée, nouvelle étiquette `cdc-vX.Y` au commit).
3. **Campagne TF** : crée `docs/tests/campagne-TF-<jalon>.md`, avant le code. Marque chaque cas `[auto]` (sera un E2E) ou `[humain]` (banc, vraie bibliothèque, ressenti).
4. **Développer** sur `feat/<jalon>-<sujet>` : chaque fonctionnalité avec ses tests (identifiants du plan de tests), y compris les E2E des cas `[auto]`.
5. Mets `docs/ETAT.md` à jour (jalon en cours, prochaine action). Réponds court : ce qui est fait, ce que Richard doit faire.
