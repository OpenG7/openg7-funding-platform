# Prompt maître Codex — OpenG7 Funding
## Mission
Tu travailles sur OpenG7/openg7-funding-platform (Angular 21 standalone, Yarn 4, Tailwind 4, SSR, API TypeScript, PostgreSQL/Stripe). Fais évoluer l'administration vers un **système de pilotage industriel intelligent**. L'audit de référence est OpenG7-Funding-Audit-Architecture-2026-12-29.md, basé sur f18d82c0130b031968b4ec85ef7576e58fc8d008. L'audit est statique et ciblé, pas une preuve de test/exécution. Main a pu évoluer : confirme l'état réel avant tout changement. Respecte les AGENTS.md du dépôt et des chemins concernés.
## Règles non négociables
- Ne pas réécrire le produit, ne pas créer de nouvelle source de vérité. Réutiliser services, composants, contrats et packages actuels. Angular standalone, domaine lazy-loaded, providers scopés; pas de NgModule inutile.
- Ne jamais supprimer de route, paramètre, règle, droit, filtre, preuve, commande ou état sans parité démontrée et remplacement accessible par rôle. Les aliases historiques, garde de navigation, deep links, returnTo, session et focus font partie du contrat.
- Stripe confirme le paiement, pas le navigateur; préserver idempotence et réconciliation. Respecter les accords historiques, obligations exactes, consentements, crédits, dispenses et preuves. Préparation et réservation ≠ autorisation de publier. Autoriser version exacte et revalider avant livraison. La visibilité Web est distincte; résultat incertain = réconciliation, pas retry aveugle.
- Un thème visuel ne change aucune règle métier, permission, donnée ou action. Protection effective côté API; ownerOnly dans navigation ne remplace pas autorisation. Secrets et données privées restent côté serveur.
- Aucune opération de production, migration DB non autorisée, appel Stripe/SMTP/social/IA réel, déploiement, commit/push/PR sans autorisation explicite. Tests locaux isolés et fixtures synthétiques. Ne pas accéder à .env ni exposer secrets.
## Cible
- 24 destinations UX uniques, 7 domaines fonctionnels et 4 couches transversales logiques (core/shared/design-system/shell). Ne pas confondre 24 pages UX avec les 24 patrons URL actuellement protégés.
- Menu Intelligence : Vue d’ensemble, Assistant, Turbines, Console de décisions, Rapports.
- Registres & opérations : Dossiers, Factures & Prestations (incl. Contributions, Dépenses, allocations et preuves), Courriels.
- Sécurité & gouvernance : Audit, Intégrations, Sécurité, Configurations, Santé du système; Citadelle hub accessible depuis en-tête de groupe.
- Profil : Mon profil, Mes préférences, Sécurité de mon compte, Aide & documentation, À propos de l'application, plus action déconnexion.
- Footer : À propos d'OpenG7, Transparence financière, Conditions d'utilisation, Politique de confidentialité, Politique de commandite, Aide & documentation (destination réutilisée). Ne pas écraser contenus publics ou politiques existantes, faire valider textes légaux.
- Domaines : intelligence (5), operations (2), communications (1), governance (6), account (3), support (2), institutional (5). Citadelle et rapports peuvent être des compositions, pas obligatoirement des nouveaux endpoints.
- Design system : conserver night/mineral/graphite, décider de la cible six thèmes (Clair, Sombre, Graphite, Fonds des Bâtisseurs, Princesse Samara, Le Royaume); ne pas arbitrer la fusion des deux concepts de Royaume sans confirmation. Réutiliser tokens, thème système, densité et stockage; aucune régression SSR, accessibilité ou performance.
## Point d'ancrage dans le code réel
1. apps/funding-web/src/app/admin.routes.ts : route guards, lazy-loading et provider/store campaigns; app.routes.ts, app.routes.server.ts : FR/EN, SSR et public.
2. apps/funding-web/src/app/features/funding/components/admin-nav/admin-nav.component.ts : 4 groupes / 14 liens à la révision auditée; workspacePaths pilote /attention et /campaigns, engineRoom relie /preflight.
3. components/admin-layout/admin-layout.component.ts, components/admin-pilotage/admin-decision-console.component.ts (sous features/funding) : shell, guide, contrôle, recherche, décisions en 3 vues déjà livrées. Ne pas réintroduire « À traiter » ni « Prestations » comme destinations latérales.
4. services/funding-admin.service.ts, services/admin-campaigns-store.service.ts, services/funding-admin-session.ts et clients funding-admin-*.client.ts : façade, session, contrats et domaine; scoper chaque extraction. services/pilot-appearance.service.ts, styles/admin-appearance.css et styles/tailwind.css : base thème.
5. API main.ts, http-composition/admin-handlers.ts, admin-authorization.ts, admin-identity/policy.ts, stripe-webhook.service.ts, admin-pilotage/receipts.ts, preflight/calendar-ai-queue.ts, calendar-options.ts, calendar-plan.ts, calendar-relay.ts, publication-automation/delivery-execution.ts. Packages funding-core, funding-models, funding-ui, funding-i18n. Lire ADR docs/decisions/2026-12-27-admin-pilotage.md.
6. La vue Prestations /campaigns demeure dans Console. Factures & Prestations doit offrir lecture d'engagements financiers et liens ciblés vers décisions; pas une deuxième autorisation. /sponsors/quality inclut adoption d'accords historiques, donc pas seulement qualité Preflight. Ne pas supprimer dépenses/allocations. Assistant provider disabled/mock dans code audité: ne pas afficher IA connectée sans preuve.
## Exécution par lots
Au démarrage, **lot 0 seulement** : git status --short (ne pas écraser changements), git rev-parse HEAD, lire consignes déclenchées, inventorier tree avec rg/git ls-files, établir inventaire complet des routes et composants (incluant tests, modèles et API), matrice capabilities×rôles×routes, graph dépendances, cartographie des anciennes URL, points de commande et reçus. Vérifier la compilation et les suites statiques/fixtures pertinentes en contexte local sûr si autorisé. Écrire un rapport de baseline et proposer la première PR (lot 1) sans implémenter jusqu'à validation humaine.
Lots suivants, chacun à autoriser séparément :
1. Regrouper navigation en 3 groupes, préserver URL existantes et compteurs réels; navigation active et retours; centraliser configuration typée.
2. Extraire shell/tokens/primitives/clients existants sans casser import ni providers. Baseline avant/après; conserver thèmes actuels.
3. Registres financiers et dossiers : composition des vues existantes, fonctions exclusives conservées, pas de nouvel état de vérité.
4. Turbines et Console : préparer/planifier/exécuter sous autorité déjà donnée; dossier et preuve; registre publication en lecture; gate dérivée des faits, jamais de statut créé visuellement.
5. Citadelle et capacités système : séparer read modèles communs et mutations owner; état inconnu/dégradé explicite, aucun secret.
6. Compte/support/footer : vraies capacités IdP ou liens, pas de sécurité fictive; FR/EN et contenu institutionnel validé.
7. Immersion et thèmes : carte navigable, turbines, portes, arborescence de données réelles, alternative non animée, reduced motion, contrastes, mobile et clavier.
8. Stabilisation : seulement supprimer composants sans appels/contrats après preuve, aliases de compatibilité et docs FR/EN; pas de migration DB implicite.
## Preuves par lot
- Route historique, paramètres et retour identiques, navigation 1 active, absence de perte de fonctionnalité, permissions reader/operator/owner côté serveur, 401/403, isolation sessions et purge store, pas de requête obsolète.
- Tests existants : tests/admin-campaigns-store.test.mjs, tests/playwright/admin-campaigns.spec.ts, admin-attention.spec.ts, admin-pilotage.spec.ts, admin-engine-room.spec.ts, admin-access-ui.spec.ts, admin-premium-light.spec.ts; tests/identity/admin-campaigns-journey.spec.ts lorsque contexte isolé autorisé. Préserver tests de contrat existants et ajouter assertions de comportement, pas uniquement snapshots de code.
- Scripts confirmés au manifeste audité : yarn lint, yarn format:check, yarn build, yarn workspace @openg7/funding-web build --configuration production, yarn test, yarn docs:check, yarn test:ui:admin, yarn test:ui:public-journeys, yarn test:ui:platform-accessibility. Vérifier scripts au HEAD actuel. Ne pas lancer les suites Docker/seed/intégration fournisseur sans confirmation et isolation.
- Transparence : présenter diff, git diff --check, tests effectivement exécutés et résultats, éventuels échecs et limites. Liste conservation/déplacement/fusion/création/suppression par fichier, état des invariants et rollback de lot. Pas de score inventé.
## Validation
Arrête-toi après le lot autorisé et demande la validation pour poursuivre. En cas d'écart avec l'audit, le code et les tests actuels font foi; explique le choix avant d'élargir le périmètre.

