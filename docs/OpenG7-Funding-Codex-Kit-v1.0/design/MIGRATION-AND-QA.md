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
| 8 | Stabilisation, compatibilité, références, dette et [suivi de la charge cognitive](#charge-cognitive). | Retirer uniquement usages prouvés morts, garder alias/adaptateurs jusqu'à validation explicite. |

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

## Registre de la charge cognitive

**Collecte en cours. Traitement en attente.** À chaque lot, noter ici toute surcharge
observée et la signaler dans le bilan. Préciser le lot, le parcours, le contexte,
l’obstacle, son impact et le niveau de priorité. Compléter les entrées existantes
si le même obstacle réapparaît.

Commencer les corrections de charge cognitive uniquement après la fin de tous les
lots et sur signal explicite de l’utilisateur pour ce chantier. Une demande de
continuer le lot suivant, de faire un commit ou d’ouvrir une PR ne déclenche pas
ce travail. Après le signal, reprendre chaque point, consigner la décision et
le résultat de la vérification avant de cocher la case.

### Constats des lots 4 à 7 et essais locaux du lot 8

Les niveaux indiquent le risque initial. Les notes du 31 décembre 2026 décrivent
les ajustements déjà essayés en français et en anglais sur téléphone et ordinateur
simulés. Les neuf points restent ouverts pour la revue finale.

- [ ] **Prestations — élevée.** La préparation du dossier pouvait sembler contredire une dispense. Le panneau rappelle la portée des contrôles dans ce cas. Une commande replie les détails et remet le focus sur l’état de la prestation sélectionnée. Le test distingue dispense et preuve de livraison et conserve la sélection.
- [ ] **À traiter — élevée.** À 390 px, la première tâche commençait au-delà de 1 000 px, puis vers 703 px. Avec les filtres repliés, elle commence désormais avant 620 px. Un lien filtré montre ses critères à l’arrivée. Les compteurs globaux restent distincts des résultats filtrés.
- [ ] **Salle des moteurs — élevée.** Les destinations se trouvaient à environ 2 400 px du haut. Conserver le sélecteur visible à l’arrivée. Le contrôle vérifie les modes Réel et Simulation, l’ouverture au clavier et le retour par Échap, sans écriture.
- [ ] **Décider — modérée.** Le mot « Approuver » ne se coupe plus. La confirmation étalait les trois médias sur plusieurs écrans. Les miniatures sont alignées avec les noms et statuts. Le scénario à trois photos vérifie la portée de la confirmation puis l’annulation sans commande. Des restrictions longues peuvent demander un défilement.
- [ ] **Publications — modérée.** Les commandes repoussaient le prochain lot. Conserver la file en premier et le registre replié. Le registre indique sa limite aux lots chargés. Les tests vérifient l’ordre, les filtres locaux et le retrait des données en cas d’échec.
- [ ] **Configuration et état du système — élevée.** Même avec le guide global dans « Outils », il fallait parcourir plusieurs cartes pour retrouver le service signalé. Le raccourci sous le titre donne le focus à la carte concernée. La lecture distingue configuration, observation datée et contrôle périmé. En français à 1 536 × 864 px, le bas de la première carte reste hors écran au chargement ([97,7 % visibles lors du contrôle du lot 8b](https://github.com/OpenG7/openg7-funding-platform/actions/runs/52992367330/job/164077913029)).
- [ ] **Soutien — modérée.** À 390 px, le repli de l’index ramenait sa hauteur de 924 à 184 px. Conserver la recherche et le raccourci. La recherche sans accents mène à la section Confidentialité. Les liens de contribution et de commandite et le dépliage sans JavaScript restent accessibles.
- [ ] **Mes préférences — modérée.** La densité et la réduction des animations précèdent les six palettes. Le Royaume reste en bas de liste. Le suivi du système nomme maintenant la palette restaurée à la désactivation. Le scénario retrouve Le Royaume et atteint la densité à 200 % de taille de texte.
- [ ] **Vue d’ensemble — modérée.** La liste des six destinations repousse les voyants sur téléphone. Elle reste repliée à l’arrivée. La commande de retour ferme la vue et remet le focus sur l’état des parcours. La Console indique le total des actions. Les compteurs disparaissent si la source est incomplète.

## Tests et preuves minimales
- Au HEAD, identifier scripts et fixtures existantes. Les points d'appui de l'audit sont `tests/admin-campaigns-store.test.mjs`, `tests/playwright/admin-campaigns.spec.ts`, `admin-attention.spec.ts`, `admin-pilotage.spec.ts`, `admin-engine-room.spec.ts`, `admin-access-ui.spec.ts`, `admin-premium-light.spec.ts`, `admin-dashboard-layout.spec.ts` (dossier tests/playwright). Vérifier aussi tests d'assistant et couverture sponsorship, public journeys et identity si pile adaptée. Ne pas supposer que ces suites sont exécutées ou complètes.
- Route × rôle × session absente/révoquée/valide × FR/EN; 404 et SSR public; conserver query, liens, refus sortie, sélection zéro/une/plusieurs, rechargement, changement d'identité, purge et refus attendus.
- Composants × écrans (360/768/1024/1440/1920), 200 %, clavier, focus, lecteur d'écran, manette simulée si support existant, contrastes, reduced motion, sans image et sans JS pour public SSR, stockage de thème, 6 thèmes après lot 7. Capture de référence et captures de rendu réel distinctes; source exacte des données et horodatage.
- Rejouer paiement confirmé côté webhook, replay, preuve, version, consentement, interdiction de publier après simple réservation, refus, retry et réconciliation, isolation des fixtures et masquage.
- Scripts candidats du manifeste audité, à confirmer au HEAD : yarn lint, yarn format:check, yarn build, yarn workspace @openg7/funding-web build --configuration production, yarn test, yarn docs:check, yarn test:ui:admin, yarn test:ui:public-journeys, yarn test:ui:platform-accessibility. N'exécuter qu'après accord et uniquement s'ils n'accèdent pas aux vrais fournisseurs/données ou opérations d'infra. Ne pas lancer suites identity/intégration/Docker/seed sans environnement autorisé isolé.
- Mesurer bundle, requêtes, LCP/CLS et rendu SSR au même SHA/fixtures/viewport avant-après; ne pas inventer de budget ni de score. Proposer seuils mesurables avant d'ajouter les illustrations, contrôler le coût par thème.

## Rapport obligatoire par lot
SHA, lot et périmètre autorisés, fichiers et symboles concernés, décisions et arbitrages, ancienne/nouvelle route, matrice capacité × rôle, diff, tests réellement exécutés (commande, résultat, limites), preuves d'équivalence, métriques comparées, risques bloquants, rollback visuel/structurel. Un lot s'arrête si une URL, une confirmation, un filtre, une preuve, un refus attendu ou un acte réservé change; traiter tout résultat incertain avant reprise. Le lot suivant nécessite accord explicite.
