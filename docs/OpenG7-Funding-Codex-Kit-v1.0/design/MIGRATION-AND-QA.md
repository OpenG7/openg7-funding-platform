# Plan de migration et recette
Base documentaire : f18d82c0130b031968b4ec85ef7576e58fc8d008. Les prescriptions ne sont pas des résultats d'exécution. Chaque lot nécessite autorisation, parité et retour préparé; le rollback ne doit jamais rejouer une mutation ni inverser une écriture.

| Lot | Périmètre | Sortie et arrêt |
|---|---|---|
| 0 | Inventaire, HEAD, routes, rôle-capacité, styles, fournisseurs et tests; comparer audit + cartographie. | Rapport read-only, liste écarts, captures baseline si autorisées localement; aucune modification applicative. |
| 1 | Registre navigation typé, trois groupes, liens actifs, Citadelle seulement si destination disponible. | Parité 26 patrons admin du SHA à confirmer, compteurs, session, focus, query/return, brouillon; rollback configuration nav, URL non touchées. |
| 2 | Shell, design tokens, admin-ui, façade/ports existants, préservation SSR et providers. | Trois palettes historiques, poids/requêtes avant-après, erreur/purge; anciens sélecteurs/tokens conservés. |
| 3 | P05–P08 registres, Dossiers, finance, courriels; préserver sous-routes et qualité. | Champs, filtres, pièces, preuves, CSV, allocation, remboursement/backfill autorisés; ancienne vue réouvrable sans réémettre. |
| 4 | P03/P04 intelligence, sous-vues et registre publications consultatif. | Parité entrées et autorisation exacte, simulation sans diffusion, une seule file, mécanismes de reprise; garder sous-vues/reçus. |
| 5 | P09–P14 gouvernance, diagnostics et accès. | Métriques distinctes des mutations owner; inconnus, OIDC, liens directs, jamais assouplir politique pour contourner panne. |
| 6 | P15–P24 compte, support, pages institutionnelles. | IdP confirmé, textes/version, FR/EN, aide unique, SSR public sans données privées; retirer entrées nouvelles sans altérer accords ou preuves. |
| 7 | P01/P16 carte, six thèmes et mouvement. | Accord sur thèmes/IDs, liste équivalente, clavier, mouvement réduit, mesures bundle et perf; revenir aux trois thèmes historiques si besoin. |
| 8 | Stabilisation, compatibilité, références, dette et [revue de la charge cognitive](#charge-cognitive). | Retirer uniquement usages prouvés morts, garder alias/adaptateurs jusqu'à validation explicite. |

## Règles non négociables
1. Paiement : Stripe webhook comme source financière, idempotence et réconciliation; aucune validation depuis retour navigateur.
2. Engagement : accord historique exact, version, allocations, crédits, dispenses, consentements, preuve et remboursement préservés. Séparer dépenses/allocations d'une facture de commandite.
3. Gouvernance : préparation, planification, réservation, approbation et exécution distinctes. Autorisation sur version exacte et revalidation avant livraison. Aucune mutation de publication depuis P07/P01; la Console conserve ses trois vues.
4. Permissions : reader/operator/owner tels que démontrés par code actuel, 401/403, contrôle API; ne pas déduire un droit depuis un bouton. Les rôles de P12 sont illustratifs. Compte personnel P17 ne donne pas de privilège admin.
5. Risque : résultat incertain = réconciliation; pas de double action, faux succès, suppression de preuve ou rollback de transaction. Pas d'opération externe, réelle, prod, migration DB, seed, git commit/push/PR ou déploiement sans autorisation explicite dans le lot.
6. UX : navigation pour toutes capacités qui existent; aucun ancien lien supprimé avant parité prouvée; maintenir matcher publications et CampaignsStore, retours, filtres, session, focus, brouillons.

## Écarts des maquettes à traiter (non exhaustifs)
| Pages | Écart / décision |
|---|---|
| P01 | La chaîne visuelle place « Publications » avant « Autorisation humaine ». Dans le code, distinguer préparation d'une publication et diffusion effective; aucune diffusion sans autorisation. Deux gates sont des états alternatifs par dossier, pas deux états globaux simultanés. |
| P02 | Chat, historique, réponses et brouillons ne prouvent pas un moteur connecté; confirmer fonction existante ou signaler démonstration/indisponible. |
| P03/P04 | Illustrations ne montrent pas toutes sous-vues ni actions réservées; conserver Préflight, calendrier IA, plans collectifs, simulation, édition, 3 vues Console et reçus. |
| P05/P07 | Les figures, monnaies, filtres et graphiques sont fictifs; garder montants, cash/allocations distincts, factures, avoirs, remboursements et CSV réels. |
| P06 | Carte/fiche ne remplace pas la qualité owner ni les dossiers historiques. |
| P08 | Deux coches vertes dans historique d'échec : corriger en badges d'échec, sans promettre réussite du retry. |
| P09 | Agrégats identiques aux détails et sourcés; en-tête de groupe comme accès sans 14e lien obligatoire. |
| P10 | Avant/après d'une consultation affiché dans la capture : masquer si aucune mutation ni comparaison consignée. |
| P11 | Quatre familles illustratives; OIDC et destinations doivent rester accessibles. Ne pas transmettre de secrets même masqués. |
| P12 | Rôles, droits, MFA et événements sont fictifs; utiliser seuils et contrats API exacts. Ne pas supprimer la révocation existante. |
| P13/P16 | Champs et validations proposés; préférences personnelles uniquement P16, contexte de service uniquement P13. |
| P14 | « Aucune incidence fonctionnelle » non démontrée : ne jamais afficher sans preuve; cohérence statuts/heure globale et détails. |
| P15/P17 | Avatar, courriel, rôle, appareils et dates illustratifs; liens IdP disponibles seulement; coches des conseils ne prouvent pas une protection appliquée. |
| P18/P19 | Contenus, version et guides à sourcer; aide publique sans contexte privé. |
| P20 | Mission éditoriale à approuver, liens publics existants; pas d'engagement inventé. |
| P21 | Chiffres fictifs : barres (4 000/3 000/1 500) et lignes (2 000/3 000/3 500) totalisent tous deux 8 500, mais catégories/lignes ne sont pas cohérentes. Calculer depuis une même projection publique, identifier CAD, période et fraîcheur; allocations non additionnées aux dépenses. |
| P22–P24 | Sommaires et impression/historique illustratifs; vrai document intégral, version/date approuvées, contenu officiel; ne pas présenter les placeholders comme politiques. |
| Toutes | Le footer admin ne montre pas toujours les six entrées cibles. Les images contiennent noms, dates, compteurs et détails fictifs; ne jamais les embarquer comme données. Responsive et contrastes à valider en rendu. |

<a id="charge-cognitive"></a>

## Lot 8 — Revue finale de la charge cognitive

Constats des lots 4 à 7, le 30 décembre 2026. Les niveaux indiquent le risque observé
avant les ajustements. Compléter cette liste au fil des lots puis reprendre chaque
parcours sur téléphone et ordinateur, en français et en anglais, après le lot 7.

- [ ] **Prestations — élevée, à traiter en premier.** Lorsque la préparation, les contrôles et les preuves sont dépliés, la prochaine action se perd dans les détails. Vérifier qu’on distingue la préparation du dossier de l’état de chaque prestation, notamment pour une dispense.
- [ ] **À traiter — élevée.** À 390 px de large, la première tâche commençait au-delà de 1 000 px, puis vers 703 px après ajustement. Vérifier qu’on repère la première tâche sans défiler et qu’on distingue les compteurs globaux des résultats filtrés.
- [ ] **Salle des moteurs — élevée.** Les destinations se trouvaient à environ 2 400 px du haut sur téléphone. Vérifier qu’on atteint directement la bonne destination et qu’on identifie son mode réel ou simulé avant toute action.
- [ ] **Décider — modérée.** Le mot « Approuver » se coupait sur téléphone. Vérifier la lisibilité des commandes et la portée de la confirmation sur un dossier avec plusieurs photos.
- [ ] **Publications — modérée.** Les commandes repoussaient le prochain lot sous le premier écran. Vérifier qu’on repère le prochain lot et qu’on distingue la file active du registre partiel des lots publiés ou annulés.
- [ ] **Configuration et état du système — élevée (lot 5).** À 390 px, deux boutons « Guide » et six raccourcis précédaient le premier diagnostic. Le guide général est désormais dans « Outils » sur mobile. Vérifier qu’on trouve rapidement le contrôle en cause et qu’on distingue un service configuré d’un service vérifié.
- [ ] **Soutien — modérée (lot 6).** À 390 px, l’index complet ajoutait 924 px de défilement entre la FAQ et la participation technique. La section repliée en occupe 184. Vérifier que le raccourci vers les ressources aide à retrouver une politique sans ralentir la recherche d’une contribution ou d’une commandite.
- [ ] **Mes préférences — modérée (lots 6 et 7).** À 390 px, la densité se trouvait sous trois aperçus. La densité et la réduction des animations sont maintenant visibles avant les six palettes. Les nouvelles palettes restent en bas du panneau. Vérifier qu’on trouve Le Royaume et qu’on comprend comment revenir au choix manuel après avoir suivi le thème du système.
- [ ] **Vue d’ensemble — modérée (lot 7).** À 390 px, ouvrir la liste des six destinations repousse les voyants sous les liens. La carte reste repliée à l’arrivée. Vérifier qu’on revient facilement aux alertes et qu’on distingue le total de la Console de décision des compteurs par espace.

Pour chaque point, noter la difficulté restante, la décision retenue et le résultat de la vérification avant de le cocher.

## Tests et preuves minimales
- Au HEAD, identifier scripts et fixtures existantes. Les points d'appui de l'audit sont `tests/admin-campaigns-store.test.mjs`, `tests/playwright/admin-campaigns.spec.ts`, `admin-attention.spec.ts`, `admin-pilotage.spec.ts`, `admin-engine-room.spec.ts`, `admin-access-ui.spec.ts`, `admin-premium-light.spec.ts`, `admin-dashboard-layout.spec.ts` (dossier tests/playwright). Vérifier aussi tests d'assistant et couverture sponsorship, public journeys et identity si pile adaptée. Ne pas supposer que ces suites sont exécutées ou complètes.
- Route × rôle × session absente/révoquée/valide × FR/EN; 404 et SSR public; conserver query, liens, refus sortie, sélection zéro/une/plusieurs, rechargement, changement d'identité, purge et refus attendus.
- Composants × écrans (360/768/1024/1440/1920), 200 %, clavier, focus, lecteur d'écran, manette simulée si support existant, contrastes, reduced motion, sans image et sans JS pour public SSR, stockage de thème, 6 thèmes après lot 7. Capture de référence et captures de rendu réel distinctes; source exacte des données et horodatage.
- Rejouer paiement confirmé côté webhook, replay, preuve, version, consentement, interdiction de publier après simple réservation, refus, retry et réconciliation, isolation des fixtures et masquage.
- Scripts candidats du manifeste audité, à confirmer au HEAD : yarn lint, yarn format:check, yarn build, yarn workspace @openg7/funding-web build --configuration production, yarn test, yarn docs:check, yarn test:ui:admin, yarn test:ui:public-journeys, yarn test:ui:platform-accessibility. N'exécuter qu'après accord et uniquement s'ils n'accèdent pas aux vrais fournisseurs/données ou opérations d'infra. Ne pas lancer suites identity/intégration/Docker/seed sans environnement autorisé isolé.
- Mesurer bundle, requêtes, LCP/CLS et rendu SSR au même SHA/fixtures/viewport avant-après; ne pas inventer de budget ni de score. Proposer seuils mesurables avant d'ajouter les illustrations, contrôler le coût par thème.

## Rapport obligatoire par lot
SHA, lot et périmètre autorisés, fichiers et symboles concernés, décisions et arbitrages, ancienne/nouvelle route, matrice capacité × rôle, diff, tests réellement exécutés (commande, résultat, limites), preuves d'équivalence, métriques comparées, risques bloquants, rollback visuel/structurel. Un lot s'arrête si une URL, une confirmation, un filtre, une preuve, un refus attendu ou un acte réservé change; traiter tout résultat incertain avant reprise. Le lot suivant nécessite accord explicite.
