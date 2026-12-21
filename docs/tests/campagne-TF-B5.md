# Campagne TF-B5 – Lot « stockage » (v2.0.0-beta.5)

*v1.0 – 21/12/2026. Décisions : D-54 (B + C), D-57 (fichier d'origine), D-62 (offre gratuite et jauge), D-63 (envoi dès l'entrée dans un album), D-64 (suppression quand plus aucun album), D-65 (photos des albums existants). Évolutions : EV-85, EV-88. Écrite avant le développement. Recette humaine dans la même fiche que TF-B4 (D-57).*

## Préparation (une fois)

- Contrôle de mise en ligne : le pied de page affiche 2.0.0-beta.5.
- Sauvegarde : « Mon compte › Télécharger une copie de mes albums » sur le PC et sur le téléphone.
- Claude vérifie dans Supabase le seau privé `album-photos` et la table `album_photos` (règles d'accès par compte).

## Cas

| ID | Exécutant | Étapes | Résultat attendu |
|---|---|---|---|
| TF-B5-01 | Claude `[auto]` UT-B5-01 | Calcul de ce qu'il faut envoyer, retirer, récupérer | Une photo d'album absente du stockage est envoyée si l'appareil l'a ; une copie plus utilisée par aucun album (même supprimé et gardé en ligne) est retirée ; une photo d'album absente de l'appareil est récupérée |
| TF-B5-02 | Claude `[auto]` E2E-B5-01 | Connecté, mettre une photo dans un album | L'original et sa miniature partent dans le stockage du compte (`<compte>/<empreinte>`), puis la ligne de la photo ; le nuage montre l'envoi, puis « sauvegardé » |
| TF-B5-03 | Claude `[auto]` E2E-B5-02 | Sur un « autre appareil » (bibliothèque vide), ouvrir l'album | Les photos arrivent sous la source « Photos de vos albums » ; l'album s'affiche complet, sans « Photo introuvable » ; l'agrandissement lit l'original depuis le stockage |
| TF-B5-04 | Claude `[auto]` E2E-B5-03 | Retirer la photo de tous les albums | La copie et sa miniature sont supprimées du stockage, puis la ligne ; elle disparaît des autres appareils |
| TF-B5-05 | Claude `[auto]` UT-B5-02 | Envoi coupé, stockage plein | Reprise au tour suivant ; stockage plein : message clair, rien de perdu sur l'appareil |
| TF-B5-06 | Claude `[auto]` E2E-B5-04 | « Mon compte » | Espace utilisé « x Mo sur 1 Go » ; message à partir de 80 % |
| TF-B5-07 | Claude `[auto]` E2E-B5-05 | Page d'accueil et « Mon compte » | Les textes disent que les photos des albums sont gardées chez Ambrea ; « Confidentialité » ouvre la politique (FR et EN) |
| TF-B5-08 | Claude `[auto]` UT-B5-03 | Se déconnecter | Les photos venues du stockage et leurs miniatures quittent l'appareil ; les photos de l'appareil restent |
| TF-B5-09 | Claude `[auto]` E2E-B5-06 | Accessibilité, téléphone 360 px, texte à 150 % | Aucune violation grave dans « Mon compte » et la politique ; rien ne dépasse en largeur |
| TF-B5-10 | 👤 Richard | Premier lancement de la 2.0.0-beta.5 sur le PC puis le téléphone | Les photos des albums existants partent en arrière-plan (D-65) ; le nuage le montre ; Ambrea reste utilisable pendant l'envoi |
| TF-B5-11 | 👤 Richard | Ouvrir sur le PC un album fait sur le téléphone | Album complet, photos nettes en grand ; plus de « Photo introuvable » (M2 de la fiche EXP-1) |
| TF-B5-12 | 👤 Richard | Exporter depuis le PC le PDF d'un album fait sur le téléphone | PDF en pleine définition (originaux) |
| TF-B5-13 | 👤 Richard | Lire la politique de confidentialité et les nouveaux textes de l'accueil | Clairs, rassurants, exacts (textes à valider, D-53) |
| TF-B5-14 | Claude | Après la recette, dans Supabase | Espace utilisé cohérent avec « Mon compte » ; aucune copie orpheline |

## Nettoyage

Les photos de test restent dans le compte de test ; aucune copie orpheline dans le seau.
