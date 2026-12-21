# Campagne TF-B7 – « Supprimer définitivement » (v2.0.0-beta.7)

*v1.0 – 21/12/2026. Décision : D-73 (revient sur D-43). Évolution : EV-97. Écrite avant le développement. Recette humaine groupée avec TF-B4 à TF-B6 (D-69).*

| ID | Exécutant | Étapes | Résultat attendu |
|---|---|---|---|
| TF-B7-01 | Claude `[auto]` E2E-B7-01 | « Mon compte › Albums supprimés », « Supprimer définitivement » | Une confirmation dit que c'est irréversible et que les photos d'origine restent sur les appareils ; « Annuler » ne change rien |
| TF-B7-02 | Claude `[auto]` E2E-B7-01 | Confirmer | L'album quitte la liste ; en ligne, seule une trace vide reste (`erased`, sans contenu) ; les copies de ses photos qu'aucun autre album n'utilise quittent le stockage ; celles d'un autre album restent |
| TF-B7-06 | Claude `[auto]` UT-B7-02 | Un appareil resté hors ligne a encore l'album effacé | À la synchronisation, il le retire et ne le renvoie jamais (le serveur refuse aussi de remplir une trace) |
| TF-B7-03 | Claude `[auto]` UT-B7-01 | Effacer un album encore en usage | Impossible : seul un album déjà supprimé peut être effacé (règle du serveur et du site) |
| TF-B7-04 | 👤 Richard | Effacer les albums de test du 20/12 | Ils disparaissent ; « Mon compte » montre l'espace libéré |
| TF-B7-05 | Claude | Dans Supabase, après TF-B7-04 | Plus que des traces vides pour ces albums ; aucune copie orpheline dans le seau |
