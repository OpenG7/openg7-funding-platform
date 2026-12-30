# Matrice de migration

Révision `f18d82c0130b`. **3 394 / 3 394 fichiers**. [Légende des chemins et format](README.md). Le tableau est une projection du [registre structuré](architecture-mapping.json). Chercher par chemin, symbole principal ou ID. La matrice est normalisée pour ne pas répéter les mêmes règles et tests pour chaque méthode.

## Lire une correspondance complète

1. Prendre `files[id]` par recherche sur `id`. Le chemin, `kind`, `anchor` et `symbols` établissent le rôle technique et la plage observée. Les entrées d’un fichier héritent de son propriétaire par défaut. Si une route ou opération est identifiée, son affectation plus précise prime pour cette capacité. `routes`, `via` et `http` distinguent page, import direct par une page et gestionnaire. En l’absence de rattachement, aucune URL n’est déduite du seul nom.
2. Dans `edges`, filtrer `DEPENDS_ON` en cible puis en origine pour les dépendances. Les colonnes finales comptent arêtes entrantes, sortantes et fichiers de test directs distincts. `CALLS` et `CONSUMES` précisent les usages. Une référence d’import ou de chemin dans un test n’atteste pas une assertion. Les dépendances externes figurent dans `external`.
3. Joindre `owner` à `targets.id` pour la responsabilité proposée, la justification (`purpose`), la règle à préserver, le périmètre d’accès et le scénario à vérifier. Joindre les [routes et clients](CURRENT-ARCHITECTURE.md), les [droits par opération](SECURITY-MAPPING.md) et `journeys` pour les faits actuels, fonctions, transitions, tests et lacunes spécifiques. Pour les tests et documents, le rattachement désigne le sujet étudié, sans permission propre.
4. `action` et `lot` indiquent la transformation proposée. KEEP préserve un contrat sur place, MOVE déplace une présentation, MERGE réunit les accès, REFACTOR adapte la composition, EXTRACT sépare une responsabilité, CREATE concerne une cible sans fichier autonome, DEPRECATE conserve un refus historique, REVIEW suspend la décision. Aucune candidature REMOVE faute de preuve de parité. Les créations sont dans la [matrice des 24 cibles](TARGET-ARCHITECTURE.md).
5. **Risque projeté** P0 pour autorité, montants, données privées, session ou effet externe, P1 pour continuité de navigation et de service, P2 pour présentation ou information isolée. Le tri initial utilise chemin et domaine. Les règles sensibles priment à la revue. **Confiance** forte pour route, gestionnaire ou rattachement explicite, moyenne pour périmètre, template, schéma ou sujet importé, faible pour convention lexicale, index seul ou attribution incertaine. Elle qualifie la destination proposée. Aucun score d’exécution.
6. `public`, `demo`, `dev` et `ops` préservent les périmètres hors des 24 pages. `review` signifie aucune attribution suffisamment établie. Un tiret ou zéro signale une relation non relevée. Les fichiers d’un même module peuvent nécessiter plusieurs lots, celui affiché est le premier examen proposé.

**Exemple vérifiable.** `F45aab31a7b` désigne `AdminCampaignsPageComponent` (`W/pages/admin-campaigns-page/admin-campaigns-page.component.ts:60–471`). `R/admin.routes.ts:197–210` expose `/admin/fundraiser/campaigns` sous session avec store local. Rattachement P04, KEEP, lot 1. Préserver `returnTo`, sélection et reprise. `GET /admin/campaigns` est consultable sous session selon la politique, sans droit de décision induit. `T/admin-campaigns-store.test.mjs` et `T/identity/admin-campaigns-journey.spec.ts` sont des preuves indirectes de scénarios. La reprise après changement d’identité depuis le futur P07 reste à démontrer.

## Index des affectations

<!-- prettier-ignore -->
| Cible | Fonction | Fichiers | Confiance faible | Règle à préserver | Scénario à vérifier |
| --- | --- | --- | --- | --- | --- |
| P01 | Vue d’ensemble | 53 | 32 | Origine et fraîcheur des compteurs | Comparer carte et liste hors ligne, données partielles et focus |
| P02 | Assistant | 64 | 44 | Contexte privé, outils autorisés et mode explicite | Refuser outil inconnu et mutation depuis une réponse simulée |
| P03 | Turbines | 668 | 458 | Proposition, réservation, autorisation et envoi distincts | Replanifier après changement de source, sans envoi ni autorisation implicite |
| P04 | Console de décisions | 113 | 75 | Cible exacte, version, confirmation et reçu par acteur | Revenir par lien filtré et recharger après interruption sans rejouer |
| P05 | Rapports | 15 | 5 | Conserver sources et devises, mutations au registre | Rapprocher par période et devise sans fuite vers le public |
| P06 | Dossiers | 581 | 411 | Aucun changement rétroactif, aucune visibilité par paiement seul | Rejouer accès ciblé, adoption et dispense avec plusieurs occurrences |
| P07 | Factures & Prestations | 251 | 176 | Montants mineurs par devise, écritures compensatoires et documents immuables | Comparer PDF et CSV avant et après regroupement, relier une prestation exacte |
| P08 | Courriels | 59 | 39 | Déduplication, aucune relance aveugle | Couper après acceptation externe, vérifier absence de second envoi |
| P09 | Citadelle | 0 | 0 | Indicateurs sourcés et inconnus explicites | Simuler absence de droits sur une seule source |
| P10 | Audit | 8 | 3 | Acteur, cible, instant, résultat et corrélation sans secrets | Conserver pagination et filtre en revenant du dossier |
| P11 | Intégrations | 20 | 10 | Aucune information secrète dans les diagnostics | Changer de feed avec édition locale et connecteur indisponible |
| P12 | Sécurité | 94 | 62 | Origine, MFA et dernier propriétaire selon mode | Révoquer une session active et vérifier la purge multi-vues |
| P13 | Configurations | 54 | 28 | Lecture sans déclencher de commande | Vérifier qu’une navigation ne déclenche aucune sauvegarde |
| P14 | Santé du système | 17 | 12 | Données absentes distinctes de zéro | Perdre une source et distinguer inconnu, dégradé et interdit |
| P15 | Mon profil | 0 | 0 | Limiter au compte courant | Changer de compte sans reliquat d’identité |
| P16 | Mes préférences | 0 | 0 | Persistance compatible et défaut système | Synchroniser deux onglets et simuler stockage refusé |
| P17 | Sécurité de mon compte | 0 | 0 | Aucun privilège de gestion des autres comptes | Masquer les actions indisponibles et vérifier le retour IdP |
| P18 | Aide & documentation | 4 | 1 | Une destination, contexte privé isolé | Ouvrir sans session un lien partagé sans contexte privé |
| P19 | À propos de l’application | 0 | 0 | Ne pas révéler les paramètres de l’hôte | Vérifier version absente et absence de diagnostic privé |
| P20 | À propos d’OpenG7 | 6 | 1 | Sens distinct des pages et liens FR et EN | Vérifier liens dans les deux langues sans JavaScript |
| P21 | Transparence financière | 50 | 27 | Agrégats filtrés, source et frais estimés identifiables | Comparer modes de lecture et absence de notes internes |
| P22 | Conditions d’utilisation | 5 | 2 | Aucun remplacement de consentement | Retrouver la version liée à une acceptation antérieure |
| P23 | Politique de confidentialité | 0 | 0 | Aucun engagement juridique déduit du code | Vérifier version, langue et liens depuis chaque entrée |
| P24 | Politique de commandite | 0 | 0 | Offre et droits acquis restent versionnés | Comparer une ancienne offre et une nouvelle dans les deux langues |
| core | Session et transport | 89 | 81 | Purge et refus sans fuite | Changer de session en vol et ignorer la réponse périmée |
| shared | Primitives et utilitaires | 27 | 21 | Aucun état métier concurrent | Contrôler consommateurs et imports publics |
| design-system | Système visuel | 36 | 7 | Aucun effet des palettes sur les droits | Tester clavier, contraste, zoom, mouvement réduit et SSR |
| shell | Cadre de navigation | 122 | 75 | Liens profonds, retour, focus et brouillons | Un seul lien actif par espace, retour et refus de sortie |
| public | Parcours publics hors cible | 332 | 223 | Autorité serveur et projections minimales | Rejouer le retour Checkout et le suivi privé en FR et EN |
| demo | Démonstrations | 90 | 8 | Aucun effet métier réel | Vérifier la séparation des données simulées |
| dev | Outils locaux | 37 | 23 | Aucun accès de production implicite | Vérifier le refus hors contexte local |
| ops | Exploitation et infrastructure | 331 | 119 | Aucun changement de déploiement implicite | Examiner les dépendances de lancement sans effet externe |
| review | Affectation non établie | 268 | 268 | Ne rien retirer sans preuve | Identifier le point d’entrée et établir une preuve de parité |

## Détail par propriétaire proposé

### P01 · Vue d’ensemble (53)

Projeter les métriques et les alertes du cockpit. Lecture selon session.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `F3759011fc3` | `A/admin-cockpit/activity.ts` | module `getCockpitActivity@55-126` | KEEP · 7 | P1 · faible | 2 / 2 / 1 | — |
| `F3611cc8032` | `A/admin-cockpit/journeys.projection.ts` | module `buildPlatformJourneys@78-211` | KEEP · 7 | P1 · faible | 2 / 1 / 1 | — |
| `F1e83b6ab42` | `A/admin-cockpit/journeys.ts` | module `readFacts@81-375` | KEEP · 7 | P1 · faible | 3 / 5 / 2 | — |
| `F5794248523` | `A/admin-cockpit/metrics.ts` | module `buildCockpitMetrics@19-125` | KEEP · 7 | P1 · faible | 4 / 3 / 3 | — |
| `Fb1618592c4` | `A/admin-cockpit/read.ts` | module `connectForRead@6-27` | KEEP · 7 | P1 · faible | 9 / 1 / 2 | — |
| `Fa540685325` | `A/admin-cockpit/stripe-connection.ts` | module `readStripeConnection@4-11` | KEEP · 7 | P0 · faible | 2 / 0 / 1 | — |
| `F027a692820` | `A/admin-cockpit/systems.ts` | module `createCockpitSystemsReader@33-214` | KEEP · 7 | P1 · faible | 4 / 3 / 3 | — |
| `Fd9fb28461b` | `A/admin-insights.http.ts` | HTTP `createAdminInsightsHttpHandler@59-284` | KEEP · 7 | P1 · forte | 3 / 4 / 1 | — |
| `Fe4010f3f42` | `A/contributions-dashboard.repository.ts` | repository `getAdminDashboardOverview@124-164` | KEEP · 7 | P1 · faible | 3 / 3 / 2 | — |
| `F08f552d338` | `W/components/admin-cockpit/admin-cockpit-activity.component.ts` | Component `AdminCockpitActivityComponent@16-112` | KEEP · 7 | P1 · faible | 3 / 5 / 1 | — |
| `F7f332aa15b` | `W/components/admin-cockpit/admin-cockpit-date-time.ts` | module `formatCockpitDateTime@2-8` | KEEP · 7 | P1 · faible | 7 / 0 / 1 | — |
| `F0443b41d11` | `W/components/admin-cockpit/admin-cockpit-metrics.component.css` | CSS | KEEP · 7 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fd7d2a3c81d` | `W/components/admin-cockpit/admin-cockpit-metrics.component.html` | HTML | KEEP · 7 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fa131990ee8` | `W/components/admin-cockpit/admin-cockpit-metrics.component.ts` | Component `AdminCockpitMetricsComponent@19-65` | KEEP · 7 | P1 · faible | 1 / 9 / 0 | — |
| `F4a9f7b25f7` | `W/components/admin-cockpit/admin-cockpit-status.component.css` | CSS | KEEP · 7 | P1 · moyenne | 1 / 0 / 0 | — |
| `F26c923612e` | `W/components/admin-cockpit/admin-cockpit-status.component.ts` | Component `AdminCockpitStatusComponent@11-45` | KEEP · 7 | P1 · faible | 5 / 3 / 0 | — |
| `F78ff60d0bc` | `W/components/admin-cockpit/admin-cockpit-systems.component.ts` | Component `AdminCockpitSystemsComponent@19-120` | KEEP · 7 | P1 · faible | 1 / 9 / 0 | — |
| `F46670b8f41` | `W/components/admin-cockpit/admin-cockpit-trend.component.css` | CSS | KEEP · 7 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fa4597703e9` | `W/components/admin-cockpit/admin-cockpit-trend.component.html` | HTML | KEEP · 7 | P1 · moyenne | 1 / 0 / 0 | — |
| `F02199ed593` | `W/components/admin-cockpit/admin-cockpit-trend.component.ts` | Component `AdminCockpitTrendComponent@14-107` | KEEP · 7 | P1 · faible | 1 / 4 / 0 | — |
| `Fc943617a63` | `W/components/admin-cockpit/admin-cockpit.css` | CSS | KEEP · 7 | P1 · moyenne | 3 / 0 / 0 | — |
| `F312b38ec01` | `W/components/admin-cockpit/admin-platform-journeys.component.css` | CSS | KEEP · 7 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fa1cb0c62d5` | `W/components/admin-cockpit/admin-platform-journeys.component.html` | HTML | KEEP · 7 | P1 · moyenne | 1 / 0 / 0 | — |
| `F2c7a80c608` | `W/components/admin-cockpit/admin-platform-journeys.component.ts` | Component `AdminPlatformJourneysComponent@37-159` | KEEP · 7 | P1 · faible | 1 / 12 / 0 | — |
| `F8fa82d5a36` | `W/components/admin-cockpit/admin-stripe-status.component.css` | CSS | KEEP · 7 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fb433edc943` | `W/components/admin-cockpit/admin-stripe-status.component.ts` | Component `AdminStripeStatusComponent@17-104` | KEEP · 7 | P0 · faible | 2 / 6 / 0 | — |
| `Fc0e7185848` | `W/components/admin-cockpit/admin-system-cards.component.css` | CSS | KEEP · 7 | P1 · moyenne | 1 / 0 / 0 | — |
| `F3a76bfcace` | `W/components/admin-cockpit/admin-system-cards.component.ts` | Component `AdminSystemCardsComponent@22-97` | KEEP · 7 | P1 · faible | 1 / 7 / 0 | — |
| `F48be1c2d0a` | `W/components/admin-cockpit/admin-system-status.css` | CSS | KEEP · 7 | P1 · moyenne | 2 / 0 / 0 | — |
| `F0b0b6ca574` | `W/components/admin-cockpit/cockpit-block.ts` | module `createCockpitBlock@38-203` | KEEP · 7 | P1 · faible | 8 / 4 / 0 | — |
| `Fc89e612e7b` | `W/components/admin-cockpit/platform-journey-state.ts` | module `createJourneyClock@7-46` | KEEP · 7 | P1 · faible | 3 / 1 / 1 | — |
| `F232bd6e042` | `W/components/admin-cockpit/system-state.ts` | module `systemExpired@8-18` | KEEP · 7 | P1 · faible | 4 / 1 / 0 | — |
| `Fc670dd9fb9` | `W/pages/admin-dashboard-page/admin-dashboard-page.component.css` | CSS | KEEP · 7 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fc5ca9e8159` | `W/pages/admin-dashboard-page/admin-dashboard-page.component.html` | HTML | KEEP · 7 | P1 · moyenne | 2 / 0 / 1 | — |
| `F9bb8370c34` | `W/pages/admin-dashboard-page/admin-dashboard-page.component.ts` | page `AdminDashboardPageComponent@31-157` | REFACTOR · 7 | P1 · forte | 2 / 16 / 1 | — |
| `F332b5e2098` | `W/services/funding-admin-diagnostics.client.ts` | client `FundingAdminDiagnosticsClient@20-110` | KEEP · 7 | P1 · faible | 1 / 3 / 0 | J15 |
| `Fc6f7cb479e` | `V/assets/i18n/admin-platform-journeys.en.json` | i18n | KEEP · 7 | P1 · faible | 1 / 0 / 0 | — |
| `F1426184c42` | `V/assets/i18n/admin-platform-journeys.fr-CA.json` | i18n | KEEP · 7 | P1 · faible | 1 / 0 / 0 | — |
| `F14893722e2` | `C/admin-cockpit.ts` | module `AdminCockpitMetrics@27-45` | KEEP · 7 | P1 · faible | 1 / 0 / 0 | — |
| `F00aaf41346` | `C/admin-platform-journeys.ts` | module `AdminPlatformJourneyStepId@32-51` | KEEP · 7 | P1 · faible | 1 / 0 / 0 | — |
| `Fb934ec1aa2` | `T/admin-cockpit-date-time.test.mjs` | test Node `test@13-23` | KEEP · 7 | P1 · moyenne | 0 / 1 / 0 | — |
| `F0725696ff3` | `T/admin-cockpit.test.mjs` | test Node `test@486-533` | KEEP · 7 | P1 · faible | 0 / 4 / 0 | — |
| `F12d3c74f60` | `T/admin-dashboard-availability.test.mjs` | test Node `test@15-40` | KEEP · 7 | P1 · faible | 0 / 2 / 0 | — |
| `Fb63051c1dc` | `T/admin-insights-http.test.mjs` | test Node `fixture@12-88` | KEEP · 7 | P1 · faible | 0 / 6 / 0 | — |
| `Faf4cf616d1` | `T/admin-platform-journeys.test.mjs` | test Node `test@102-157` | KEEP · 7 | P1 · moyenne | 0 / 2 / 0 | — |
| `F5fda547fb5` | `T/admin-stripe-connection.test.mjs` | test Node `test@9-63` | KEEP · 7 | P0 · moyenne | 0 / 1 / 0 | — |
| `F7a0ba6ae6a` | `T/identity/cockpit-financial-values.spec.ts` | Playwright `test@13-290` | KEEP · 7 | P0 · faible | 0 / 3 / 0 | — |
| `F7cc966f387` | `T/integration/admin-cockpit.integration.mjs` | intégration `test@10-232` | KEEP · 7 | P1 · moyenne | 0 / 4 / 0 | — |
| `F3e1050443f` | `T/integration/admin-platform-journeys.integration.mjs` | intégration `test@100-563` | KEEP · 7 | P1 · moyenne | 0 / 2 / 0 | — |
| `F046211051d` | `T/playwright/admin-cockpit.spec.ts` | Playwright `test@299-388` | KEEP · 7 | P1 · faible | 0 / 4 / 0 | — |
| `F4cb7558904` | `T/playwright/admin-dashboard-layout.spec.ts` | Playwright `test@202-380` | KEEP · 7 | P1 · faible | 0 / 5 / 0 | — |
| `F8a22f9a1d3` | `T/playwright/admin-platform-journeys.spec.ts` | Playwright `test@173-259` | KEEP · 7 | P1 · moyenne | 0 / 3 / 0 | — |
| `F190b3a08f5` | `T/playwright/support/cockpit-fixtures.ts` | support test `cockpitFixtures@12-280` | KEEP · 7 | P1 · faible | 11 / 1 / 0 | — |

### P02 · Assistant (64)

Conserver outils bornés et préparation de brouillons. Lecture, préparation selon rôle.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `F94a38c6bac` | `A/admin-assistant.http.ts` | HTTP `createAdminAssistantHttpHandler@55-318` | KEEP · 2 | P1 · forte | 3 / 3 / 1 | — |
| `F6ac3889c44` | `A/admin-assistant/attention.service.ts` | service `buildAdminAssistantFinancialOverview@69-86` | KEEP · 2 | P1 · faible | 17 / 19 / 10 | — |
| `Ffb7a6feb94` | `A/admin-assistant/attention/compose.ts` | module `buildAttentionItems@34-52` | KEEP · 2 | P1 · faible | 2 / 9 / 0 | — |
| `F6f478103d3` | `A/admin-assistant/attention/contracts.ts` | contrat `AttentionDataset@35-52` | KEEP · 2 | P1 · faible | 13 / 4 / 0 | — |
| `F3c03a02183` | `A/admin-assistant/attention/dataset.ts` | module `createAttentionDatasetLoader@52-110` | KEEP · 2 | P1 · faible | 4 / 7 / 2 | — |
| `F212bb6f388` | `A/admin-assistant/attention/email.detectors.ts` | module `detectFailedEmailItems@45-81` | KEEP · 2 | P0 · faible | 3 / 3 / 1 | — |
| `F657303f11e` | `A/admin-assistant/attention/financial.detectors.ts` | module `detectFinancialWarningItems@9-79` | KEEP · 2 | P1 · faible | 3 / 4 / 1 | — |
| `F818d3d8dba` | `A/admin-assistant/attention/media.repository.ts` | repository `listSponsorshipMediaForAttention@8-48` | KEEP · 2 | P0 · faible | 3 / 2 / 1 | — |
| `F1af3022c37` | `A/admin-assistant/attention/obligation.detectors.ts` | module `detectSponsorshipObligationItems@15-136` | KEEP · 2 | P1 · faible | 2 / 3 / 1 | — |
| `Fd60010623a` | `A/admin-assistant/attention/operational-priority.ts` | module `prioritizeOperationalItems@18-151` | KEEP · 2 | P1 · faible | 3 / 2 / 1 | — |
| `F0b7665fc62` | `A/admin-assistant/attention/publication-execution.ts` | module `loadPublicationSlotExecutions@9-24` | KEEP · 2 | P0 · faible | 4 / 1 / 0 | — |
| `F9e8f2a4400` | `A/admin-assistant/attention/publication.detectors.ts` | module `detectLatePublicationItems@71-168` | KEEP · 2 | P0 · faible | 2 / 8 / 0 | — |
| `F0250a02fbb` | `A/admin-assistant/attention/shared.ts` | module `severityForAge@20-35` | KEEP · 2 | P1 · faible | 8 / 1 / 0 | — |
| `Faa7919e507` | `A/admin-assistant/attention/sponsorship.detectors.ts` | module `detectSponsorshipMediaReviewItems@19-87` | KEEP · 2 | P0 · faible | 2 / 6 / 0 | — |
| `F30e6f7f449` | `A/admin-assistant/attention/summary.ts` | module `buildSummaryFromDataset@44-90` | KEEP · 2 | P1 · faible | 4 / 5 / 2 | — |
| `F7d65a3b666` | `A/admin-assistant/attention/workflows.ts` | module `loadAttentionPublicationWorkflows@44-96` | KEEP · 2 | P1 · faible | 5 / 5 / 1 | — |
| `F2dbc26a866` | `A/admin-assistant/config.ts` | module `loadAdminAssistantConfig@32-58` | KEEP · 2 | P1 · faible | 6 / 1 / 3 | — |
| `F818aec2e5d` | `A/admin-assistant/context.repository.ts` | repository `loadSponsorshipAssistantDataset@19-129` | KEEP · 2 | P1 · faible | 9 / 8 / 1 | — |
| `F7cab65076d` | `A/admin-assistant/context.service.ts` | service `buildSponsorshipAssistantContext@32-116` | KEEP · 2 | P1 · faible | 9 / 9 / 8 | — |
| `F9f9b4a22ea` | `A/admin-assistant/orchestrator.ts` | module `runAdminAssistantQuery@87-199` | KEEP · 2 | P1 · faible | 3 / 7 / 2 | — |
| `F68b4f37893` | `A/admin-assistant/preparation.service.ts` | service `englishDraft@421-515` | KEEP · 2 | P1 · faible | 10 / 10 / 9 | — |
| `Ffa5c43a9e6` | `A/admin-assistant/prompt.ts` | module `ADMIN_ASSISTANT_SYSTEM_PROMPT@8-24` | KEEP · 2 | P1 · faible | 1 / 0 / 0 | — |
| `F343fcd0920` | `A/admin-assistant/provider.ts` | module `selectTools@62-135` | KEEP · 2 | P1 · faible | 3 / 3 / 2 | — |
| `Fd644453b73` | `A/admin-assistant/sponsorship-reference.ts` | module `findSponsorshipByReference@4-15` | KEEP · 2 | P0 · faible | 2 / 1 / 0 | — |
| `F3c6062ec93` | `A/admin-assistant/tool-registry.ts` | module `explainSponsorshipTool@180-240` | KEEP · 2 | P1 · faible | 4 / 5 / 2 | — |
| `F85bd040226` | `W/components/admin-assistant/admin-assistant-answer.component.ts` | Component `AdminAssistantAnswerComponent@12-64` | KEEP · 2 | P1 · faible | 2 / 4 / 0 | — |
| `Fff53467d75` | `W/components/admin-assistant/admin-assistant-context.component.html` | HTML | KEEP · 2 | P1 · moyenne | 1 / 0 / 0 | — |
| `F36003984fe` | `W/components/admin-assistant/admin-assistant-context.component.ts` | Component `AdminAssistantContextComponent@39-235` | KEEP · 2 | P1 · faible | 3 / 13 / 0 | — |
| `Fe0493493ce` | `W/components/admin-assistant/admin-assistant-draft.component.ts` | Component `AdminAssistantDraftComponent@12-60` | KEEP · 2 | P1 · faible | 2 / 4 / 0 | — |
| `F504843ca0b` | `W/components/admin-assistant/admin-assistant.css` | CSS | KEEP · 2 | P1 · moyenne | 3 / 0 / 0 | — |
| `Fd030afd49b` | `W/models/admin-assistant-navigation.ts` | contrat `assistantDossierReturn@30-70` | KEEP · 2 | P1 · faible | 4 / 2 / 1 | — |
| `F0574bc113c` | `W/pages/admin-assistant-page/admin-assistant-controller.ts` | module `AdminAssistantController@53-370` | KEEP · 2 | P1 · faible | 2 / 5 / 1 | — |
| `F0137e4168a` | `W/pages/admin-assistant-page/admin-assistant-labels.ts` | module `AdminAssistantLabels@9-81` | KEEP · 2 | P1 · faible | 1 / 2 / 0 | — |
| `Fa640230d04` | `W/pages/admin-assistant-page/admin-assistant-page.component.css` | CSS | KEEP · 2 | P1 · moyenne | 1 / 0 / 0 | — |
| `F1ebb59bdf1` | `W/pages/admin-assistant-page/admin-assistant-page.component.html` | HTML | KEEP · 2 | P1 · moyenne | 1 / 0 / 0 | — |
| `F8ad89f1b8b` | `W/pages/admin-assistant-page/admin-assistant-page.component.ts` | page `AdminAssistantPageComponent@61-281` | KEEP · 2 | P1 · forte | 1 / 28 / 0 | — |
| `Fce1c0b1a6b` | `W/pages/admin-assistant-page/admin-assistant-question.component.css` | CSS | KEEP · 2 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fe8f3ac7199` | `W/pages/admin-assistant-page/admin-assistant-question.component.html` | HTML | KEEP · 2 | P1 · moyenne | 1 / 0 / 0 | — |
| `F51f6f9ef45` | `W/pages/admin-assistant-page/admin-assistant-question.component.ts` | Component `AdminAssistantQuestionComponent@18-52` | KEEP · 2 | P1 · faible | 1 / 9 / 0 | — |
| `F894394173e` | `W/pages/admin-assistant-page/admin-assistant-summary.component.css` | CSS | KEEP · 2 | P1 · moyenne | 1 / 0 / 0 | — |
| `F45ebf17b7c` | `W/pages/admin-assistant-page/admin-assistant-summary.component.html` | HTML | KEEP · 2 | P1 · moyenne | 1 / 0 / 0 | — |
| `F061f3d4b36` | `W/pages/admin-assistant-page/admin-assistant-summary.component.ts` | Component `AdminAssistantSummaryComponent@13-35` | KEEP · 2 | P1 · faible | 1 / 8 / 0 | — |
| `F3307748dd7` | `W/pages/admin-assistant-page/admin-assistant-surface.css` | CSS | KEEP · 2 | P1 · moyenne | 3 / 0 / 0 | — |
| `F5a195e5ce8` | `W/pages/admin-assistant-page/admin-assistant.contracts.ts` | contrat `AssistantLoadState@1-2` | KEEP · 2 | P1 · faible | 3 / 0 / 0 | — |
| `Fd9ee9a4eb6` | `W/services/funding-admin-assistant.client.ts` | client `FundingAdminAssistantClient@15-93` | KEEP · 2 | P1 · faible | 1 / 3 / 0 | — |
| `F49843ea096` | `C/admin-assistant-context.ts` | module `AdminAssistantContext@25-47` | KEEP · 2 | P1 · faible | 3 / 3 / 0 | — |
| `F640276fa7d` | `C/admin-assistant.ts` | module `AdminAttentionItem@53-76` | KEEP · 2 | P1 · faible | 3 / 3 / 0 | — |
| `F65c5b866ac` | `T/admin-assistant-context.test.mjs` | test Node `test@42-108` | KEEP · 2 | P1 · faible | 0 / 5 / 0 | — |
| `F2a7ddfc92a` | `T/admin-assistant-controller.test.mjs` | test Node `test@474-528` | KEEP · 2 | P1 · moyenne | 0 / 2 / 0 | — |
| `F75f577c56b` | `T/admin-assistant-http.test.mjs` | test Node `fixture@9-102` | KEEP · 2 | P1 · moyenne | 0 / 2 / 0 | — |
| `Fc2a614b752` | `T/admin-assistant-navigation.test.mjs` | test Node `test@128-149` | KEEP · 2 | P1 · moyenne | 0 / 1 / 0 | — |
| `Fb2abd5dcd9` | `T/admin-attention-dataset.test.mjs` | test Node `test@57-151` | KEEP · 2 | P1 · moyenne | 0 / 1 / 0 | — |
| `Fbb851e1978` | `T/admin-attention-email-financial.test.mjs` | test Node `test@144-186` | KEEP · 2 | P0 · moyenne | 0 / 3 / 0 | — |
| `F81edbe6ad0` | `T/admin-attention-publication-detectors.test.mjs` | test Node `dataset@12-31` | KEEP · 2 | P0 · moyenne | 0 / 1 / 0 | — |
| `F87fa63f909` | `T/admin-attention-sponsorship-detectors.test.mjs` | test Node `test@26-42` | KEEP · 2 | P0 · moyenne | 0 / 1 / 0 | — |
| `F06765d93e1` | `T/admin-attention-summary.test.mjs` | test Node `test@78-147` | KEEP · 2 | P1 · moyenne | 0 / 1 / 0 | — |
| `Ffad46ad3bb` | `T/funding-admin-assistant-coverage.test.mjs` | test Node `test@19-80` | KEEP · 2 | P1 · faible | 0 / 12 / 0 | — |
| `Ff512fcc7f2` | `T/funding-admin-assistant.test.mjs` | test Node `test@134-235` | KEEP · 2 | P1 · faible | 0 / 10 / 0 | — |
| `F91c9f8aeb8` | `T/identity/admin-assistant-contract-journey.spec.ts` | Playwright `test@8-108` | KEEP · 2 | P0 · faible | 0 / 2 / 0 | — |
| `F093dec94e4` | `T/integration/admin-assistant-context.integration.mjs` | intégration `test@12-350` | KEEP · 2 | P1 · faible | 0 / 6 / 0 | — |
| `F27b23357a8` | `T/playwright/admin-assistant-context.spec.ts` | Playwright `fixtures@162-344` | KEEP · 2 | P1 · faible | 0 / 3 / 0 | — |
| `F7389826b5f` | `T/playwright/admin-assistant-overview.spec.ts` | Playwright `fixtures@179-343` | KEEP · 2 | P1 · faible | 0 / 4 / 0 | — |
| `F795a132501` | `T/playwright/admin-assistant.spec.ts` | Playwright `test@335-413` | KEEP · 2 | P1 · faible | 0 / 2 / 0 | — |
| `Fa84c1ced38` | `T/sponsorship-review-policy.test.mjs` | test Node `test@49-119` | KEEP · 2 | P0 · moyenne | 0 / 3 / 0 | — |

### P03 · Turbines (668)

Réunir les accès à la production éditoriale. Lecture filtrée, opérateur ou propriétaire selon action.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `F8047b4d53d` | `apps/funding-api/migrations/006_add_sponsorship_publication_feed.sql` | SQL `idx_fund_contributions_sponsor_public_slug@11` | KEEP · 4 | P0 · faible | 2 / 0 / 2 | — |
| `F2ba761a161` | `apps/funding-api/migrations/007_add_admin_audit_and_publication_drafts.sql` | SQL `admin_audit_log@3` | KEEP · 4 | P0 · faible | 2 / 0 / 2 | — |
| `F0d57ad9cda` | `apps/funding-api/migrations/008_add_sponsorship_publication_batches.sql` | SQL `sponsor_publication_batches@3` | KEEP · 4 | P0 · faible | 1 / 0 / 1 | — |
| `F0d42096a52` | `apps/funding-api/migrations/015_create_social_publication_jobs.sql` | SQL `social_publication_jobs@3` | KEEP · 4 | P0 · faible | 1 / 0 / 1 | — |
| `F8e14d7bcd3` | `apps/funding-api/migrations/016_create_publication_slots.sql` | SQL `publication_slots@3` | KEEP · 4 | P0 · faible | 2 / 0 / 2 | — |
| `F25deaacaec` | `apps/funding-api/migrations/022_create_publication_automation.sql` | SQL `publication_feeds@1` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Ffbcced156f` | `apps/funding-api/migrations/023_prepare_publications_for_human_review.sql` | SQL | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `F6a726cd6cc` | `apps/funding-api/migrations/025_create_publication_editorial_profiles.sql` | SQL `publication_editorial_profiles@1` | KEEP · 4 | P0 · faible | 1 / 0 / 1 | — |
| `Fce95d8e2a4` | `apps/funding-api/migrations/026_create_publication_worker_settings.sql` | SQL `publication_worker_settings@2` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Fd9f9f523ea` | `apps/funding-api/migrations/042_publication_account_reservations.sql` | SQL `publication_account_leases@4` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `F757218d9c2` | `apps/funding-api/migrations/045_sponsorship_publication_formats.sql` | SQL | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `F828c0bd1d3` | `apps/funding-api/migrations/047_publication_visual_sources.sql` | SQL `publication_delivery_photos@6` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `F410108c212` | `apps/funding-api/migrations/049_publication_draft_passages.sql` | SQL `idx_sponsor_publication_drafts_unique_channel@6` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Fa50648330b` | `apps/funding-api/migrations/053_publication_provider_media_evidence.sql` | SQL | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Ff26dad7a78` | `apps/funding-api/migrations/056_admin_preparation_approvals.sql` | SQL `admin_preparation_approvals@2` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `F91d341c91b` | `apps/funding-api/migrations/057_dossier_preparation_approvals.sql` | SQL `admin_preparation_approvals_current_identity@12` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `F92b55ff89c` | `apps/funding-api/migrations/058_preparation_assistance.sql` | SQL `preparation_assistance_sources@2` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `F201d0a908e` | `apps/funding-api/migrations/059_preparation_structured_analysis.sql` | SQL `preparation_assistance_runs_active_inputs@9` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Fec5a7b7a2d` | `apps/funding-api/migrations/064_service_preparation_decisions.sql` | SQL `admin_service_preparation_decisions@3` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Fcb32b2d9c0` | `apps/funding-api/migrations/065_admin_preflight_work_sessions.sql` | SQL `admin_preflight_work_sessions@2` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Fc6535363ff` | `apps/funding-api/migrations/066_sponsor_media_preparation_assignments.sql` | SQL `sponsor_media_preparation_assignments@3` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Fb315156948` | `apps/funding-api/migrations/068_create_preflight_connector.sql` | SQL `preflight_sources@2` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Fa7e2c9cef0` | `apps/funding-api/migrations/069_publication_workshop.sql` | SQL `preflight_workshop_events@2` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Fb505fa1f90` | `apps/funding-api/migrations/072_sponsorship_dual_publications.sql` | SQL | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Faa465423f2` | `apps/funding-api/migrations/073_admin_private_preparation_policy.sql` | SQL | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `F0d41d51c16` | `apps/funding-api/migrations/074_preflight_connector_control.sql` | SQL `preflight_connector_settings@4` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `F4a7913af81` | `apps/funding-api/migrations/075_publication_connection_diagnostics.sql` | SQL | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Fe43e86c5c5` | `apps/funding-api/migrations/076_publication_worker_activity.sql` | SQL `publication_worker_activity@2` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `F8f2b6ea055` | `apps/funding-api/migrations/077_publication_daily_series.sql` | SQL `publication_series@1` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Fe9446ed0de` | `apps/funding-api/migrations/078_calendar_ai_relay.sql` | SQL `calendar_ai_jobs@1` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Ff90e1d0c6b` | `apps/funding-api/migrations/079_calendar_ai_reservations.sql` | SQL `calendar_ai_reservations@6` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Fca864315c8` | `apps/funding-api/migrations/080_calendar_ai_provider_provenance.sql` | SQL | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `F9ddf151e4c` | `apps/funding-api/migrations/081_calendar_ai_replans.sql` | SQL `calendar_ai_remote_mission_unique@6` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Fe8c1f1136c` | `apps/funding-api/migrations/082_calendar_ai_replan_recovery.sql` | SQL | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Fab21d5408f` | `apps/funding-api/migrations/083_publication_continuum.sql` | SQL `calendar_flow_batch@8` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `F60e2f14a3d` | `apps/funding-api/migrations/084_calendar_reservation_replacements.sql` | SQL | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Fa6101cef96` | `apps/funding-api/migrations/085_sandbox_publication_media.sql` | SQL | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Fec9b71d2cd` | `apps/funding-api/migrations/086_calendar_sandbox_dispatch.sql` | SQL | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `Fa772b98385` | `A/admin-automatic-run-error.ts` | module `AdminAutomaticRunError@1-8` | KEEP · 4 | P0 · faible | 16 / 0 / 2 | — |
| `F705f042281` | `A/admin-automatic-runs.http.ts` | HTTP `createAdminAutomaticRunsHttpHandler@54-230` | KEEP · 4 | P0 · forte | 6 / 6 / 5 | — |
| `Fc62cc12b9b` | `A/admin-automatic-runs.service.ts` | service `AdminAutomaticRunsService@153-1026` | KEEP · 4 | P0 · faible | 13 / 11 / 9 | — |
| `F03a60342e2` | `A/admin-dossier-preparation.http.ts` | HTTP `createAdminDossierPreparationHttpHandler@51-180` | KEEP · 4 | P0 · forte | 2 / 6 / 1 | — |
| `Fe17cc6959b` | `A/admin-engine-room.http.ts` | HTTP `createAdminEngineRoomHttpHandler@21-121` | KEEP · 4 | P0 · forte | 3 / 4 / 2 | J08 J11 |
| `Ff3ccaffdf8` | `A/admin-engine-room.service.ts` | service `readEngineRoom@40-200` | KEEP · 4 | P0 · faible | 7 / 6 / 6 | — |
| `Fefcd4988f4` | `A/admin-flow-measurement.repository.ts` | repository `loadFlowMeasurementOnClient@28-97` | KEEP · 4 | P0 · faible | 6 / 7 / 3 | — |
| `Fb4380ea8e0` | `A/admin-flow-measurement.ts` | module `projectFlowMeasurement@57-170` | KEEP · 4 | P0 · faible | 2 / 1 / 1 | — |
| `Fbce81d6c76` | `A/admin-preflight-work-session-approvals.ts` | module `syncApprovalSession@27-81` | KEEP · 4 | P0 · faible | 1 / 2 / 0 | — |
| `F99ac38648f` | `A/admin-preflight-work-sessions.commands.ts` | module `parseServicePreparationSaveDraft@183-238` | KEEP · 4 | P0 · faible | 5 / 3 / 1 | — |
| `Fbc1c05442e` | `A/admin-preflight-work-sessions.http.ts` | HTTP `createAdminPreflightWorkSessionsHttpHandler@31-121` | KEEP · 4 | P0 · forte | 3 / 6 / 2 | — |
| `F66c98bd616` | `A/admin-preflight-work-sessions.service.ts` | service `AdminPreflightWorkSessionsService@109-945` | KEEP · 4 | P0 · faible | 5 / 15 / 3 | — |
| `Fa7ee6c8cf1` | `A/admin-preparation-assistance.http.ts` | HTTP `createAdminPreparationAssistanceHttpHandler@29-139` | KEEP · 4 | P0 · forte | 2 / 5 / 1 | — |
| `F3e303274fd` | `A/admin-preparation-errors.ts` | module `preparationHttpFailure@19-64` | KEEP · 4 | P0 · faible | 3 / 1 / 1 | — |
| `Fa78436bd3e` | `A/admin-preparation-plan.ts` | module `projectPreparationPlan@60-117` | KEEP · 4 | P0 · faible | 2 / 6 / 1 | — |
| `F410ce3723e` | `A/admin-preparation.projection.ts` | module `projectPreparation@100-427` | KEEP · 4 | P0 · faible | 9 / 3 / 4 | — |
| `F6f6a9cae22` | `A/admin-preparation.service.ts` | service `AdminPreparationService@81-811` | KEEP · 4 | P0 · faible | 13 / 14 / 9 | — |
| `Fa2bc6caed8` | `A/admin-private-preparation-policy.ts` | module `parsePrivatePreparationPolicy@7-53` | KEEP · 4 | P0 · faible | 2 / 2 / 1 | — |
| `F88f6e31dce` | `A/admin-publication-automation.http.ts` | HTTP `createAdminPublicationAutomationHttpHandler@43-244` | KEEP · 4 | P0 · forte | 4 / 8 / 2 | J10 J11 J15 |
| `F13c6fa1076` | `A/admin-publication-batches.http.ts` | HTTP `createAdminPublicationBatchesHttpHandler@80-556` | KEEP · 4 | P0 · forte | 3 / 6 / 1 | — |
| `Fbc4972abc0` | `A/admin-publication-drafts.http.ts` | HTTP `createAdminPublicationDraftsHttpHandler@54-355` | KEEP · 4 | P0 · forte | 2 / 5 / 1 | — |
| `Fd898cc45eb` | `A/admin-publication-http.shared.ts` | module `AdminPublicationHttpDependencies@11-32` | KEEP · 4 | P0 · faible | 5 / 2 / 0 | — |
| `F416d24cf8b` | `A/admin-publication-slots.http.ts` | HTTP `createAdminPublicationSlotsHttpHandler@81-610` | KEEP · 4 | P0 · forte | 3 / 7 / 2 | — |
| `F577923d7a3` | `A/admin-service-preparation-scope.ts` | module `servicePreparationScope@176-426` | KEEP · 4 | P0 · faible | 4 / 5 / 1 | — |
| `F0af1458dae` | `A/admin-service-preparation.ts` | module `projectServicePreparation@186-300` | KEEP · 4 | P0 · faible | 3 / 8 / 1 | — |
| `Fd22df354a0` | `A/editorial-programme.service.ts` | service `EditorialProgrammeService@29-322` | KEEP · 4 | P0 · faible | 3 / 5 / 1 | — |
| `Fd1e1fac63e` | `A/fund-publication-batch-scheduling.persistence.ts` | module `schedulePublicationBatch@16-137` | KEEP · 4 | P0 · faible | 1 / 3 / 0 | — |
| `F8df1cd0df4` | `A/fund-publication-batches.repository.ts` | repository `publishAdminPublicationBatch@331-445` | KEEP · 4 | P0 · faible | 5 / 11 / 3 | — |
| `Ffe7ce4913b` | `A/fund-publication-calendar-deliveries.persistence.ts` | module `rescheduleSlotDeliveries@65-97` | KEEP · 4 | P0 · faible | 1 / 3 / 0 | — |
| `F8be4466cee` | `A/fund-publication-calendar.repository.ts` | repository `updateAdminPublicationSlot@277-434` | KEEP · 4 | P0 · faible | 6 / 7 / 4 | — |
| `Fd4635ac25b` | `A/fund-publication-capacity.persistence.ts` | module `lockPublicationBatchCapacity@20-47` | KEEP · 4 | P0 · faible | 5 / 0 / 0 | — |
| `Fa7289729f7` | `A/fund-publication-content.ts` | module `buildSocialPublicationText@58-100` | KEEP · 4 | P0 · faible | 6 / 1 / 1 | — |
| `F56750c8b46` | `A/fund-publication-draft-obligations.persistence.ts` | module `nextPublicationDraftObligation@31-50` | KEEP · 4 | P0 · faible | 5 / 0 / 0 | — |
| `F88f20ff4ab` | `A/fund-publication-draft-retirement.persistence.ts` | module `retireObsoletePublicationDrafts@142-184` | KEEP · 4 | P0 · faible | 6 / 2 / 0 | — |
| `F11adcbd175` | `A/fund-publication-drafts.repository.ts` | repository `createAdminPublicationDraftOnConnection@227-388` | KEEP · 4 | P0 · faible | 16 / 12 / 10 | — |
| `Fd46fee04e3` | `A/fund-publication-rendering.persistence.ts` | module `publicationMembershipFits@38-149` | KEEP · 4 | P0 · faible | 5 / 4 / 1 | — |
| `F8a3d348e38` | `A/fund-publication.mapping.ts` | module `mapPublicationDraftRow@114-141` | KEEP · 4 | P0 · faible | 6 / 1 / 2 | — |
| `Fbd9ef071e5` | `A/http-composition/admin-engine-room-composition.ts` | module `createAdminEngineRoomRequest@33-136` | KEEP · 4 | P0 · faible | 1 / 9 / 0 | — |
| `F730f12104d` | `A/http-composition/admin-publication-composition.ts` | module `createAdminPublicationComposition@55-179` | KEEP · 4 | P0 · faible | 1 / 10 / 0 | — |
| `F91b55a07eb` | `A/http-composition/admin-sponsorship-preparation-composition.ts` | module `createAdminSponsorshipPreparationComposition@73-348` | KEEP · 4 | P0 · faible | 2 / 31 / 1 | — |
| `F695840458e` | `A/preflight-health.ts` | module `checkPreflightWorkerHealth@7-29` | KEEP · 4 | P0 · faible | 0 / 1 / 0 | — |
| `F097e651cce` | `A/preflight-worker.ts` | worker `runWorker@76-148` | KEEP · 4 | P0 · faible | 3 / 8 / 3 | J07 |
| `F4f4dca2eb8` | `A/preflight/activation-settings.ts` | module `readConnectorSetting@5-24` | KEEP · 4 | P0 · faible | 7 / 1 / 1 | — |
| `Fe97617f4ba` | `A/preflight/activation.ts` | module `createConnectorControl@28-207` | KEEP · 4 | P0 · faible | 3 / 5 / 1 | — |
| `Fe11ca0153c` | `A/preflight/calendar-ai-queue.ts` | module `enqueueCalendarAi@14-62` | KEEP · 4 | P0 · faible | 3 / 3 / 0 | J08 |
| `Fe34fc37455` | `A/preflight/calendar-ai.ts` | module | KEEP · 4 | P0 · faible | 9 / 7 / 3 | — |
| `Fa4f5192806` | `A/preflight/calendar-basis.ts` | module `calendarObligationMatches@74-104` | KEEP · 4 | P0 · faible | 10 / 2 / 1 | — |
| `F91a8309bb3` | `A/preflight/calendar-confirmation.ts` | module `confirmCalendarReservation@52-460` | KEEP · 4 | P0 · faible | 4 / 13 / 2 | J08 |
| `F8f9a527f1b` | `A/preflight/calendar-continuous.ts` | module `continuousCalendar@20-68` | KEEP · 4 | P0 · faible | 4 / 5 / 1 | — |
| `F69c9c6f0dc` | `A/preflight/calendar-job.ts` | module `CalendarJob@14-41` | KEEP · 4 | P0 · faible | 11 / 4 / 0 | — |
| `Fa9500e3a40` | `A/preflight/calendar-observation.ts` | module `readCalendarAi@112-305` | KEEP · 4 | P0 · faible | 1 / 5 / 0 | — |
| `F482b3c5ce3` | `A/preflight/calendar-options.ts` | module `prepareCalendarRequest@68-346` | KEEP · 4 | P0 · faible | 9 / 9 / 5 | J08 |
| `F0a15a1148c` | `A/preflight/calendar-plan.ts` | module `validateSelectedSlots@119-210` | KEEP · 4 | P0 · faible | 6 / 8 / 2 | J08 |
| `Fa3e299fb3d` | `A/preflight/calendar-relay.ts` | worker `createCalendarAiRelay@59-228` | KEEP · 4 | P0 · faible | 2 / 9 / 1 | J08 |
| `F5efd170b55` | `A/preflight/calendar-replan.ts` | module `requestCalendarAiReplan@34-233` | KEEP · 4 | P0 · faible | 2 / 9 / 0 | — |
| `F165a84c226` | `A/preflight/calendar-reservation-policy.ts` | module `sharedCalendarSlotSql@12-31` | KEEP · 4 | P0 · faible | 4 / 0 / 0 | — |
| `F6d80361835` | `A/preflight/calendar-reuse.ts` | module `reuseCalendarPlan@23-135` | KEEP · 4 | P0 · faible | 1 / 5 / 0 | — |
| `F0dd6a56a2b` | `A/preflight/calendar-source.ts` | module `currentCalendarSource@25-103` | KEEP · 4 | P0 · faible | 8 / 8 / 0 | — |
| `F73d82b88fd` | `A/preflight/client.ts` | module `PreflightClient@43-420` | KEEP · 4 | P0 · faible | 18 / 3 / 8 | — |
| `F48f9ec86e2` | `A/preflight/config.ts` | module `loadPreflightConfig@120-190` | KEEP · 4 | P0 · faible | 19 / 0 / 3 | — |
| `F46568487db` | `A/preflight/contracts.ts` | contrat `parseRemoteMissionDetail@256-296` | KEEP · 4 | P0 · faible | 21 / 0 / 2 | — |
| `F806c46d4b9` | `A/preflight/desk-routes.ts` | module `createPreflightDeskHttpHandler@21-67` | KEEP · 4 | P0 · forte | 2 / 2 / 1 | J07 |
| `Ff2216091b8` | `A/preflight/desk.ts` | module `projectPreflightDesk@96-202` | KEEP · 4 | P0 · faible | 5 / 3 / 2 | — |
| `F01d4648044` | `A/preflight/inbox-config.ts` | module `consoleUrl@13-29` | KEEP · 4 | P0 · faible | 7 / 1 / 2 | — |
| `F3210b5b21d` | `A/preflight/inbox-routes.ts` | module `createPreflightInboxHttpHandler@30-134` | KEEP · 4 | P0 · forte | 2 / 6 / 1 | — |
| `Fb729150774` | `A/preflight/inbox.ts` | module `projectInboxProposal@25-73` | KEEP · 4 | P0 · faible | 3 / 4 / 1 | — |
| `Fc58402d6fd` | `A/preflight/rehearsal-config.ts` | module `loadPreflightRehearsalConfig@20-79` | KEEP · 4 | P0 · faible | 7 / 2 / 2 | — |
| `Ffc50627d2a` | `A/preflight/rehearsal-contracts.ts` | contrat `parseRehearsalMissionDetail@43-111` | KEEP · 4 | P0 · faible | 3 / 2 / 1 | — |
| `Fb224ff5503` | `A/preflight/rehearsal-routes.ts` | module `createPreflightRehearsalHttpHandler@39-254` | KEEP · 4 | P0 · forte | 2 / 7 / 1 | — |
| `F2bc3084726` | `A/preflight/rehearsal-store.ts` | module `PreflightRehearsalStore@51-266` | KEEP · 4 | P0 · faible | 4 / 2 / 2 | — |
| `Fb8a11a2eeb` | `A/preflight/rehearsal.ts` | module `PreflightRehearsalService@467-699` | KEEP · 4 | P0 · faible | 3 / 7 / 1 | — |
| `F5fa98979b5` | `A/preflight/repository.ts` | module `enqueueActivatedPreflightMission@178-336` | KEEP · 4 | P0 · faible | 12 / 7 / 4 | — |
| `Fc5758cbb09` | `A/preflight/result-import.ts` | module `parseValidatedPreparation@58-214` | KEEP · 4 | P0 · faible | 5 / 1 / 2 | — |
| `F46e66bed85` | `A/preflight/routes.ts` | module `createPreflightHttpHandler@19-92` | KEEP · 4 | P0 · forte | 2 / 2 / 1 | J07 |
| `F2ba51ca8ca` | `A/preflight/sandbox-collective-recovery.ts` | module `recoverCollectives@36-146` | KEEP · 4 | P0 · faible | 2 / 8 / 1 | — |
| `F4f5dd6ae78` | `A/preflight/sandbox-service-proposal.ts` | module `sandboxServiceProposals@15-92` | KEEP · 4 | P0 · faible | 2 / 6 / 0 | — |
| `F255d6601f5` | `A/preflight/source.ts` | module `producerSettingsFromEnv@12-44` | KEEP · 4 | P0 · faible | 8 / 0 / 2 | — |
| `Fb04029cc10` | `A/preflight/worker.ts` | worker `createPreflightConnectorWorker@76-340` | KEEP · 4 | P0 · faible | 8 / 6 / 5 | — |
| `Fdadb120ffa` | `A/preflight/workshop-adoption.ts` | module `adoptWorkshopContent@25-225` | KEEP · 4 | P0 · faible | 1 / 5 / 0 | — |
| `F6221014566` | `A/preflight/workshop-proposal.ts` | module `projectWorkshopProposals@36-241` | KEEP · 4 | P0 · faible | 2 / 4 / 1 | — |
| `Ff5885206f2` | `A/preflight/workshop-queue.ts` | module `enqueueWorkshopMission@17-167` | KEEP · 4 | P0 · faible | 2 / 3 / 0 | — |
| `Fdf1952bd37` | `A/preflight/workshop-routes.ts` | module `createPublicationWorkshopHttpHandler@109-243` | KEEP · 4 | P0 · forte | 2 / 5 / 1 | J07 J08 |
| `F8c44387364` | `A/preflight/workshop-source.ts` | module `loadWorkshopSource@64-218` | KEEP · 4 | P0 · faible | 16 / 2 / 1 | — |
| `Febd3b7e966` | `A/preflight/workshop.ts` | module `PublicationWorkshopService@58-702` | KEEP · 4 | P0 · faible | 13 / 17 / 5 | J07 |
| `Fcb9850b041` | `A/preparation-assistance/commands.ts` | module `parseAssistanceCommand@13-45` | KEEP · 4 | P0 · faible | 1 / 2 / 0 | — |
| `F606c4c5ad5` | `A/preparation-assistance/errors.ts` | module `PreparationAssistanceError@1-9` | KEEP · 4 | P0 · faible | 8 / 0 / 1 | — |
| `Fd9f3d0fbb0` | `A/preparation-assistance/persistence.ts` | module `projectAssistanceState@208-267` | KEEP · 4 | P0 · faible | 4 / 5 / 0 | — |
| `F8e7c77993e` | `A/preparation-assistance/projection.ts` | module `assistanceCapabilities@24-40` | KEEP · 4 | P0 · faible | 2 / 1 / 0 | — |
| `F2a96a305f7` | `A/preparation-assistance/queue.ts` | module `enqueueAssistanceRun@12-79` | KEEP · 4 | P0 · faible | 1 / 3 / 0 | — |
| `Fbf0218416b` | `A/preparation-assistance/service.ts` | module `PreparationAssistanceService@40-465` | KEEP · 4 | P0 · faible | 5 / 11 / 1 | — |
| `Fd15018aca1` | `A/preparation-assistance/summary.ts` | module `projectAssistanceSummary@31-103` | KEEP · 4 | P0 · faible | 1 / 4 / 0 | — |
| `F4a7497fe17` | `A/preparation-assistance/worker.ts` | worker `tickPreparationAssistance@30-180` | KEEP · 4 | P0 · faible | 2 / 4 / 1 | — |
| `Feb0f570026` | `A/publication-automation/account-reservations.ts` | module `reserveAccountSchedule@46-157` | KEEP · 4 | P0 · faible | 15 / 4 / 4 | — |
| `Ff28d176033` | `A/publication-automation/claims.ts` | module `claimNextDelivery@105-156` | KEEP · 4 | P0 · faible | 9 / 9 / 6 | — |
| `F29b8e4d590` | `A/publication-automation/collective-plans.ts` | module `collectivePlans@21-70` | KEEP · 4 | P0 · faible | 1 / 2 / 0 | — |
| `F9cf9b55b83` | `A/publication-automation/commands.ts` | module `executeCommand@68-618` | KEEP · 4 | P0 · faible | 3 / 21 / 2 | J10 |
| `F2e8e2e95f4` | `A/publication-automation/connection-diagnostic.ts` | module `connectionFailureCode@9-27` | KEEP · 4 | P0 · faible | 2 / 4 / 1 | — |
| `Fa250c3c3b3` | `A/publication-automation/content.ts` | module `composeSponsorshipContent@38-63` | KEEP · 4 | P0 · faible | 7 / 5 / 1 | — |
| `F84b70936d2` | `A/publication-automation/context.ts` | module `publicDelivery@107-154` | KEEP · 4 | P0 · faible | 15 / 7 / 0 | — |
| `F8f6b265251` | `A/publication-automation/continuum.ts` | module `publicPublicationSchedule@28-70` | KEEP · 4 | P0 · faible | 6 / 4 / 2 | — |
| `Ffa4abd017d` | `A/publication-automation/delivery-execution.ts` | module `executeDelivery@24-89` | KEEP · 4 | P0 · faible | 2 / 7 / 1 | J11 |
| `F98ccc51836` | `A/publication-automation/delivery-outcomes.ts` | module `handleDeliveryFailure@153-236` | KEEP · 4 | P0 · faible | 6 / 14 / 4 | J11 |
| `F36c7b59f51` | `A/publication-automation/delivery-worker.ts` | worker `PublicationDeliveryWorker@10-60` | KEEP · 4 | P0 · faible | 2 / 6 / 1 | — |
| `F85b41f6170` | `A/publication-automation/editorial-profiles.ts` | module `editorialMessage@25-56` | KEEP · 4 | P0 · faible | 3 / 1 / 0 | — |
| `Fca38414741` | `A/publication-automation/eligibility.ts` | module `guardEligibility@11-62` | KEEP · 4 | P0 · faible | 1 / 4 / 0 | — |
| `F647360e2a1` | `A/publication-automation/media.ts` | module `resolvePreparedMedia@102-162` | KEEP · 4 | P0 · faible | 10 / 10 / 3 | — |
| `Fe164cab839` | `A/publication-automation/planning-lock.ts` | module `lockPublicationPlanningFeed@6-13` | KEEP · 4 | P0 · faible | 3 / 1 / 0 | — |
| `Fa55783bdec` | `A/publication-automation/planning.ts` | module | KEEP · 4 | P0 · faible | 3 / 3 / 2 | — |
| `F18d5acfe95` | `A/publication-automation/policy.ts` | module `feedConfig@95-151` | KEEP · 4 | P0 · faible | 58 / 3 / 17 | — |
| `Fe6d6e870f3` | `A/publication-automation/preflight.ts` | module `ready@48-119` | KEEP · 4 | P0 · faible | 3 / 13 / 1 | J10 |
| `F6f7ac0aa6b` | `A/publication-automation/preparation-calendar.ts` | module `preparationCalendar@75-266` | KEEP · 4 | P0 · faible | 3 / 4 / 0 | — |
| `Fc41672ede7` | `A/publication-automation/preparation-candidate-opportunities.ts` | module `preparationCandidateOpportunities@31-88` | KEEP · 4 | P0 · faible | 2 / 7 / 1 | — |
| `F0afca5f507` | `A/publication-automation/preparation-materialization.ts` | module `preparationMaterializationSql@13-47` | KEEP · 4 | P0 · faible | 2 / 1 / 0 | — |
| `F0f6ddfbaee` | `A/publication-automation/preparation-opportunity.ts` | module `createPreparationOpportunityPlanner@34-204` | KEEP · 4 | P0 · faible | 6 / 6 / 3 | — |
| `Fc854cf05e8` | `A/publication-automation/preparation-queue.ts` | module `preparationQueue@202-391` | KEEP · 4 | P0 · faible | 3 / 9 / 2 | — |
| `Ffd2abfa263` | `A/publication-automation/preparation-sources.ts` | module `preparationCandidates@145-201` | KEEP · 4 | P0 · faible | 8 / 10 / 1 | — |
| `F669088c339` | `A/publication-automation/preparation.ts` | module `prepare@83-562` | KEEP · 4 | P0 · faible | 2 / 19 / 1 | — |
| `Fdced328620` | `A/publication-automation/provider.ts` | module `sendDelivery@152-358` | KEEP · 4 | P0 · faible | 12 / 5 / 5 | — |
| `F3b2f8dff3c` | `A/publication-automation/reconciliation.ts` | module `checkDeliveryVisibility@170-298` | KEEP · 4 | P0 · faible | 1 / 8 / 0 | J15 |
| `F822c269fb5` | `A/publication-automation/reliability-facts.ts` | module `reliabilityFactsSql@6-85` | KEEP · 4 | P0 · faible | 3 / 1 / 0 | — |
| `Fd908541251` | `A/publication-automation/reliability-incidents.ts` | module `publicationReliabilityIncidentPage@109-174` | KEEP · 4 | P0 · faible | 4 / 3 / 0 | — |
| `F426cf0f4a2` | `A/publication-automation/reliability.ts` | module `publicationReliability@39-123` | KEEP · 4 | P0 · faible | 2 / 4 / 0 | — |
| `F2829c34e28` | `A/publication-automation/repair.ts` | module `repair@137-248` | KEEP · 4 | P0 · faible | 1 / 10 / 0 | — |
| `F03c9ff6883` | `A/publication-automation/sandbox-calendar-dispatch.ts` | module `applyDraft@143-220` | KEEP · 4 | P0 · faible | 3 / 12 / 0 | — |
| `Fad20a7c66c` | `A/publication-automation/sandbox-collective.ts` | module `soloAuthorized@14-34` | KEEP · 4 | P0 · faible | 6 / 1 / 1 | — |
| `Fa9c8009dfc` | `A/publication-automation/sandbox-publication.ts` | module `publicationCopy@47-84` | KEEP · 4 | P0 · faible | 20 / 5 / 4 | — |
| `F549d174d14` | `A/publication-automation/service.ts` | module `PublicationAutomationService@55-375` | KEEP · 4 | P0 · faible | 37 / 25 / 29 | J11 |
| `F33468de979` | `A/publication-automation/sources.ts` | module `sources@165-266` | KEEP · 4 | P0 · faible | 28 / 8 / 5 | — |
| `F626a64ec63` | `A/publication-automation/visuals.ts` | module `resolvePublicationVisual@173-355` | KEEP · 4 | P0 · faible | 10 / 10 / 2 | — |
| `Fdbf82da969` | `A/publication-automation/worker-activity.ts` | worker `recordPublicationWorkerActivity@27-50` | KEEP · 4 | P0 · faible | 1 / 2 / 0 | — |
| `Fd03cb0a4cf` | `A/publication-composite.service.ts` | service `preparePublicationComposite@24-123` | KEEP · 4 | P0 · faible | 2 / 1 / 1 | — |
| `F6c4c484364` | `A/publication-image.service.ts` | service `preparePortraitImage@61-165` | KEEP · 4 | P0 · faible | 9 / 3 / 4 | — |
| `Fa4518a9b34` | `A/publication-reliability.repository.ts` | repository | KEEP · 4 | P0 · faible | 10 / 2 / 7 | — |
| `Fee985e21d1` | `A/publication-series.repository.ts` | repository `reservePublicationSeries@20-113` | KEEP · 4 | P0 · faible | 4 / 2 / 2 | — |
| `F6a1ab68dc6` | `A/sandbox-dispatch-clock.ts` | module `sandboxDispatchClock@10-73` | KEEP · 4 | P0 · faible | 2 / 1 / 1 | — |
| `F77ee358d7d` | `A/sandbox-flow-capability.ts` | module `approvedTextVersionsSql@59-88` | KEEP · 4 | P0 · faible | 11 / 1 / 1 | — |
| `F0349004df8` | `A/sandbox-flow-config.ts` | module `sandboxFlowEnabled@2-45` | KEEP · 4 | P0 · faible | 4 / 0 / 1 | — |
| `F8ab10e6d2a` | `A/social-publication-jobs.repository.ts` | repository `markSocialPublicationJobPublished@283-410` | KEEP · 4 | P0 · faible | 2 / 5 / 1 | — |
| `F270a710ba4` | `A/social-publication.service.ts` | service `publishLinkedInPost@278-322` | KEEP · 4 | P0 · faible | 10 / 1 / 2 | — |
| `F2b1dadafd7` | `A/sponsorship-publication-coverage.ts` | module `resolveSponsorshipPublicationCoverage@48-129` | KEEP · 4 | P0 · faible | 7 / 3 / 2 | — |
| `F96eb49e740` | `W/components/admin-automatic/admin-automatic-portfolio-run.ts` | module `AdminAutomaticPortfolioRun@76-467` | KEEP · 4 | P0 · faible | 2 / 1 / 1 | — |
| `Ffed06d21be` | `W/components/admin-automatic/admin-automatic-portfolio.client.ts` | client `AdminAutomaticPortfolioClient@14-97` | KEEP · 4 | P0 · faible | 3 / 2 / 0 | — |
| `F1b1adc6ae8` | `W/components/admin-automatic/admin-automatic-portfolio.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F08c115a3d8` | `W/components/admin-automatic/admin-automatic-portfolio.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fdb1c726a7d` | `W/components/admin-automatic/admin-automatic-portfolio.component.ts` | Component `AdminAutomaticPortfolioComponent@41-264` | KEEP · 4 | P0 · faible | 1 / 15 / 0 | — |
| `F207171fb36` | `W/components/admin-automatic/admin-automatic-portfolio.service.ts` | Injectable `AdminAutomaticPortfolioService@32-251` | KEEP · 4 | P0 · faible | 3 / 7 / 0 | — |
| `F47fb393e9c` | `W/components/admin-automatic/admin-automatic-preparation.directive.ts` | Directive `AdminAutomaticPreparationDirective@17-47` | KEEP · 4 | P0 · faible | 25 / 1 / 0 | — |
| `Faf4c94944f` | `W/components/admin-automatic/admin-automatic-preparation.service.ts` | Injectable `AdminAutomaticPreparationService@22-114` | KEEP · 4 | P0 · faible | 3 / 2 / 1 | — |
| `F3ddfa064a9` | `W/components/admin-automatic/admin-automatic-run.ts` | module `AdminAutomaticRun@149-337` | KEEP · 4 | P0 · faible | 9 / 2 / 1 | — |
| `Fd332dc8f20` | `W/components/admin-automatic/admin-automatic.component.css` | CSS | KEEP · 4 | P0 · moyenne | 2 / 0 / 0 | — |
| `F1e89a493ee` | `W/components/admin-automatic/admin-automatic.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F9b76b8fa95` | `W/components/admin-automatic/admin-automatic.component.ts` | Component `AdminAutomaticComponent@28-217` | KEEP · 4 | P0 · faible | 2 / 12 / 0 | — |
| `F5ca7d72172` | `W/components/admin-automatic/admin-automatic.service.ts` | Injectable `AdminAutomaticService@42-468` | KEEP · 4 | P0 · faible | 2 / 5 / 0 | — |
| `Fd849d5e814` | `W/components/admin-automatic/admin-preparation-carousel.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fda88057e6b` | `W/components/admin-automatic/admin-preparation-carousel.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F0505750b14` | `W/components/admin-automatic/admin-preparation-carousel.component.ts` | Component `AdminPreparationCarouselComponent@44-372` | KEEP · 4 | P0 · faible | 1 / 16 / 0 | — |
| `Fef3ce7d63f` | `W/components/admin-automatic/admin-preparation-plan.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff2b6c9772d` | `W/components/admin-automatic/admin-preparation-plan.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F64a0dbdacb` | `W/components/admin-automatic/admin-preparation-plan.component.ts` | Component `AdminPreparationPlanComponent@23-117` | KEEP · 4 | P0 · faible | 1 / 11 / 0 | — |
| `Fe016704670` | `W/components/admin-flow-measurement/admin-flow-measurement.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F209c081e55` | `W/components/admin-flow-measurement/admin-flow-measurement.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F3fd2a0968b` | `W/components/admin-flow-measurement/admin-flow-measurement.component.ts` | Component `AdminFlowMeasurementComponent@28-127` | KEEP · 4 | P0 · faible | 1 / 8 / 0 | — |
| `F602345ef00` | `W/components/admin-flow-measurement/flow-presentation.ts` | module `readableDuration@2-22` | KEEP · 4 | P0 · faible | 2 / 0 / 1 | — |
| `F9e1689ae52` | `W/components/admin-flow-measurement/human-work-sample.ts` | module `HumanWorkSample@10-53` | KEEP · 4 | P0 · faible | 2 / 0 / 1 | — |
| `F6f5cc5da2b` | `W/components/admin-preflight-desk/admin-preflight-desk.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fa1c570497e` | `W/components/admin-preflight-desk/admin-preflight-desk.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fa7699a8933` | `W/components/admin-preflight-desk/admin-preflight-desk.component.ts` | Component `AdminPreflightDeskComponent@62-431` | KEEP · 4 | P0 · faible | 1 / 14 / 0 | — |
| `Fe137666952` | `W/components/admin-preflight-examination/admin-preflight-examination-navigation.ts` | module `projectPreflightExaminationNavigation@20-64` | KEEP · 4 | P0 · faible | 1 / 1 / 0 | — |
| `F3882d54871` | `W/components/admin-preflight-examination/admin-preflight-examination.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F60b8d49c4b` | `W/components/admin-preflight-examination/admin-preflight-examination.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F27561a9d1d` | `W/components/admin-preflight-examination/admin-preflight-examination.component.ts` | Component `AdminPreflightExaminationComponent@95-1828` | KEEP · 4 | P0 · faible | 2 / 27 / 0 | — |
| `F242fd23fc9` | `W/components/admin-preflight-examination/admin-preflight-examination.presentation.ts` | module `preflightInterventions@277-347` | KEEP · 4 | P0 · faible | 3 / 2 / 0 | — |
| `Fe0acaf6aa6` | `W/components/admin-preflight-examination/admin-preflight-work-session.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F7101470927` | `W/components/admin-preflight-examination/preflight-service-media.ts` | module `projectServiceMedia@15-83` | KEEP · 4 | P0 · faible | 4 / 1 / 1 | — |
| `Fc51e3d0b72` | `W/components/admin-preflight-examination/preflight-service-preview.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Faa54f0f662` | `W/components/admin-preflight-examination/preflight-service-preview.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fec71282d82` | `W/components/admin-preflight-examination/preflight-service-preview.component.ts` | Component `PreflightServicePreviewComponent@39-319` | KEEP · 4 | P0 · faible | 1 / 13 / 0 | — |
| `Fba5f240db8` | `W/components/admin-preflight-rehearsal/admin-preflight-rehearsal.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F6bbd8ef633` | `W/components/admin-preflight-rehearsal/admin-preflight-rehearsal.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F87eb97ee6a` | `W/components/admin-preflight-rehearsal/admin-preflight-rehearsal.component.ts` | Component `AdminPreflightRehearsalComponent@46-464` | KEEP · 4 | P0 · faible | 1 / 9 / 0 | — |
| `Fb0cfbe564a` | `W/components/admin-preparation/admin-benefit-counts.component.ts` | Component `AdminBenefitCountsComponent@6-73` | KEEP · 4 | P0 · faible | 2 / 1 / 0 | — |
| `F8c6410f0ef` | `W/components/admin-preparation/admin-preparation-error.ts` | module `preparationError@10-24` | KEEP · 4 | P0 · faible | 3 / 0 / 0 | — |
| `Fe35e3d66a0` | `W/components/admin-preparation/admin-preparation-receipt.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F21109984f6` | `W/components/admin-preparation/admin-preparation-receipt.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F3938475804` | `W/components/admin-preparation/admin-preparation-receipt.component.ts` | Component `AdminPreparationReceiptComponent@38-352` | KEEP · 4 | P0 · faible | 2 / 12 / 0 | — |
| `F16d7257c44` | `W/components/admin-preparation/admin-preparation-trace.component.ts` | Component `AdminPreparationTraceComponent@16-136` | KEEP · 4 | P0 · faible | 2 / 4 / 0 | — |
| `F2b5bd073eb` | `W/components/admin-preparation/preparation-assistance-proposal-table.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F790c6c5d52` | `W/components/admin-preparation/preparation-assistance-proposal-table.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff147a82fc3` | `W/components/admin-preparation/preparation-assistance-proposal-table.component.ts` | Component `PreparationAssistanceProposalTableComponent@21-165` | KEEP · 4 | P0 · faible | 1 / 7 / 0 | — |
| `F097075aec9` | `W/components/admin-preparation/preparation-assistance-review.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff0a11caddb` | `W/components/admin-preparation/preparation-assistance-review.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F3c1ca57017` | `W/components/admin-preparation/preparation-assistance-review.component.ts` | Component `PreparationAssistanceReviewComponent@41-355` | KEEP · 4 | P0 · faible | 1 / 15 / 0 | — |
| `F489063577f` | `W/components/admin-preparation/preparation-assistance-summary.controller.ts` | module `PreparationAssistanceSummaryController@21-229` | KEEP · 4 | P0 · faible | 3 / 2 / 1 | — |
| `F804f3654d8` | `W/components/admin-preparation/preparation-assistance.controller.ts` | module `PreparationAssistanceController@32-416` | KEEP · 4 | P0 · faible | 4 / 2 / 1 | — |
| `F47c02e2337` | `W/components/admin-preparation/preparation-context-actions.ts` | module `preparationContextActions@16-128` | KEEP · 4 | P0 · faible | 2 / 5 / 1 | — |
| `F98ea09e325` | `W/components/admin-preparation/preparation-focus.ts` | module `capturePreparationFocus@5-68` | KEEP · 4 | P0 · faible | 3 / 0 / 0 | — |
| `F81f087b04d` | `W/components/admin-preparation/preparation-issue-detail.component.ts` | Component `PreparationIssueDetailComponent@16-312` | KEEP · 4 | P0 · faible | 1 / 4 / 0 | — |
| `F4b78f2c1c0` | `W/components/admin-preparation/preparation-issue-list.component.ts` | Component `PreparationIssueListComponent@22-263` | KEEP · 4 | P0 · faible | 1 / 4 / 0 | — |
| `F410a1f3209` | `W/components/admin-preparation/preparation-navigation.ts` | module `preparationReturnOrigin@87-159` | KEEP · 4 | P0 · faible | 4 / 3 / 2 | — |
| `Ff7659ec807` | `W/components/admin-preparation/preparation-pilot.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F313d2a96ff` | `W/components/admin-preparation/preparation-pilot.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F761f61a8cd` | `W/components/admin-preparation/preparation-pilot.component.ts` | Component `PreparationPilotComponent@54-504` | KEEP · 4 | P0 · faible | 1 / 16 / 0 | — |
| `F93d645816d` | `W/components/admin-preparation/preparation-pilot.models.ts` | contrat `PreparationContextActionsInput@30-42` | KEEP · 4 | P0 · faible | 8 / 1 / 0 | — |
| `F984c904fb6` | `W/components/admin-preparation/preparation-pilot.projection.ts` | module `projectPreparationPilot@68-120` | KEEP · 4 | P0 · faible | 5 / 3 / 1 | — |
| `Fa1b56fe965` | `W/components/admin-preparation/preparation-return-target.ts` | module `PreparationReturnTarget@25-76` | KEEP · 4 | P0 · faible | 2 / 3 / 0 | — |
| `F2702ca1112` | `W/components/admin-preparation/preparation-return.service.ts` | Injectable `PreparationReturnService@16-149` | KEEP · 4 | P0 · faible | 4 / 4 / 0 | — |
| `Fff39e6c1c7` | `W/components/admin-publications/admin-publication-automation-command-workflow.ts` | module `AdminPublicationAutomationCommandWorkflow@11-67` | KEEP · 4 | P0 · faible | 6 / 2 / 2 | — |
| `Fd3b0b42929` | `W/components/admin-publications/admin-publication-calendar.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F9f5ad9572e` | `W/components/admin-publications/admin-publication-calendar.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fc1b02f7b62` | `W/components/admin-publications/admin-publication-calendar.component.ts` | Component `AdminPublicationCalendarComponent@29-223` | KEEP · 4 | P0 · faible | 4 / 6 / 0 | — |
| `F1b8cc5fd62` | `W/components/admin-publications/admin-publication-queue.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F2a6512a154` | `W/components/admin-publications/admin-publication-queue.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F5261ecbf0d` | `W/components/admin-publications/admin-publication-queue.component.ts` | Component `AdminPublicationQueueComponent@24-160` | KEEP · 4 | P0 · faible | 1 / 5 / 0 | — |
| `Fa5bfe4f8aa` | `W/components/admin-publications/publication-automation-read-controller.ts` | module `PublicationAutomationReadController@35-172` | KEEP · 4 | P0 · faible | 3 / 2 / 1 | — |
| `F40ccb10d4c` | `W/components/admin-publications/publication-automation.ports.ts` | module `PublicationAutomationCommandPorts@25-49` | KEEP · 4 | P0 · faible | 7 / 1 / 0 | — |
| `Fd0a230ecc9` | `W/components/admin-publications/publication-calendar.ts` | module `sortCalendarEntries@53-65` | KEEP · 4 | P0 · faible | 6 / 1 / 1 | — |
| `Ff622828af5` | `W/components/admin-publications/publication-delivery-controller.ts` | module `PublicationDeliveryController@51-695` | KEEP · 4 | P0 · faible | 6 / 8 / 1 | — |
| `Fba8e41dccd` | `W/components/admin-publications/publication-delivery-drawer.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff4218d533f` | `W/components/admin-publications/publication-delivery-drawer.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F40cfc8d12c` | `W/components/admin-publications/publication-delivery-drawer.component.ts` | Component `PublicationDeliveryDrawerComponent@30-216` | KEEP · 4 | P0 · faible | 3 / 11 / 0 | — |
| `F05078bf9bc` | `W/components/admin-publications/publication-delivery-media-controller.ts` | module `PublicationDeliveryMediaController@39-336` | KEEP · 4 | P0 · faible | 1 / 5 / 0 | — |
| `F1ef047dbb1` | `W/components/admin-publications/publication-delivery-secondary-actions.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F571b79ba9b` | `W/components/admin-publications/publication-delivery-secondary-actions.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F3abe526340` | `W/components/admin-publications/publication-delivery-secondary-actions.component.ts` | Component `PublicationDeliverySecondaryActionsComponent@16-51` | KEEP · 4 | P0 · faible | 1 / 6 / 0 | — |
| `Faf3615f218` | `W/components/admin-sponsors/admin-dossier-preparation-trace.component.ts` | Component `AdminDossierPreparationTraceComponent@18-146` | KEEP · 4 | P0 · faible | 1 / 6 / 0 | — |
| `Fcb27ef7735` | `W/components/admin-sponsors/admin-preflight-preparations.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F877adb689e` | `W/components/admin-sponsors/admin-preflight-preparations.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fe2599aa816` | `W/components/admin-sponsors/admin-preflight-preparations.component.ts` | Component `AdminPreflightPreparationsComponent@20-86` | KEEP · 4 | P0 · faible | 1 / 9 / 0 | — |
| `Fe1e13a30da` | `W/components/admin-sponsors/admin-preflight-preparations.controller.ts` | module `AdminPreflightPreparationsController@12-80` | KEEP · 4 | P0 · faible | 2 / 1 / 1 | — |
| `F71082597c0` | `W/components/admin-sponsors/admin-publication-chain.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F5b7c8c540c` | `W/components/admin-sponsors/admin-publication-chain.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F80982b0ef9` | `W/components/admin-sponsors/admin-publication-chain.component.ts` | Component `AdminPublicationChainComponent@97-833` | KEEP · 4 | P0 · faible | 9 / 13 / 0 | — |
| `Fc0362c851f` | `W/components/admin-sponsors/admin-publication-preparation-status.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F21cfb09a23` | `W/components/admin-sponsors/admin-publication-preparation-status.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F178b3c64ee` | `W/components/admin-sponsors/admin-publication-preparation-status.component.ts` | Component `AdminPublicationPreparationStatusComponent@25-63` | KEEP · 4 | P0 · faible | 1 / 6 / 0 | — |
| `F0781732927` | `W/components/admin-sponsors/admin-publication-workshop.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F6be1a39ad7` | `W/components/admin-sponsors/admin-publication-workshop.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ffc3fbd50f9` | `W/components/admin-sponsors/admin-publication-workshop.component.ts` | Component `AdminPublicationWorkshopComponent@36-555` | KEEP · 4 | P0 · faible | 4 / 12 / 0 | — |
| `F47ff3779c6` | `W/components/admin-sponsors/admin-sponsor-publication-decision.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F16658200cd` | `W/components/admin-sponsors/admin-sponsor-publication-decision.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fcb5cbd5c6a` | `W/components/admin-sponsors/admin-sponsor-publication-decision.component.ts` | Component `AdminSponsorPublicationDecisionComponent@25-124` | KEEP · 4 | P0 · faible | 1 / 10 / 0 | — |
| `F57b9075f31` | `W/components/admin-sponsors/admin-sponsor-publication-panel.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F1ff84b39b5` | `W/components/admin-sponsors/admin-sponsor-publication-panel.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F22fae875d8` | `W/components/admin-sponsors/admin-sponsor-publication-panel.component.ts` | Component `AdminSponsorPublicationPanelComponent@25-78` | KEEP · 4 | P0 · faible | 2 / 9 / 1 | — |
| `Fa2b555dc96` | `W/components/admin-sponsors/admin-sponsors-publication-translations.ts` | module `registerSponsorPublicationTranslations@8-20` | KEEP · 4 | P0 · faible | 1 / 3 / 0 | — |
| `Ffa130495fa` | `W/components/admin-sponsors/admin-sponsorship-preparation.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fb1e2fc9963` | `W/components/admin-sponsors/admin-sponsorship-preparation.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff9f1cddeb5` | `W/components/admin-sponsors/admin-sponsorship-preparation.component.ts` | Component `AdminSponsorshipPreparationComponent@45-350` | KEEP · 4 | P0 · faible | 2 / 18 / 0 | — |
| `Ff739274e40` | `W/components/admin-sponsors/admin-sponsorship-publication.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F720c613115` | `W/components/admin-sponsors/admin-sponsorship-publication.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F07ea4e85d7` | `W/components/admin-sponsors/admin-sponsorship-publication.component.ts` | Component `AdminSponsorshipPublicationComponent@67-869` | KEEP · 4 | P0 · faible | 2 / 23 / 0 | — |
| `Fa4e0febd2a` | `W/components/admin-sponsors/publication-calendar-cards.ts` | module `calendarCards@53-115` | KEEP · 4 | P0 · faible | 4 / 1 / 0 | — |
| `F135152f730` | `W/components/admin-sponsors/publication-monitor-navigation.ts` | module `publicationBlockerNavigation@79-119` | KEEP · 4 | P0 · faible | 7 / 2 / 1 | — |
| `F8651e0e338` | `W/components/engine-configuration-ring/engine-configuration-ring.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F320185b651` | `W/components/engine-configuration-ring/engine-configuration-ring.component.ts` | Component `EngineConfigurationRingComponent@33-91` | KEEP · 4 | P0 · faible | 3 / 3 / 0 | — |
| `Fd8d25d2f8b` | `W/components/engine-supervision/engine-calendar-ai.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F3079c6bc5b` | `W/components/engine-supervision/engine-calendar-ai.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F67daaa3d86` | `W/components/engine-supervision/engine-calendar-ai.component.ts` | Component `EngineCalendarAiComponent@19-99` | KEEP · 4 | P0 · faible | 1 / 9 / 0 | — |
| `Fbd272261b1` | `W/components/engine-supervision/engine-collective-plans.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fa9ee3f0f20` | `W/components/engine-supervision/engine-collective-plans.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F4b497fb83f` | `W/components/engine-supervision/engine-collective-plans.component.ts` | Component `EngineCollectivePlansComponent@30-512` | KEEP · 4 | P0 · faible | 1 / 11 / 0 | — |
| `F6de9587de7` | `W/components/engine-supervision/engine-next-action-console.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff7fe418d8b` | `W/components/engine-supervision/engine-next-action-console.component.ts` | Component `EngineNextActionConsoleComponent@29-309` | KEEP · 4 | P0 · faible | 1 / 6 / 0 | — |
| `Faf7f227c47` | `W/components/engine-supervision/engine-preflight-connector.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fb9af026d63` | `W/components/engine-supervision/engine-preflight-connector.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F0a3c63706f` | `W/components/engine-supervision/engine-preflight-connector.component.ts` | Component `EnginePreflightConnectorComponent@28-561` | KEEP · 4 | P0 · faible | 1 / 9 / 0 | — |
| `F0a879c79b0` | `W/components/engine-supervision/engine-preflight-console.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F62bffd9893` | `W/components/engine-supervision/engine-preflight-diagnostics.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fb9c299c388` | `W/components/engine-supervision/engine-preflight-diagnostics.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fe5926d6844` | `W/components/engine-supervision/engine-preflight-diagnostics.component.ts` | Component `EnginePreflightDiagnosticsComponent@32-291` | KEEP · 4 | P0 · faible | 1 / 9 / 0 | — |
| `F167985aa8d` | `W/components/engine-supervision/engine-preflight-repair.component.ts` | Component `EnginePreflightRepairComponent@18-219` | KEEP · 4 | P0 · faible | 2 / 4 / 0 | — |
| `Fede0663c3f` | `W/components/engine-supervision/engine-publication-workspace.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ffbbfb3c5b0` | `W/components/engine-supervision/engine-publication-workspace.component.ts` | Component `EnginePublicationWorkspaceComponent@37-164` | KEEP · 4 | P0 · faible | 1 / 15 / 0 | — |
| `F40ec6c2ad6` | `W/components/engine-supervision/engine-room-view.ts` | module `heartbeatState@11-18` | KEEP · 4 | P0 · faible | 7 / 1 / 1 | — |
| `F35df3d4cc3` | `W/components/engine-supervision/engine-sandbox-decision.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F1ff04b501a` | `W/components/engine-supervision/engine-sandbox-decision.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F32bbf48d88` | `W/components/engine-supervision/engine-sandbox-decision.component.ts` | Component `EngineSandboxDecisionComponent@46-591` | KEEP · 4 | P0 · faible | 2 / 16 / 0 | — |
| `F87c6efcb69` | `W/components/engine-supervision/engine-sandbox-dossier-banner.component.ts` | Component `EngineSandboxDossierBannerComponent@9-66` | KEEP · 4 | P0 · faible | 2 / 3 / 0 | — |
| `Fdd961e293e` | `W/components/engine-supervision/engine-sandbox-flow.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F2575aefe79` | `W/components/engine-supervision/engine-sandbox-flow.component.ts` | Component `EngineSandboxFlowComponent@24-468` | KEEP · 4 | P0 · faible | 1 / 8 / 0 | — |
| `F0a39593d04` | `W/components/engine-supervision/engine-sandbox-publications.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F49a90d574a` | `W/components/engine-supervision/engine-sandbox-publications.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fcf3412e0c2` | `W/components/engine-supervision/engine-sandbox-publications.component.ts` | Component `EngineSandboxPublicationsComponent@121-1479` | KEEP · 4 | P0 · faible | 3 / 34 / 0 | — |
| `F16a5bd644e` | `W/components/engine-supervision/engine-sandbox-website.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fe6fddb6a0a` | `W/components/engine-supervision/engine-sandbox-website.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff12d5d13aa` | `W/components/engine-supervision/engine-sandbox-website.component.ts` | Component `EngineSandboxWebsiteComponent@23-129` | KEEP · 4 | P0 · faible | 1 / 9 / 0 | — |
| `F6939b13b22` | `W/components/engine-supervision/engine-service-approvals.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F9c88447a42` | `W/components/engine-supervision/engine-service-approvals.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F56396db672` | `W/components/engine-supervision/engine-service-approvals.component.ts` | Component `EngineServiceApprovalsComponent@74-713` | KEEP · 4 | P0 · faible | 2 / 9 / 0 | — |
| `F62233f9e46` | `W/components/engine-supervision/engine-service-gallery.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F23ef9fd873` | `W/components/engine-supervision/engine-service-gallery.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F37954be160` | `W/components/engine-supervision/engine-service-gallery.component.ts` | Component `EngineServiceGalleryComponent@55-281` | KEEP · 4 | P0 · faible | 2 / 13 / 0 | — |
| `F0e6281ca5a` | `W/components/engine-supervision/engine-service-review.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F76883a02b7` | `W/components/engine-supervision/engine-service-review.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F33c13fa970` | `W/components/engine-supervision/engine-service-review.component.ts` | Component `EngineServiceReviewComponent@28-395` | KEEP · 4 | P0 · faible | 1 / 12 / 0 | — |
| `F7e64184965` | `W/components/engine-supervision/engine-simulation-configuration.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F39534c6ab2` | `W/components/engine-supervision/engine-simulation-configuration.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fc4cecf3f45` | `W/components/engine-supervision/engine-simulation-configuration.component.ts` | Component `EngineSimulationConfigurationComponent@27-132` | KEEP · 4 | P0 · faible | 1 / 10 / 0 | — |
| `F0191ac5593` | `W/components/engine-supervision/engine-simulation-configuration.ts` | module `randomSimulationConfiguration@37-63` | KEEP · 4 | P0 · faible | 2 / 2 / 1 | — |
| `F653facab7b` | `W/components/engine-supervision/engine-simulation-lab.component.css` | CSS | KEEP · 4 | P0 · moyenne | 2 / 0 / 0 | — |
| `F30ccb90a7b` | `W/components/engine-supervision/engine-simulation-lab.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fde8107036c` | `W/components/engine-supervision/engine-simulation-lab.component.ts` | Component `EngineSimulationLabComponent@57-636` | KEEP · 4 | P0 · faible | 1 / 22 / 0 | — |
| `F4a9c07b21b` | `W/components/engine-supervision/engine-supervision.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Faa37254013` | `W/components/engine-supervision/engine-supervision.component.ts` | Component `EngineSupervisionComponent@15-184` | KEEP · 4 | P0 · faible | 1 / 5 / 0 | — |
| `F08ba2f5d5c` | `W/components/engine-supervision/engine-supervision.ts` | module `engineSupervision@140-481` | KEEP · 4 | P0 · faible | 8 / 4 / 2 | — |
| `Fcf7c0667b4` | `W/components/engine-supervision/sandbox-publication-motors.ts` | module `publicationsMotorState@82-176` | KEEP · 4 | P0 · faible | 1 / 6 / 0 | — |
| `F191898cee6` | `W/components/engine-supervision/turbine-sound.ts` | module `TurbineSound@2-133` | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `Fed88042e5c` | `W/components/publication-continuum/publication-continuum.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F18ce4c6062` | `W/components/publication-continuum/publication-continuum.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F73a52bfa2d` | `W/components/publication-continuum/publication-continuum.component.ts` | Component `PublicationContinuumComponent@21-139` | KEEP · 4 | P0 · faible | 2 / 6 / 0 | — |
| `Fe1cc3333b5` | `W/models/admin-preflight-workspace.ts` | contrat `preflightWorkspaceViews@4-9` | KEEP · 4 | P0 · faible | 4 / 0 / 0 | — |
| `Fb364b61fed` | `W/models/admin-publication-warning-presentation.ts` | contrat `publicationWarningCodes@18-40` | KEEP · 4 | P0 · faible | 3 / 0 / 1 | — |
| `F6e0f69eb6f` | `W/models/admin-sponsorship-publication-monitor.ts` | contrat `publicationMonitor@136-425` | KEEP · 4 | P0 · faible | 5 / 3 / 1 | — |
| `F398b5e1a97` | `W/models/publication-date-time.ts` | contrat | KEEP · 4 | P0 · faible | 2 / 1 / 0 | — |
| `Ff23795c779` | `W/models/sandbox-workshop.ts` | contrat `sandboxWorkshopStatus@11-36` | KEEP · 4 | P0 · faible | 6 / 1 / 0 | — |
| `F6100b1304f` | `W/pages/admin-editorial-programme-page/admin-editorial-programme-page.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fe64a4f2220` | `W/pages/admin-editorial-programme-page/admin-editorial-programme-page.component.html` | HTML | KEEP · 4 | P0 · moyenne | 2 / 0 / 1 | — |
| `F7075fbf51b` | `W/pages/admin-editorial-programme-page/admin-editorial-programme-page.component.ts` | page `AdminEditorialProgrammePageComponent@27-180` | MERGE · 4 | P0 · forte | 1 / 12 / 0 | — |
| `F5574a0af3e` | `W/pages/admin-engine-room-page/admin-engine-room-page.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F7feb77061c` | `W/pages/admin-engine-room-page/admin-engine-room-page.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F5e61e0935b` | `W/pages/admin-engine-room-page/admin-engine-room-page.component.ts` | page `AdminEngineRoomPageComponent@86-972` | MERGE · 4 | P0 · forte | 1 / 33 / 0 | J07 J08 J11 |
| `F5ffbd2f3b8` | `W/pages/admin-engine-room-page/admin-engine-room-presentation.ts` | module `engineRoomPresentation@173-359` | KEEP · 4 | P0 · faible | 1 / 4 / 0 | — |
| `Fd596a4dc0c` | `W/pages/admin-preflight-page/admin-preflight-page.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F2baf42230c` | `W/pages/admin-preflight-page/admin-preflight-page.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F29b5d3e7d5` | `W/pages/admin-preflight-page/admin-preflight-page.component.ts` | page `AdminPreflightPageComponent@47-521` | MERGE · 4 | P0 · forte | 1 / 20 / 0 | J07 |
| `F8246e80ede` | `W/pages/admin-publication-automation-page/admin-publication-automation-page.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F228e054e3d` | `W/pages/admin-publication-automation-page/admin-publication-automation-page.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fc37ce28da1` | `W/pages/admin-publication-automation-page/admin-publication-automation-page.component.ts` | page `AdminPublicationAutomationPageComponent@41-422` | MERGE · 4 | P0 · forte | 1 / 23 / 0 | J10 |
| `Fb3d707defe` | `W/pages/admin-publication-automation-page/admin-publication-automation-settings.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F46ff46830f` | `W/pages/admin-publication-automation-page/admin-publication-automation-settings.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fe86978eb05` | `W/pages/admin-publication-automation-page/admin-publication-automation-settings.component.ts` | Component `AdminPublicationAutomationSettingsComponent@11-27` | KEEP · 4 | P0 · faible | 1 / 6 / 0 | — |
| `F227fa055e5` | `W/pages/admin-publication-automation-page/publication-automation-settings.controller.ts` | module `PublicationAutomationSettingsController@36-208` | KEEP · 4 | P0 · faible | 3 / 5 / 1 | — |
| `Fd07769a39a` | `W/pages/admin-publication-automation-page/publication-reliability-controller.ts` | module `PublicationReliabilityController@10-101` | KEEP · 4 | P0 · faible | 3 / 1 / 1 | — |
| `Fdf7ce3dab7` | `W/pages/admin-publication-automation-page/publication-reliability-panel.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F553d494cc7` | `W/pages/admin-publication-automation-page/publication-reliability-panel.component.ts` | Component `PublicationReliabilityPanelComponent@18-328` | KEEP · 4 | P0 · faible | 1 / 4 / 0 | — |
| `Fb4d5460630` | `W/pages/admin-publication-automation-page/publication-source-queue.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fcfc1a34091` | `W/pages/admin-publication-automation-page/publication-source-queue.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F64bd54f601` | `W/pages/admin-publication-automation-page/publication-source-queue.component.ts` | Component `PublicationSourceQueueComponent@15-44` | KEEP · 4 | P0 · faible | 1 / 4 / 0 | — |
| `Fda42da5e5e` | `W/pages/admin-publications-page/admin-publications-page.component.css` | CSS | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F28f0fd6d9a` | `W/pages/admin-publications-page/admin-publications-page.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fbd9497b7a4` | `W/pages/admin-publications-page/admin-publications-page.component.ts` | page `AdminPublicationsPageComponent@374-402` | REFACTOR · 4 | P0 · forte | 1 / 16 / 0 | — |
| `F67005d73c2` | `W/pages/admin-publications-page/admin-publications-panels.css` | CSS | KEEP · 4 | P0 · moyenne | 4 / 0 / 0 | — |
| `F44abf140b6` | `W/pages/admin-publications-page/panels/admin-publication-batches-panel.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F7d34b0f185` | `W/pages/admin-publications-page/panels/admin-publication-batches-panel.component.ts` | Component `AdminPublicationBatchesPanelComponent@44-239` | KEEP · 4 | P0 · faible | 1 / 15 / 0 | — |
| `F1107728f9a` | `W/pages/admin-publications-page/panels/admin-publication-batches-workflow.ts` | module `AdminPublicationBatchesWorkflow@35-103` | KEEP · 4 | P0 · faible | 2 / 2 / 1 | — |
| `F8b130ba64e` | `W/pages/admin-publications-page/panels/admin-publication-drafts-panel.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F31bc170e48` | `W/pages/admin-publications-page/panels/admin-publication-drafts-panel.component.ts` | Component `AdminPublicationDraftsPanelComponent@55-322` | KEEP · 4 | P0 · faible | 1 / 18 / 0 | — |
| `Fbc424c7b51` | `W/pages/admin-publications-page/panels/admin-publication-drafts-workflow.ts` | module `AdminPublicationDraftsWorkflow@55-240` | KEEP · 4 | P0 · faible | 3 / 4 / 1 | — |
| `F82d18aaaf1` | `W/pages/admin-publications-page/panels/admin-publication-series.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fb2632f27aa` | `W/pages/admin-publications-page/panels/admin-publication-series.component.ts` | Component `AdminPublicationSeriesComponent@20-86` | KEEP · 4 | P0 · faible | 1 / 7 / 0 | — |
| `Fbb964562ab` | `W/pages/admin-publications-page/panels/admin-publication-slots-panel.component.html` | HTML | KEEP · 4 | P0 · moyenne | 1 / 0 / 0 | — |
| `F98f15117f8` | `W/pages/admin-publications-page/panels/admin-publication-slots-panel.component.ts` | Component `AdminPublicationSlotsPanelComponent@47-289` | KEEP · 4 | P0 · faible | 1 / 16 / 0 | — |
| `F82e15ddfdc` | `W/pages/admin-publications-page/panels/admin-publication-slots-workflow.ts` | module `AdminPublicationSlotsWorkflow@62-306` | KEEP · 4 | P0 · faible | 2 / 3 / 1 | — |
| `Fdac72225b2` | `W/pages/admin-publications-page/publication-panels.contracts.ts` | contrat `PublicationAutomationTarget@3-6` | KEEP · 4 | P0 · faible | 4 / 0 / 0 | — |
| `Feedef2ab49` | `W/pages/admin-publications-page/publication-panels.helpers.ts` | module `publicationDateLabel@48-66` | KEEP · 4 | P0 · faible | 7 / 3 / 1 | — |
| `F8a47c504e1` | `W/services/admin-engine-room-translations.ts` | module `registerAdminEngineRoomTranslations@8-18` | KEEP · 4 | P0 · faible | 2 / 3 / 0 | — |
| `F2cc940e65b` | `W/services/admin-preflight-navigation.guard.ts` | module `adminPreflightNavigationGuard@10-25` | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `Fa897840a81` | `W/services/admin-preflight-translations.ts` | module `registerAdminPreflightTranslations@8-18` | KEEP · 4 | P0 · faible | 1 / 3 / 0 | — |
| `F02dc524999` | `W/services/admin-preflight-work-session-coordinator.ts` | Injectable `AdminPreflightWorkSessionCoordinator@36-294` | KEEP · 4 | P0 · faible | 4 / 7 / 0 | — |
| `F34f1d74ee2` | `W/services/admin-preparation-translations.ts` | module `registerPreparationTranslations@6-33` | KEEP · 4 | P0 · faible | 2 / 3 / 0 | — |
| `Fbc94df8c36` | `W/services/admin-publication-monitor.controller.ts` | module `AdminPublicationMonitorController@12-242` | KEEP · 4 | P0 · faible | 3 / 3 / 1 | — |
| `F0ece961d99` | `W/services/admin-sponsor-publication-workflow.ts` | module `AdminSponsorPublicationWorkflow@82-697` | KEEP · 4 | P0 · faible | 5 / 4 / 2 | — |
| `F34a8932a0e` | `W/services/admin-sponsor-scheduling-controller.ts` | module `AdminSponsorSchedulingController@41-525` | KEEP · 4 | P0 · faible | 4 / 8 / 1 | — |
| `F4c652828c5` | `W/services/funding-admin-engine-room.client.ts` | client `FundingAdminEngineRoomClient@8-182` | KEEP · 4 | P0 · faible | 1 / 15 / 0 | J08 J11 |
| `F484cf65235` | `W/services/funding-admin-preflight-desk.client.ts` | client `FundingAdminPreflightDeskClient@13-79` | KEEP · 4 | P0 · faible | 1 / 3 / 0 | J07 |
| `F9ceb414d17` | `W/services/funding-admin-preflight-examination.client.ts` | client `FundingAdminPreflightExaminationClient@32-207` | KEEP · 4 | P0 · faible | 3 / 3 / 0 | — |
| `F6f68fd92fb` | `W/services/funding-admin-preflight-inbox.client.ts` | client `FundingAdminPreflightInboxClient@19-69` | KEEP · 4 | P0 · faible | 2 / 3 / 0 | — |
| `Fb2d098b56f` | `W/services/funding-admin-preflight-rehearsal.client.ts` | client `FundingAdminPreflightRehearsalClient@19-162` | KEEP · 4 | P0 · faible | 2 / 3 / 0 | — |
| `F3594b4447c` | `W/services/funding-admin-preflight-work-sessions.client.ts` | client `FundingAdminPreflightWorkSessionsClient@76-218` | KEEP · 4 | P0 · faible | 2 / 3 / 1 | — |
| `F5f4ac8a993` | `W/services/funding-admin-preflight.client.ts` | client `FundingAdminPreflightClient@37-105` | KEEP · 4 | P0 · faible | 3 / 1 / 1 | — |
| `Fb7e3e3bc13` | `W/services/funding-admin-preparation-assistance.client.ts` | client `FundingAdminPreparationAssistanceClient@17-81` | KEEP · 4 | P0 · faible | 1 / 3 / 0 | — |
| `Fa1ec20fd88` | `W/services/funding-admin-publication-workshop.client.ts` | client `FundingAdminPublicationWorkshopClient@18-123` | KEEP · 4 | P0 · faible | 2 / 4 / 1 | J07 J08 |
| `F9ce46ca3d3` | `W/services/funding-admin-publications.client.ts` | client `FundingAdminPublicationsClient@36-638` | KEEP · 4 | P0 · faible | 3 / 9 / 2 | J10 J11 J15 |
| `F55f6e3a876` | `V/assets/i18n/admin-automatic.en.json` | i18n | KEEP · 4 | P0 · faible | 2 / 0 / 0 | — |
| `F43b1dd9286` | `V/assets/i18n/admin-automatic.fr-CA.json` | i18n | KEEP · 4 | P0 · faible | 2 / 0 / 0 | — |
| `F251a26ae50` | `V/assets/i18n/admin-engine-room.en.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F0b9b9fdcc0` | `V/assets/i18n/admin-engine-room.fr-CA.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F958cdb6e97` | `V/assets/i18n/admin-flow-measurement.en.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F44f8fd1a0e` | `V/assets/i18n/admin-flow-measurement.fr-CA.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `Fbf250bc27f` | `V/assets/i18n/admin-preflight-desk.en.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F4652f259fd` | `V/assets/i18n/admin-preflight-desk.fr-CA.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F4bc37e25bb` | `V/assets/i18n/admin-preflight-examination.en.json` | i18n | KEEP · 4 | P0 · faible | 2 / 0 / 0 | — |
| `F8c0c4ee403` | `V/assets/i18n/admin-preflight-examination.fr-CA.json` | i18n | KEEP · 4 | P0 · faible | 2 / 0 / 0 | — |
| `Fb5295a5621` | `V/assets/i18n/admin-preflight-work-session.en.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F396a2b9d05` | `V/assets/i18n/admin-preflight-work-session.fr-CA.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F30d5dc342d` | `V/assets/i18n/admin-preflight.en.json` | i18n | KEEP · 4 | P0 · faible | 2 / 0 / 0 | — |
| `F5a3bbbd1c4` | `V/assets/i18n/admin-preflight.fr-CA.json` | i18n | KEEP · 4 | P0 · faible | 2 / 0 / 0 | — |
| `Fbb9d4d9f16` | `V/assets/i18n/admin-preparation-assistance.en.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `Fa521ae913f` | `V/assets/i18n/admin-preparation-assistance.fr-CA.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F190a6c8310` | `V/assets/i18n/admin-preparation-plan.en.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F385bc8cc95` | `V/assets/i18n/admin-preparation-plan.fr-CA.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `Fcc6c2ef52c` | `V/assets/i18n/admin-publication-chain.en.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F17dfd13646` | `V/assets/i18n/admin-publication-chain.fr-CA.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F4523955778` | `V/assets/i18n/admin-publication-decision.en.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F127487288c` | `V/assets/i18n/admin-publication-decision.fr-CA.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F1c2c8ede7c` | `V/assets/i18n/admin-publication-monitor.en.json` | i18n | KEEP · 4 | P0 · faible | 2 / 0 / 0 | — |
| `Fab95c4dbb3` | `V/assets/i18n/admin-publication-monitor.fr-CA.json` | i18n | KEEP · 4 | P0 · faible | 2 / 0 / 0 | — |
| `Fd0ae91e987` | `V/assets/i18n/admin-publication-schedule.en.json` | i18n | KEEP · 4 | P0 · faible | 6 / 0 / 0 | — |
| `Fa344733e27` | `V/assets/i18n/admin-publication-schedule.fr-CA.json` | i18n | KEEP · 4 | P0 · faible | 6 / 0 / 0 | — |
| `Fff4ac8ced1` | `V/assets/i18n/admin-publication-workshop.en.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F0a5d83b511` | `V/assets/i18n/admin-publication-workshop.fr-CA.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `Fe0a79d3133` | `V/assets/i18n/admin-sponsors-publication-cleanup.en.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F97c928fbb7` | `V/assets/i18n/admin-sponsors-publication-cleanup.fr-CA.json` | i18n | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `Fea8be7a7b7` | `C/admin-automatic-runs.ts` | module `AdminAutomaticRun@43-69` | KEEP · 4 | P0 · faible | 1 / 2 / 0 | — |
| `F8d053066c0` | `C/admin-flow-measurement.ts` | module `AdminFlowMeasurement@29-49` | KEEP · 4 | P0 · faible | 2 / 1 / 0 | — |
| `F01e34c5603` | `C/admin-preflight-work-sessions.ts` | module `AdminPreflightWorkSessionReport@33-69` | KEEP · 4 | P0 · faible | 1 / 2 / 0 | — |
| `F32606716e0` | `C/admin-preparation-plan.ts` | module `AdminPreparationPlan@18-30` | KEEP · 4 | P0 · faible | 2 / 0 / 0 | — |
| `F04a3d8bf99` | `C/admin-preparation.ts` | module `AdminPreparationReceiptData@36-63` | KEEP · 4 | P0 · faible | 3 / 3 / 0 | — |
| `Ff0eb24ac2f` | `C/admin-service-preparation.ts` | module `AdminServicePreparationReceipt@38-80` | KEEP · 4 | P0 · faible | 2 / 2 / 0 | — |
| `Fb3f010604a` | `C/calendar-ai.ts` | module `CalendarAiJobView@35-76` | KEEP · 4 | P0 · faible | 5 / 1 / 0 | J08 |
| `F77bf19acd7` | `C/editorial-programme.ts` | module `composeProgramme@160-212` | KEEP · 4 | P0 · faible | 5 / 1 / 1 | — |
| `F06d371831c` | `C/engine-room.ts` | module `EngineRoomSnapshot@16-52` | KEEP · 4 | P0 · faible | 1 / 6 / 0 | — |
| `F1e13164930` | `C/preflight-desk.ts` | module `PreflightDeskResponse@39-56` | KEEP · 4 | P0 · faible | 2 / 2 / 0 | — |
| `F55733fdee6` | `C/preflight-inbox.ts` | module `PreflightInboxProposal@2-32` | KEEP · 4 | P0 · faible | 2 / 0 / 0 | — |
| `F835ff1a51f` | `C/preflight-rehearsal.ts` | module `PreflightRehearsalRun@42-72` | KEEP · 4 | P0 · faible | 1 / 1 / 0 | — |
| `F93becfdf84` | `C/preflight-repair.ts` | module `PreflightRepairPreparation@7-12` | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F8f6efebf47` | `C/preparation-assistance-summary.ts` | module `preparationAssistanceActions@46-74` | KEEP · 4 | P0 · faible | 2 / 1 / 1 | — |
| `F626e25def3` | `C/preparation-assistance.ts` | module `structuredItem@306-553` | KEEP · 4 | P0 · faible | 5 / 3 / 3 | — |
| `F018ce8f6ed` | `C/publication-automation.ts` | module `PublicationAutomationCommand@341-419` | KEEP · 4 | P0 · faible | 6 / 6 / 0 | J10 J11 |
| `Fa19eed23d9` | `C/publication-contracts.ts` | contrat `AdminPublicationDraftRecord@40-64` | KEEP · 4 | P0 · faible | 5 / 2 / 0 | — |
| `F99b6415298` | `C/publication-date-time.ts` | module `publicationDateTimeUtc@29-62` | KEEP · 4 | P0 · faible | 2 / 0 / 0 | — |
| `F8835fa8382` | `C/publication-provider-media.ts` | module `linkedinPublicationImageIds@2-21` | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F9d9490c0d7` | `C/publication-recognition.ts` | module `selectPublicationRecognitionSources@161-239` | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F0c56c07613` | `C/publication-reliability.ts` | module `PublicationReliability@45-84` | KEEP · 4 | P0 · faible | 3 / 0 / 0 | — |
| `Fcdfbe515eb` | `C/publication-series.ts` | module `publicationSeriesOccurrences@24-67` | KEEP · 4 | P0 · faible | 2 / 2 / 1 | — |
| `Faa51e634b1` | `C/publication-workshop.ts` | module `WorkshopEditorialPreparation@2-40` | KEEP · 4 | P0 · faible | 1 / 1 / 0 | J07 |
| `F105c4cec04` | `C/sandbox-flow.ts` | module `SandboxFlowCapability@16-28` | KEEP · 4 | P0 · faible | 1 / 0 / 0 | — |
| `F6cd10c7fe6` | `C/sponsorship-publication-formats.ts` | module `normalizeSponsorshipOfferFormats@49-76` | KEEP · 4 | P0 · faible | 10 / 0 / 0 | — |
| `Fdac0ef2293` | `T/admin-automatic-portfolio.test.mjs` | test Node `fixture@84-162` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `Ffedc280181` | `T/admin-automatic-preparation.test.mjs` | test Node `fixture@11-118` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F7323765b19` | `T/admin-automatic-run.test.mjs` | test Node `fixture@42-94` | KEEP · 4 | P0 · faible | 0 / 2 / 0 | — |
| `F42fe57651c` | `T/admin-automatic-runs-http.test.mjs` | test Node `fixture@17-86` | KEEP · 4 | P0 · moyenne | 0 / 3 / 0 | — |
| `F12f60fe95b` | `T/admin-engine-room.test.mjs` | test Node `test@53-92` | KEEP · 4 | P0 · faible | 0 / 4 / 0 | — |
| `Fce43f51be0` | `T/admin-flow-measurement.test.mjs` | test Node `test@93-126` | KEEP · 4 | P0 · moyenne | 0 / 4 / 0 | — |
| `F687dd97933` | `T/admin-preflight-work-session-client.test.mjs` | test Node `fixture@6-38` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F095f45d548` | `T/admin-preflight-work-sessions.test.mjs` | test Node `test@223-290` | KEEP · 4 | P0 · faible | 0 / 5 / 0 | — |
| `Fedc1df8b81` | `T/admin-preparation-assistance-http.test.mjs` | test Node `fixture@9-60` | KEEP · 4 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fcee282b478` | `T/admin-preparation-errors.test.mjs` | test Node `fixture@86-138` | KEEP · 4 | P0 · moyenne | 0 / 3 / 0 | — |
| `F71d4b61028` | `T/admin-preparation-plan.test.mjs` | test Node `test@124-162` | KEEP · 4 | P0 · moyenne | 0 / 3 / 0 | — |
| `Fef3ae67623` | `T/admin-private-preparation-policy.test.mjs` | test Node `test@89-116` | KEEP · 4 | P0 · faible | 0 / 3 / 0 | — |
| `F0419acce70` | `T/admin-publication-automation-command-workflow.test.mjs` | test Node `fixture@65-119` | KEEP · 4 | P0 · moyenne | 0 / 3 / 0 | — |
| `Faa5818caea` | `T/admin-publication-automation-http.test.mjs` | test Node `fixture@22-106` | KEEP · 4 | P0 · faible | 0 / 6 / 0 | — |
| `F5c0dd3921b` | `T/admin-publication-batches-workflow.test.mjs` | test Node `fixture@18-79` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F143066a693` | `T/admin-publication-delivery-controller.test.mjs` | test Node `fixture@63-123` | KEEP · 4 | P0 · moyenne | 0 / 4 / 0 | — |
| `Faab751fd08` | `T/admin-publication-drafts-workflow.test.mjs` | test Node `test@161-233` | KEEP · 4 | P0 · moyenne | 0 / 2 / 0 | — |
| `F2b88a7bfb8` | `T/admin-publication-http.test.mjs` | test Node `fixture@154-260` | KEEP · 4 | P0 · faible | 0 / 6 / 0 | — |
| `Fda3a335172` | `T/admin-publication-monitor-controller.test.mjs` | test Node `fixture@42-99` | KEEP · 4 | P0 · faible | 0 / 2 / 0 | — |
| `F43dba2a168` | `T/admin-publication-slots-workflow.test.mjs` | test Node `fixture@81-148` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F12e0a9bed3` | `T/admin-publication-warning-presentation.test.mjs` | test Node `test@154-180` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F422677b8be` | `T/admin-service-preparation.test.mjs` | test Node `test@138-366` | KEEP · 4 | P0 · faible | 0 / 5 / 0 | — |
| `Fb78e9a14ca` | `T/admin-sponsor-publication-panel.test.mjs` | test Node `test@308-421` | KEEP · 4 | P0 · moyenne | 0 / 4 / 0 | — |
| `Fa463da2fb5` | `T/admin-sponsor-publication-workflow.test.mjs` | test Node `fixture@59-170` | KEEP · 4 | P0 · moyenne | 0 / 5 / 0 | — |
| `F2da5885e6d` | `T/admin-sponsor-scheduling-controller.test.mjs` | test Node `test@1174-1223` | KEEP · 4 | P0 · moyenne | 0 / 5 / 0 | — |
| `Fa222eb5585` | `T/admin-sponsorship-publication-monitor.test.mjs` | test Node `test@178-227` | KEEP · 4 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fa4627c16b2` | `T/api-http-dispatcher.test.mjs` | test Node `test@294-373` | KEEP · 4 | P0 · faible | 0 / 7 / 0 | — |
| `F5b8bff0e9b` | `T/calendar-ai.test.mjs` | test Node `test@97-170` | KEEP · 4 | P0 · moyenne | 0 / 6 / 0 | J08 |
| `F4adc7c33a6` | `T/editorial-programme.test.mjs` | test Node `test@10-39` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F7f984daa7c` | `T/engine-room-presentation.test.mjs` | test Node `test@8-16` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F7689a5439f` | `T/engine-supervision.test.mjs` | test Node `snapshot@10-40` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `Feae7fb4a24` | `T/fund-publication-mapping.test.mjs` | test Node `listings@317-358` | KEEP · 4 | P0 · moyenne | 0 / 2 / 0 | — |
| `F04f7f2b658` | `T/identity/admin-automatic-responsibilities.spec.ts` | Playwright `test@67-355` | KEEP · 4 | P0 · faible | 0 / 4 / 0 | — |
| `F8ffc7c7c9e` | `T/identity/editorial-preferences-journey.spec.ts` | Playwright `test@22-829` | KEEP · 4 | P0 · faible | 0 / 6 / 0 | — |
| `Fb03bd8f237` | `T/identity/editorial-programme-journey.spec.ts` | Playwright `test@23-518` | KEEP · 4 | P0 · faible | 0 / 5 / 0 | — |
| `F20533a280b` | `T/identity/manual-publication-calendar-journey.spec.ts` | Playwright `test@8-182` | KEEP · 4 | P0 · faible | 0 / 3 / 0 | — |
| `F910abdac31` | `T/integration/admin-automatic-runs-http.integration.mjs` | intégration `test@109-436` | KEEP · 4 | P0 · faible | 0 / 11 / 0 | — |
| `Fa61f8118d5` | `T/integration/admin-automatic-runs.service.integration.mjs` | intégration `test@21-457` | KEEP · 4 | P0 · faible | 0 / 6 / 0 | — |
| `Ff35e30b951` | `T/integration/admin-dossier-preparation.integration.mjs` | intégration `test@118-388` | KEEP · 4 | P0 · faible | 0 / 13 / 0 | — |
| `Fe03039e5ee` | `T/integration/admin-flow-measurement.integration.mjs` | intégration `test@7-134` | KEEP · 4 | P0 · moyenne | 0 / 3 / 0 | — |
| `F8f25a8d2c8` | `T/integration/admin-preflight-work-sessions.integration.mjs` | intégration `test@206-746` | KEEP · 4 | P0 · faible | 0 / 14 / 0 | J07 |
| `Fb3f4e00009` | `T/integration/admin-preparation-plan.integration.mjs` | intégration `test@10-220` | KEEP · 4 | P0 · moyenne | 0 / 5 / 0 | — |
| `F5e495d81f3` | `T/integration/admin-preparation.integration.mjs` | intégration `test@121-376` | KEEP · 4 | P0 · faible | 0 / 6 / 0 | — |
| `F16b5178b89` | `T/integration/admin-private-preparation-policy.integration.mjs` | intégration `test@55-560` | KEEP · 4 | P0 · moyenne | 0 / 6 / 0 | — |
| `F7d12983512` | `T/integration/admin-service-preparation.integration.mjs` | intégration `test@66-872` | KEEP · 4 | P0 · faible | 0 / 15 / 0 | — |
| `Fed7528e822` | `T/integration/calendar-ai-handoff.integration.mjs` | intégration `test@40-787` | KEEP · 4 | P0 · faible | 0 / 17 / 0 | J08 |
| `F6e2f420243` | `T/integration/calendar-ai.integration.mjs` | intégration `calendarTest@36-214` | KEEP · 4 | P0 · moyenne | 0 / 16 / 0 | J08 |
| `Ffcbac37b52` | `T/integration/destination-settings-concurrency.integration.mjs` | intégration `test@7-108` | KEEP · 4 | P0 · moyenne | 0 / 3 / 0 | — |
| `Fcaee1f5a34` | `T/integration/editorial-programme.integration.mjs` | intégration `test@11-440` | KEEP · 4 | P0 · faible | 0 / 6 / 0 | — |
| `F8895a6aca5` | `T/integration/eight-sponsorship-reception.integration.mjs` | intégration `test@15-320` | KEEP · 4 | P0 · moyenne | 0 / 6 / 0 | — |
| `Fc7aa61b1f5` | `T/integration/preflight-connector-control.integration.mjs` | intégration `test@34-203` | KEEP · 4 | P0 · moyenne | 0 / 7 / 0 | — |
| `F1a379df99b` | `T/integration/preflight-connector.integration.mjs` | intégration `test@33-558` | KEEP · 4 | P0 · faible | 0 / 10 / 0 | — |
| `Ffd6bc0c36d` | `T/integration/preflight-editorial-connector.integration.mjs` | intégration `test@318-651` | KEEP · 4 | P0 · moyenne | 0 / 9 / 0 | J07 |
| `F4e9f5b7889` | `T/integration/preparation-assistance.integration.mjs` | intégration `test@71-1485` | KEEP · 4 | P0 · faible | 0 / 9 / 0 | — |
| `Faf35c81446` | `T/integration/publication-account-reservations.integration.mjs` | intégration `test@25-814` | KEEP · 4 | P0 · faible | 0 / 11 / 0 | — |
| `F1fc0c59071` | `T/integration/publication-automation.integration.mjs` | intégration `test@285-2174` | KEEP · 4 | P0 · faible | 0 / 15 / 0 | J11 |
| `Ff8db6c4a5c` | `T/integration/publication-backlog-performance.integration.mjs` | intégration `test@19-263` | KEEP · 4 | P0 · moyenne | 0 / 5 / 0 | — |
| `F6466ecaf15` | `T/integration/publication-batch-scheduling.integration.mjs` | intégration `test@26-374` | KEEP · 4 | P0 · faible | 0 / 3 / 0 | — |
| `Fd5eeaf6817` | `T/integration/publication-calendar-authorization.integration.mjs` | intégration `test@20-584` | KEEP · 4 | P0 · moyenne | 0 / 7 / 0 | J10 |
| `F5bfb5509c0` | `T/integration/publication-calendar-boundaries.integration.mjs` | intégration `test@18-568` | KEEP · 4 | P0 · faible | 0 / 2 / 0 | — |
| `Faebd3741ee` | `T/integration/publication-capacity-concurrency.integration.mjs` | intégration `test@146-663` | KEEP · 4 | P0 · faible | 0 / 10 / 0 | — |
| `F94ea16da5a` | `T/integration/publication-connection-diagnostics.integration.mjs` | intégration `test@13-193` | KEEP · 4 | P0 · moyenne | 0 / 4 / 0 | — |
| `Ffa96c42122` | `T/integration/publication-continuum.integration.mjs` | intégration `test@52-106` | KEEP · 4 | P0 · moyenne | 0 / 4 / 0 | — |
| `F547d276326` | `T/integration/publication-draft-passages.integration.mjs` | intégration `test@21-983` | KEEP · 4 | P0 · faible | 0 / 9 / 0 | — |
| `F52bb71a198` | `T/integration/publication-media-scope.integration.mjs` | intégration `test@12-460` | KEEP · 4 | P0 · moyenne | 0 / 6 / 0 | — |
| `Fd5ed50f15f` | `T/integration/publication-membership-rendering.integration.mjs` | intégration `test@12-152` | KEEP · 4 | P0 · faible | 0 / 2 / 0 | — |
| `Fbd30714949` | `T/integration/publication-observability-upgrade.integration.mjs` | intégration `test@49-621` | KEEP · 4 | P0 · faible | 0 / 3 / 0 | — |
| `F011aa5c619` | `T/integration/publication-preparation-calendar.integration.mjs` | intégration `test@29-1003` | KEEP · 4 | P0 · moyenne | 0 / 9 / 0 | — |
| `Ff9da50441f` | `T/integration/publication-preparation-candidates.integration.mjs` | intégration `test@18-367` | KEEP · 4 | P0 · faible | 0 / 9 / 0 | — |
| `Fb2bd6f2d18` | `T/integration/publication-reconciliation-visibility.integration.mjs` | intégration `test@14-515` | KEEP · 4 | P0 · moyenne | 0 / 8 / 0 | J12 |
| `F011b53d7ae` | `T/integration/publication-reliability-incidents.integration.mjs` | intégration `test@11-284` | KEEP · 4 | P0 · moyenne | 0 / 4 / 0 | — |
| `F122ed08fb2` | `T/integration/publication-reliability-spacing.integration.mjs` | intégration `test@6-49` | KEEP · 4 | P0 · moyenne | 0 / 2 / 0 | — |
| `Ffbe54ce1e5` | `T/integration/publication-reliability.integration.mjs` | intégration `test@14-263` | KEEP · 4 | P0 · faible | 0 / 5 / 0 | — |
| `F7e891e4347` | `T/integration/publication-rendered-queue.integration.mjs` | intégration `test@25-945` | KEEP · 4 | P0 · faible | 0 / 10 / 0 | — |
| `F22fdc7ec37` | `T/integration/publication-series.integration.mjs` | intégration `test@7-149` | KEEP · 4 | P0 · moyenne | 0 / 4 / 0 | — |
| `F65cf2482f3` | `T/integration/publication-source-render-cache.integration.mjs` | intégration `test@29-523` | KEEP · 4 | P0 · faible | 0 / 10 / 0 | — |
| `F8e118b0470` | `T/integration/publication-v4-dual.integration.mjs` | intégration `test@36-532` | KEEP · 4 | P0 · faible | 0 / 15 / 0 | — |
| `F0c975aa62f` | `T/integration/publication-visual-load.integration.mjs` | intégration `test@129-343` | KEEP · 4 | P0 · faible | 0 / 3 / 0 | — |
| `F0f1847ef2f` | `T/integration/publication-visual-pipeline.integration.mjs` | intégration `test@24-1412` | KEEP · 4 | P0 · faible | 0 / 10 / 0 | — |
| `Fdc3f5505cc` | `T/integration/publication-worker-activity.integration.mjs` | intégration `test@10-198` | KEEP · 4 | P0 · moyenne | 0 / 4 / 0 | — |
| `Ff72dcbef0f` | `T/integration/publication-worker-claims.integration.mjs` | intégration `test@12-444` | KEEP · 4 | P0 · moyenne | 0 / 2 / 0 | — |
| `F99e1aeeceb` | `T/integration/publication-workflow-persistence-boundaries.integration.mjs` | intégration `test@32-579` | KEEP · 4 | P0 · faible | 0 / 3 / 0 | — |
| `Fd0165f0ecc` | `T/integration/publication-workshop.integration.mjs` | intégration `test@41-814` | KEEP · 4 | P0 · faible | 0 / 15 / 0 | — |
| `F0ebc35e253` | `T/integration/support/operational-assurance-preflight.mjs` | support test `assurePreflightReconciliation@9-137` | KEEP · 4 | P0 · moyenne | 1 / 3 / 0 | — |
| `F0bf45c288d` | `T/integration/support/pre-dual-publication-agreement-fixture.mjs` | support test `recordPreDualPublicationFixtureAgreement@5-82` | KEEP · 4 | P0 · faible | 2 / 1 / 0 | — |
| `Fa2c57cd51c` | `T/integration/support/publication-account-cooldown-fixture.mjs` | support test `waitForFixtureAccountCooldown@5-29` | KEEP · 4 | P0 · faible | 2 / 0 / 0 | — |
| `F378bedb08e` | `T/integration/support/publication-backlog-performance.fixtures.mjs` | support test `seedPublicationBacklog@20-98` | KEEP · 4 | P0 · faible | 3 / 1 / 0 | — |
| `Fe05d0187a6` | `T/integration/support/publication-batch-scheduling-fixture.d.mts` | support test `createSchedulingFixture@9-27` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `F3b73677552` | `T/integration/support/publication-batch-scheduling-fixture.mjs` | support test `createSchedulingFixture@21-126` | KEEP · 4 | P0 · faible | 2 / 2 / 0 | — |
| `F9b6c0aea2a` | `T/integration/support/publication-query-profile.mjs` | support test `profilePublicationPool@6-167` | KEEP · 4 | P0 · faible | 4 / 0 / 0 | — |
| `F73dd8ecbfa` | `T/integration/support/publication-visual-load-images.d.mts` | support test `syntheticHighResolutionPhoto@3-5` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `F1b0046b4dd` | `T/integration/support/publication-visual-load-images.mjs` | support test `syntheticHighResolutionPhoto@13-42` | KEEP · 4 | P0 · faible | 4 / 0 / 0 | — |
| `Ffcf153cbcf` | `T/integration/support/publication-visual-load-worker.mjs` | support test `publicManifest@32-48` | KEEP · 4 | P0 · faible | 0 / 7 / 0 | — |
| `F3ddb3fb298` | `T/integration/support/publication-worker-claims.fixtures.mjs` | support test `createPublicationWorkerClaimsFixture@90-406` | KEEP · 4 | P0 · moyenne | 1 / 6 / 0 | — |
| `F6a3962b058` | `T/playwright-publication-review.config.mjs` | support test `root@9` | KEEP · 4 | P0 · faible | 0 / 1 / 0 | — |
| `F47bcceeb38` | `T/playwright/admin-automatic-portfolio.spec.ts` | Playwright `fixture@224-410` | KEEP · 4 | P0 · faible | 0 / 4 / 0 | — |
| `F42a244222e` | `T/playwright/admin-engine-room-acceptance.spec.ts` | Playwright `test@14-98` | KEEP · 4 | P0 · faible | 0 / 3 / 0 | — |
| `F47cd91ae31` | `T/playwright/admin-engine-room-assembly.spec.ts` | Playwright `test@34-444` | KEEP · 4 | P0 · faible | 0 / 2 / 0 | — |
| `Ff82d536864` | `T/playwright/admin-engine-room.spec.ts` | Playwright `test@141-1597` | KEEP · 4 | P0 · moyenne | 0 / 13 / 0 | J07 |
| `Fdeb6ca8275` | `T/playwright/admin-flow-measurement.spec.ts` | Playwright `test@51-174` | KEEP · 4 | P0 · faible | 0 / 3 / 0 | — |
| `F65336e8a4c` | `T/playwright/admin-preflight-desk-ui.spec.ts` | Playwright `fixtures@262-370` | KEEP · 4 | P0 · faible | 0 / 5 / 0 | — |
| `Fc22e51f45f` | `T/playwright/admin-preflight-examination-ui.spec.ts` | Playwright `fixtures@227-711` | KEEP · 4 | P0 · faible | 0 / 4 / 0 | — |
| `F9e77921414` | `T/playwright/admin-preflight-rehearsal-ui.spec.ts` | Playwright `fixtures@149-283` | KEEP · 4 | P0 · faible | 0 / 4 / 0 | — |
| `F1bd415806c` | `T/playwright/admin-preflight-ui.spec.ts` | Playwright `fixtures@79-171` | KEEP · 4 | P0 · faible | 0 / 4 / 0 | — |
| `F4b77ad39aa` | `T/playwright/admin-preflight-work-sessions-ui.spec.ts` | Playwright `fixtures@188-606` | KEEP · 4 | P0 · faible | 0 / 4 / 0 | — |
| `Fd578591446` | `T/playwright/admin-preflight-workspace-ui.spec.ts` | Playwright `fixtures@63-135` | KEEP · 4 | P0 · faible | 0 / 4 / 0 | — |
| `F4ccfe0ab01` | `T/playwright/admin-preparation-assistance.spec.ts` | Playwright `fixtures@155-351` | KEEP · 4 | P0 · faible | 0 / 6 / 0 | — |
| `Fcfe60cfdfe` | `T/playwright/admin-publication-automation.spec.ts` | Playwright `fixtures@97-355` | KEEP · 4 | P0 · faible | 0 / 12 / 0 | — |
| `F6604304385` | `T/playwright/admin-publication-batches-panel.ui.ts` | support test `registerBatchPanelTests@11-313` | KEEP · 4 | P0 · faible | 1 / 3 / 0 | — |
| `Fb788334ccf` | `T/playwright/admin-publication-batches.spec.ts` | Playwright `test@46-324` | KEEP · 4 | P0 · faible | 0 / 5 / 0 | — |
| `Fe9bd8db56b` | `T/playwright/admin-publication-drafts-panel.ui.ts` | support test `registerDraftPanelTests@12-280` | KEEP · 4 | P0 · faible | 1 / 3 / 0 | — |
| `F915798f73c` | `T/playwright/admin-publication-panels.fixtures.ts` | support test `preparationFixtures@121-172` | KEEP · 4 | P0 · faible | 4 / 2 / 0 | — |
| `F69d1c118ab` | `T/playwright/admin-publication-queue.spec.ts` | Playwright `test@46-288` | KEEP · 4 | P0 · faible | 0 / 6 / 0 | — |
| `F5da6f82ae5` | `T/playwright/admin-publication-slots-panel.ui.ts` | support test `registerSlotPanelTests@16-383` | KEEP · 4 | P0 · faible | 1 / 3 / 0 | — |
| `F3cf5bcdf8c` | `T/playwright/admin-sponsors-publication-cleanup.ui.ts` | support test `registerSponsorPublicationCleanupTests@42-1192` | KEEP · 4 | P0 · faible | 1 / 5 / 0 | — |
| `F8b6637b17c` | `T/playwright/admin-sponsorship-preparation.spec.ts` | Playwright `fixture@235-437` | KEEP · 4 | P0 · faible | 0 / 8 / 0 | — |
| `Fa10fd3f2c6` | `T/playwright/admin-sponsorship-publication.spec.ts` | Playwright `test@35-237` | KEEP · 4 | P0 · faible | 0 / 6 / 0 | — |
| `F7d8a86c518` | `T/playwright/collective-publication-repair-acceptance.spec.ts` | Playwright `test@35-598` | KEEP · 4 | P0 · faible | 0 / 12 / 0 | — |
| `Fcab8fa850f` | `T/playwright/dossier-publication-schedule.ui.ts` | support test `registerDossierPublicationScheduleTests@286-995` | KEEP · 4 | P0 · faible | 1 / 6 / 0 | — |
| `F03a4dc9575` | `T/playwright/publication-chain.ui.ts` | support test `registerPublicationChainTests@15-934` | KEEP · 4 | P0 · faible | 1 / 3 / 0 | — |
| `F9dcfe14b05` | `T/playwright/publication-collection-preview.ui.ts` | support test `registerNormalizedPublicationCollectionTests@8-252` | KEEP · 4 | P0 · faible | 1 / 3 / 0 | — |
| `Fc5ce6f0406` | `T/playwright/publication-content-review.ui.ts` | support test `registerPublicationContentReviewTests@37-452` | KEEP · 4 | P0 · faible | 1 / 3 / 0 | — |
| `Fbd6e81d23e` | `T/playwright/publication-context-actions.ui.ts` | support test `registerPublicationContextActionsTests@25-267` | KEEP · 4 | P0 · faible | 1 / 5 / 0 | — |
| `F0bc1a1c082` | `T/playwright/publication-decision.ui.ts` | support test `registerPublicationDecisionTests@62-448` | KEEP · 4 | P0 · faible | 4 / 4 / 0 | — |
| `F2633556f56` | `T/playwright/publication-drawer-reliability.ui.ts` | support test `registerPublicationDrawerReliabilityTests@20-250` | KEEP · 4 | P0 · faible | 1 / 3 / 0 | — |
| `F0bfa606d75` | `T/playwright/publication-image-preview.ui.ts` | support test `registerPublicationImagePreviewTests@16-473` | KEEP · 4 | P0 · faible | 1 / 4 / 0 | — |
| `Fb57d6ce1a6` | `T/playwright/publication-reliability.ui.ts` | support test `registerPublicationReliabilityTests@54-264` | KEEP · 4 | P0 · faible | 2 / 2 / 0 | — |
| `Fd040735194` | `T/playwright/publication-transverse-acceptance.ui.ts` | support test `registerPublicationTransverseAcceptanceTests@185-403` | KEEP · 4 | P0 · faible | 1 / 4 / 0 | — |
| `Fe500f9c27b` | `T/playwright/publication-uncertain-recovery-acceptance.spec.ts` | Playwright `test@72-931` | KEEP · 4 | P0 · faible | 0 / 13 / 0 | — |
| `Fd36e586cf4` | `T/playwright/publication-workshop.ui.ts` | support test `registerPublicationMonitorTests@1231-2442` | KEEP · 4 | P0 · faible | 2 / 4 / 0 | — |
| `F292a457aef` | `T/playwright/sandbox-publication-shortcuts.ui.ts` | support test `registerSandboxPublicationShortcutsTests@946-5150` | KEEP · 4 | P0 · faible | 1 / 4 / 0 | — |
| `F3dc3406fe2` | `T/playwright/sponsorship-preflight-acceptance.spec.ts` | Playwright `test@4-20` | KEEP · 4 | P0 · faible | 0 / 2 / 0 | — |
| `F567d281bfe` | `T/playwright/sponsorship-publication-acceptance.spec.ts` | Playwright `test@4-15` | KEEP · 4 | P0 · faible | 0 / 2 / 0 | — |
| `Fd7b1993440` | `T/playwright/support/acceptance-preflight-identity.mjs` | support test `server@17-67` | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `F6962442916` | `T/playwright/support/acceptance-preflight.ts` | support test `prepareAndAdoptAcceptancePreflight@67-325` | KEEP · 4 | P0 · faible | 1 / 7 / 0 | — |
| `F5de6d0b7f3` | `T/playwright/support/acceptance-publication-isolation.ts` | support test `parkAcceptancePublicationCandidates@28-101` | KEEP · 4 | P0 · faible | 1 / 1 / 0 | — |
| `F17efcdb165` | `T/playwright/support/acceptance-publication-worker.ts` | support test `runAcceptancePublicationWorker@8-71` | KEEP · 4 | P0 · faible | 7 / 1 / 0 | — |
| `Fcb8bfccd68` | `T/playwright/support/engine-room.ts` | support test `goldenPathObservation@61-203` | KEEP · 4 | P0 · faible | 11 / 4 / 0 | — |
| `Fa3183fb612` | `T/playwright/support/preparation-receipts-fixtures.ts` | support test `receipt@17-151` | KEEP · 4 | P0 · faible | 6 / 1 / 0 | — |
| `Faf201fc73a` | `T/playwright/support/publication-image-preview.fixture.ts` | support test `normalizedPublicationCollection@41-60` | KEEP · 4 | P0 · faible | 2 / 5 / 0 | — |
| `Fc31419ed6a` | `T/playwright/support/publication-review-capture.ts` | support test `capturePublicationReview@13-73` | KEEP · 4 | P0 · faible | 4 / 0 / 0 | — |
| `F5d6ef997c8` | `T/playwright/support/sponsorship-publication-journey.ts` | support test `sponsorshipPublicationJourney@65-1106` | KEEP · 4 | P0 · faible | 2 / 16 / 0 | — |
| `Fbc2c0c8053` | `T/preflight-consumer.test.mjs` | test Node `detail@34-106` | KEEP · 4 | P0 · moyenne | 0 / 5 / 0 | — |
| `Fcfb82ce1d9` | `T/preflight-desk.test.mjs` | test Node `test@70-142` | KEEP · 4 | P0 · faible | 0 / 6 / 0 | — |
| `Fce42a61083` | `T/preflight-inbox.test.mjs` | test Node `test@407-466` | KEEP · 4 | P0 · faible | 0 / 7 / 0 | — |
| `F50cfbafc6d` | `T/preflight-producer.test.mjs` | test Node `test@33-63` | KEEP · 4 | P0 · moyenne | 0 / 2 / 0 | — |
| `F11317e3cc2` | `T/preflight-rehearsal-http.test.mjs` | test Node `fixture@73-195` | KEEP · 4 | P0 · faible | 0 / 6 / 0 | — |
| `F0a1918287d` | `T/preflight-rehearsal.test.mjs` | test Node `remote@56-159` | KEEP · 4 | P0 · moyenne | 0 / 5 / 0 | — |
| `F95b873dd96` | `T/preflight-repair-revision.test.mjs` | test Node `fixture@16-47` | KEEP · 4 | P0 · faible | 0 / 1 / 0 | — |
| `F1335f82c8a` | `T/preflight-service-media.test.mjs` | test Node `test@102-147` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `Fe33de2896f` | `T/preflight-view.test.mjs` | test Node `test@75-113` | KEEP · 4 | P0 · moyenne | 0 / 2 / 0 | — |
| `F2111932048` | `T/preflight-worker-diagnostics.test.mjs` | test Node `test@8-32` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F813842c3ee` | `T/preparation-assistance-actions.test.mjs` | test Node `base@6-34` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F4be0d3fb2b` | `T/preparation-assistance-controller.test.mjs` | test Node `fixture@73-149` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F22e1e67d99` | `T/preparation-assistance-structured.test.mjs` | test Node `test@347-418` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F5f247f75d6` | `T/preparation-assistance-summary-controller.test.mjs` | test Node `fixture@52-94` | KEEP · 4 | P0 · moyenne | 0 / 2 / 0 | — |
| `F5dd2a2dbf2` | `T/preparation-assistance.test.mjs` | test Node `test@60-105` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `Fe28f560ab2` | `T/preparation-pilot.test.mjs` | test Node `test@143-201` | KEEP · 4 | P0 · moyenne | 0 / 4 / 0 | — |
| `F6f6231b46c` | `T/preparation-return.test.mjs` | test Node `test@91-125` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F1bcf227519` | `T/publication-application-boundaries.test.mjs` | test Node `test@597-667` | KEEP · 4 | P0 · moyenne | 0 / 7 / 0 | — |
| `F36fa08bc7e` | `T/publication-automation-commands.test.mjs` | test Node `fixture@58-187` | KEEP · 4 | P0 · moyenne | 0 / 7 / 0 | J10 |
| `F21d7d883de` | `T/publication-automation-delivery-worker.test.mjs` | test Node `fixture@50-420` | KEEP · 4 | P0 · moyenne | 0 / 6 / 0 | J11 |
| `F24354975e6` | `T/publication-automation-planning.test.mjs` | test Node `preparationDb@169-278` | KEEP · 4 | P0 · moyenne | 0 / 4 / 0 | — |
| `F412bbf75d8` | `T/publication-automation-read-controller.test.mjs` | test Node `fixture@34-79` | KEEP · 4 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fc237a67f48` | `T/publication-automation-settings-controller.test.mjs` | test Node `test@409-453` | KEEP · 4 | P0 · moyenne | 0 / 3 / 0 | — |
| `F6b43d0bedb` | `T/publication-automation.test.mjs` | test Node `test@364-462` | KEEP · 4 | P0 · moyenne | 0 / 3 / 0 | — |
| `F1ea09d0b90` | `T/publication-batch-scheduling.test.mjs` | test Node `fixture@28-113` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F19aea2cf83` | `T/publication-calendar-persistence-boundaries.test.mjs` | test Node `lifecyclePool@145-211` | KEEP · 4 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fb70088f7fe` | `T/publication-calendar.test.mjs` | test Node `test@34-47` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `Fc078c44ff8` | `T/publication-composite.test.mjs` | test Node `test@6-47` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `Fde4c21353b` | `T/publication-connection-diagnostics.test.mjs` | test Node `test@87-128` | KEEP · 4 | P0 · moyenne | 0 / 5 / 0 | — |
| `F2394c84cfd` | `T/publication-continuum.test.mjs` | test Node `test@40-69` | KEEP · 4 | P0 · moyenne | 0 / 3 / 0 | — |
| `F0fb9a885a2` | `T/publication-date-time.test.mjs` | test Node `test@25-44` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F52f5ab37a0` | `T/publication-feed-settings.test.mjs` | test Node `test@18-47` | KEEP · 4 | P0 · faible | 0 / 1 / 0 | — |
| `F7919e02294` | `T/publication-image.test.mjs` | test Node `test@111-142` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F9f050c8b06` | `T/publication-media-source.test.mjs` | test Node `visualFixture@74-160` | KEEP · 4 | P0 · moyenne | 0 / 3 / 0 | — |
| `F1a9bf1778d` | `T/publication-preparation-opportunity.test.mjs` | test Node `test@114-163` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `Fc213028f04` | `T/publication-provider-media.test.mjs` | test Node `test@5-27` | KEEP · 4 | P0 · faible | 0 / 1 / 0 | — |
| `Ff96e56b6b3` | `T/publication-recognition-selection.test.mjs` | test Node `test@29-52` | KEEP · 4 | P0 · faible | 0 / 1 / 0 | — |
| `Fadc7682f3f` | `T/publication-recognition.test.mjs` | test Node `database@52-84` | KEEP · 4 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fd4c055e674` | `T/publication-reliability-controller.test.mjs` | test Node `test@31-59` | KEEP · 4 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fd2c71df600` | `T/publication-reliability-incidents.test.mjs` | test Node `test@26-80` | KEEP · 4 | P0 · moyenne | 0 / 2 / 0 | — |
| `F3bdcf24728` | `T/publication-reliability.test.mjs` | test Node `zeroRow@9-44` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F0861fc210a` | `T/publication-series.test.mjs` | test Node `test@84-127` | KEEP · 4 | P0 · faible | 0 / 4 / 0 | — |
| `F2e851150e6` | `T/publication-simulation.test.mjs` | test Node `test@65-173` | KEEP · 4 | P0 · moyenne | 0 / 4 / 0 | — |
| `F7f0168f018` | `T/publication-worker-activity.test.mjs` | test Node `test@71-102` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F1d84906c6f` | `T/publication-workflow-persistence-boundaries.test.mjs` | test Node `test@212-293` | KEEP · 4 | P0 · moyenne | 0 / 4 / 0 | — |
| `F61d8fe24f7` | `T/publication-workshop-client.test.mjs` | test Node `test@66-87` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F3f2f2f4b61` | `T/publication-workshop-http.test.mjs` | test Node `fixture@35-149` | KEEP · 4 | P0 · faible | 0 / 5 / 0 | — |
| `Ff9de76d014` | `T/publication-workshop.test.mjs` | test Node `test@215-275` | KEEP · 4 | P0 · moyenne | 0 / 6 / 0 | — |
| `Fee5a79ce2c` | `T/sandbox-flow.test.mjs` | test Node `test@98-148` | KEEP · 4 | P0 · moyenne | 0 / 5 / 0 | — |
| `F2045ed1736` | `T/sandbox-publication.test.mjs` | test Node `test@27-76` | KEEP · 4 | P0 · moyenne | 0 / 4 / 0 | — |
| `Fa5c5c2d3d7` | `T/sandbox/002_workshop_stream.sql` | SQL | KEEP · 4 | P0 · faible | 0 / 0 / 0 | — |
| `F69892b7ace` | `T/simulation-configuration.test.mjs` | test Node `test@34-61` | KEEP · 4 | P0 · moyenne | 0 / 1 / 0 | — |
| `F132513fcd0` | `T/sponsorship-publication-coverage.test.mjs` | test Node `test@345-535` | KEEP · 4 | P0 · faible | 0 / 7 / 0 | — |
| `Ff61c90800c` | `T/sponsorship-publication-workflow.test.mjs` | test Node `test@26-93` | KEEP · 4 | P0 · faible | 0 / 3 / 0 | — |
| `F0f68596775` | `T/support/admin-publication-translations.mjs` | support test `adminPublicationTranslations@6-29` | KEEP · 4 | P0 · faible | 3 / 1 / 0 | — |
| `Fb33174eda2` | `T/support/admin-publications-source.mjs` | support test `readAdminPublicationsSource@5-23` | KEEP · 4 | P0 · faible | 3 / 0 / 0 | — |
| `F9ec39b53ed` | `T/support/preflight-ready-fixture.mjs` | support test `readyDetail@2-70` | KEEP · 4 | P0 · faible | 4 / 0 / 0 | — |
| `Fe334765b0d` | `T/support/publication-account-query-fixture.mjs` | support test `accountQueryFixture@17-270` | KEEP · 4 | P0 · faible | 2 / 0 / 0 | — |
| `F500f121dc3` | `T/support/publication-fulfilment-query-fixture.mjs` | support test `fulfilmentQueryFixture@85-181` | KEEP · 4 | P0 · faible | 3 / 0 / 0 | — |
| `F9eaed863b2` | `T/support/publication-workshop-fixture.mjs` | support test `workshopRemoteDetail@4-103` | KEEP · 4 | P0 · faible | 5 / 0 / 0 | — |

### P04 · Console de décisions (113)

Maintenir Décider, À traiter et Prestations. Lecture, opérateur pour décisions, projets réservés au propriétaire.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `Ff960aca374` | `A/admin-campaigns-query.ts` | module `parseAdminCampaignsQuery@16-86` | KEEP · 1 | P0 · faible | 4 / 2 / 2 | — |
| `Ff7b69edfac` | `A/admin-campaigns.http.ts` | HTTP `createAdminCampaignsHttpHandler@20-67` | KEEP · 1 | P0 · forte | 3 / 3 / 2 | J12 |
| `F6174fdc0cb` | `A/admin-campaigns.service.ts` | service `loadAdminCampaignsOnClient@214-416` | KEEP · 1 | P0 · faible | 10 / 9 / 4 | — |
| `F6439e83bef` | `A/admin-pilotage-version.ts` | module `pilotageVersion@4-5` | KEEP · 1 | P0 · faible | 7 / 0 / 3 | — |
| `Fd0d5e0c894` | `A/admin-pilotage.http.ts` | HTTP `createAdminPilotageHttpHandler@45-216` | KEEP · 1 | P0 · forte | 3 / 5 / 1 | J09 J10 |
| `F0a7a29a2ce` | `A/admin-pilotage.read-model.ts` | module `loadAdminPilotageState@30-317` | KEEP · 1 | P0 · faible | 2 / 5 / 1 | — |
| `F8d8d0ae470` | `A/admin-pilotage.service.ts` | service `AdminPilotageService@18-71` | KEEP · 1 | P0 · faible | 10 / 9 / 7 | — |
| `Fb82e1f0f15` | `A/admin-pilotage/audit.ts` | module `audit@3-14` | KEEP · 1 | P0 · faible | 2 / 0 / 0 | — |
| `Fd455edb92a` | `A/admin-pilotage/command-policy.ts` | module `parsePilotCommand@26-203` | KEEP · 1 | P0 · faible | 3 / 3 / 1 | J09 |
| `F52f76495bf` | `A/admin-pilotage/contracts.ts` | contrat `PilotExecutionPorts@11-21` | KEEP · 1 | P0 · faible | 3 / 4 / 0 | — |
| `Fd54ec4938d` | `A/admin-pilotage/errors.ts` | module `PilotError@1-8` | KEEP · 1 | P0 · faible | 8 / 0 / 3 | — |
| `F486270eff6` | `A/admin-pilotage/execution.ts` | module `AdminPilotageExecution@26-266` | KEEP · 1 | P0 · faible | 3 / 12 / 2 | J09 J10 |
| `Fe8687a6489` | `A/admin-pilotage/receipts.ts` | module `AdminPilotageReceipts@28-179` | KEEP · 1 | P0 · faible | 2 / 8 / 1 | J09 |
| `F930cfd30d9` | `A/admin-pilotage/sponsor-approval.ts` | module `approvePilotageMedia@14-81` | KEEP · 1 | P0 · faible | 1 / 4 / 0 | — |
| `Fad1612c8c1` | `A/admin-responsibility-balance.service.ts` | service `buildResponsibilityBalance@119-393` | KEEP · 1 | P0 · faible | 5 / 9 / 2 | — |
| `Ff97a0ce605` | `A/admin-work-queue.service.ts` | service `getAdminWorkQueue@29-42` | KEEP · 1 | P0 · faible | 18 / 10 / 11 | — |
| `Fc59a4aec83` | `A/admin-work-queue/contracts.ts` | contrat `localDay@22-28` | KEEP · 1 | P0 · faible | 7 / 1 / 0 | — |
| `F4a4bbd5d65` | `A/admin-work-queue/pagination.ts` | module `paginateWorkQueue@27-186` | KEEP · 1 | P0 · faible | 3 / 2 / 1 | — |
| `F8433c37340` | `A/admin-work-queue/projection.ts` | module `buildWorkQueueItems@74-275` | KEEP · 1 | P0 · faible | 4 / 7 / 2 | — |
| `F0c63e618b3` | `A/admin-work-queue/query.ts` | module `parseWorkQueueQuery@9-69` | KEEP · 1 | P0 · faible | 2 / 2 / 1 | — |
| `F6f08cbf549` | `A/admin-work-queue/refund-followup.ts` | module `buildRefundFollowupItems@37-107` | KEEP · 1 | P0 · faible | 2 / 4 / 1 | — |
| `F7bf06ee94b` | `A/admin-work-queue/reliability-followup.ts` | module `buildReliabilityFollowupItems@15-56` | KEEP · 1 | P0 · faible | 4 / 4 / 2 | — |
| `Fcf844d7a8b` | `A/admin-work-queue/repository.ts` | module `loadAdminWorkQueue@19-91` | KEEP · 1 | P0 · faible | 2 / 6 / 0 | — |
| `Fb089e15975` | `W/components/admin-attention/admin-attention-list.component.ts` | Component `AdminAttentionListComponent@24-224` | KEEP · 1 | P0 · faible | 1 / 9 / 0 | — |
| `Fce0ae7dd12` | `W/components/admin-attention/admin-attention-panel.component.html` | HTML | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `F513beacb6c` | `W/components/admin-attention/admin-attention-panel.component.ts` | Component `AdminAttentionPanelComponent@39-200` | KEEP · 1 | P0 · faible | 2 / 12 / 0 | — |
| `Fbbe8100cf6` | `W/components/admin-attention/admin-attention.css` | CSS | KEEP · 1 | P0 · moyenne | 2 / 0 / 0 | — |
| `Fcd35ee8389` | `W/components/admin-operational-queue/admin-operational-queue.component.css` | CSS | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff57c75270b` | `W/components/admin-operational-queue/admin-operational-queue.component.html` | HTML | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fc2605dca18` | `W/components/admin-operational-queue/admin-operational-queue.component.ts` | Component `AdminOperationalQueueComponent@22-89` | KEEP · 1 | P0 · faible | 2 / 9 / 0 | — |
| `F57c7def273` | `W/components/admin-pilotage/admin-decision-console.component.css` | CSS | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff74954f355` | `W/components/admin-pilotage/admin-decision-console.component.ts` | Component `AdminDecisionConsoleComponent@19-81` | KEEP · 1 | P0 · forte | 3 / 4 / 0 | J09 |
| `F27082eb54b` | `W/components/admin-pilotage/controller-input.ts` | module `ControllerInput@112-202` | KEEP · 1 | P0 · faible | 11 / 0 / 4 | — |
| `Fc4a99a465f` | `W/components/admin-pilotage/controller.service.ts` | Injectable `ControllerService@22-314` | KEEP · 1 | P0 · faible | 5 / 2 / 0 | — |
| `Fa20d8450d9` | `W/components/admin-pilotage/editorial-programme-controller.ts` | module `EditorialProgrammeController@12-294` | KEEP · 1 | P0 · faible | 2 / 2 / 1 | — |
| `Ff500268897` | `W/components/admin-pilotage/editorial-programme.component.css` | CSS | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `F228cd1dc28` | `W/components/admin-pilotage/editorial-programme.component.html` | HTML | KEEP · 1 | P0 · moyenne | 2 / 0 / 1 | — |
| `F44ddee5ae4` | `W/components/admin-pilotage/editorial-programme.component.ts` | Component `EditorialProgrammeComponent@35-292` | KEEP · 1 | P0 · faible | 1 / 11 / 0 | — |
| `F82aeaf9a6f` | `W/components/admin-pilotage/editorial-programme.ports.ts` | module `EditorialRehearsalPorts@34-45` | KEEP · 1 | P0 · faible | 4 / 2 / 0 | — |
| `F04a2f47ce9` | `W/components/admin-pilotage/editorial-rehearsal-controller.ts` | module `EditorialRehearsalController@9-175` | KEEP · 1 | P0 · faible | 2 / 3 / 1 | — |
| `F99962c6c2d` | `W/components/admin-pilotage/pilot-decision-details.component.css` | CSS | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fb0ade737d4` | `W/components/admin-pilotage/pilot-decision-details.component.html` | HTML | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `F3e9a28086b` | `W/components/admin-pilotage/pilot-decision-details.component.ts` | Component `PilotDecisionDetailsComponent@28-107` | KEEP · 1 | P0 · faible | 2 / 5 / 0 | — |
| `Fa811d392d2` | `W/components/admin-pilotage/pilot-keyboard.component.css` | CSS | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `F2907b3a552` | `W/components/admin-pilotage/pilot-keyboard.component.ts` | Component `PilotKeyboardComponent@11-66` | KEEP · 1 | P0 · faible | 1 / 1 / 0 | — |
| `Fc13a9a452e` | `W/components/admin-pilotage/pilotage-guides.ts` | module `PILOTAGE_GUIDE@3-14` | KEEP · 1 | P0 · faible | 2 / 1 / 0 | — |
| `Ff3d18c84a4` | `W/models/admin-campaigns-navigation.ts` | contrat `adminCampaignsReturnContext@42-66` | KEEP · 1 | P0 · faible | 5 / 0 / 1 | — |
| `F4d06be803d` | `W/models/admin-work-queue-navigation.ts` | contrat `workQueueReturn@7-25` | KEEP · 1 | P0 · faible | 6 / 1 / 0 | — |
| `F0c193030bc` | `W/pages/admin-attention-page/admin-attention-page.component.css` | CSS | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `F63d61abb53` | `W/pages/admin-attention-page/admin-attention-page.component.ts` | page `AdminAttentionPageComponent@7-31` | KEEP · 1 | P0 · forte | 1 / 7 / 0 | — |
| `F28a01686e8` | `W/pages/admin-campaigns-page/admin-campaigns-controller.ts` | module `groupCampaignRows@24-40` | KEEP · 1 | P0 · faible | 2 / 1 / 1 | — |
| `F0658864ae7` | `W/pages/admin-campaigns-page/admin-campaigns-page.component.css` | CSS | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fed73e25b39` | `W/pages/admin-campaigns-page/admin-campaigns-page.component.html` | HTML | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `F45aab31a7b` | `W/pages/admin-campaigns-page/admin-campaigns-page.component.ts` | page `AdminCampaignsPageComponent@60-471` | KEEP · 1 | P0 · forte | 1 / 22 / 0 | J05 J12 |
| `F18a64be9c4` | `W/pages/admin-pilotage-page/admin-pilotage-page.component.css` | CSS | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `F53d1694de1` | `W/pages/admin-pilotage-page/admin-pilotage-page.component.html` | HTML | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fc2359fa3db` | `W/pages/admin-pilotage-page/admin-pilotage-page.component.ts` | page `AdminPilotagePageComponent@110-1367` | KEEP · 1 | P0 · forte | 1 / 41 / 0 | J09 J10 |
| `Fd5dfd0024a` | `W/pages/admin-pilotage-page/admin-pilotage-presentation.ts` | module `pilotageErrorLabel@63-79` | KEEP · 1 | P0 · faible | 1 / 2 / 0 | — |
| `F23f3ec61fe` | `W/pages/admin-pilotage-page/admin-pilotage-read.controller.ts` | module `AdminPilotageReadController@34-403` | KEEP · 1 | P0 · faible | 2 / 5 / 1 | — |
| `Fb96769a033` | `W/pages/admin-pilotage-page/admin-pilotage-session.ts` | module `AdminPilotageSession@9-92` | KEEP · 1 | P0 · faible | 1 / 0 / 0 | — |
| `Fad212ec046` | `W/pages/admin-pilotage-page/admin-pilotage-sponsor-approval.controller.ts` | module `AdminPilotageSponsorApprovalController@22-82` | KEEP · 1 | P0 · faible | 1 / 4 / 0 | — |
| `F799db202dc` | `W/pages/admin-pilotage-page/pilot-dossier-media.component.ts` | Component `PilotDossierMediaComponent@30-327` | KEEP · 1 | P0 · faible | 1 / 10 / 0 | — |
| `Fb8ef8e5e59` | `W/pages/admin-pilotage-page/pilotage-controller-actions.ts` | module `pilotageControllerActions@28-134` | KEEP · 1 | P0 · faible | 2 / 3 / 1 | — |
| `F93b78e4eb6` | `W/services/admin-campaigns-store.service.ts` | Injectable `AdminCampaignsStore@29-241` | KEEP · 1 | P0 · forte | 3 / 5 / 1 | — |
| `Fd0ad5f5576` | `W/services/admin-campaigns.store.ts` | store `adminCampaignsFeature@98-178` | KEEP · 1 | P0 · forte | 3 / 1 / 1 | — |
| `F5051fd0f1f` | `W/services/admin-pilotage-command-workflow.ts` | module `AdminPilotageCommandWorkflow@36-196` | KEEP · 1 | P0 · faible | 3 / 1 / 1 | — |
| `F28d2ca5bcc` | `W/services/admin-work-queue-refresh.service.ts` | Injectable `AdminWorkQueueRefreshService@20-161` | KEEP · 1 | P0 · faible | 3 / 3 / 0 | — |
| `Fd25186943b` | `W/services/funding-admin-campaigns.client.ts` | client `FundingAdminCampaignsClient@12-53` | KEEP · 1 | P0 · faible | 2 / 2 / 1 | J12 |
| `F9d0b294c7f` | `W/services/funding-admin-pilotage.client.ts` | client `FundingAdminPilotageClient@15-119` | KEEP · 1 | P0 · faible | 1 / 3 / 0 | J09 J10 |
| `Fd07e386e86` | `W/services/funding-admin-work-queue.client.ts` | client `FundingAdminWorkQueueClient@14-95` | KEEP · 1 | P0 · faible | 1 / 3 / 0 | — |
| `F29ab9e465c` | `V/assets/i18n/admin-campaigns.en.json` | i18n | KEEP · 1 | P0 · faible | 1 / 0 / 0 | — |
| `Fd008d68f43` | `V/assets/i18n/admin-campaigns.fr-CA.json` | i18n | KEEP · 1 | P0 · faible | 1 / 0 / 0 | — |
| `F3f0fc53bac` | `V/assets/i18n/admin-operational-queue.en.json` | i18n | KEEP · 1 | P0 · faible | 2 / 0 / 1 | — |
| `F3706488ae3` | `V/assets/i18n/admin-operational-queue.fr-CA.json` | i18n | KEEP · 1 | P0 · faible | 2 / 0 / 1 | — |
| `F2f46cbaf3b` | `C/admin-campaigns.ts` | module `AdminCampaignItem@25-61` | KEEP · 1 | P0 · faible | 4 / 5 / 0 | — |
| `Fec97eae2a9` | `C/admin-pilotage.ts` | module `PilotDecision@31-58` | KEEP · 1 | P0 · forte | 1 / 9 / 0 | J09 |
| `Fa203df681d` | `C/admin-responsibility-balance.ts` | module `ResponsibilityBalance@37-58` | KEEP · 1 | P0 · faible | 4 / 5 / 0 | — |
| `F63718911ac` | `C/admin-work-queue.ts` | module `AdminWorkQueueResponse@77-103` | KEEP · 1 | P0 · faible | 5 / 1 / 1 | — |
| `F7ccdace795` | `T/admin-campaigns-client.test.mjs` | test Node `test@7-55` | KEEP · 1 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fe21ecadfe6` | `T/admin-campaigns-controller.test.mjs` | test Node `detailRow@11-48` | KEEP · 1 | P0 · moyenne | 0 / 1 / 0 | — |
| `F59a2f39f67` | `T/admin-campaigns-http.test.mjs` | test Node `fixture@17-64` | KEEP · 1 | P0 · faible | 0 / 3 / 0 | — |
| `Fd201bdeaea` | `T/admin-campaigns-navigation.test.mjs` | test Node `test@64-103` | KEEP · 1 | P0 · faible | 0 / 2 / 0 | — |
| `F29a282d957` | `T/admin-campaigns-store.test.mjs` | test Node `fixture@110-172` | KEEP · 1 | P0 · faible | 0 / 5 / 0 | J05 |
| `Fcff030ab0b` | `T/admin-campaigns.test.mjs` | test Node `source@67-127` | KEEP · 1 | P0 · faible | 0 / 3 / 0 | — |
| `Fcf91ff0454` | `T/admin-controller.test.mjs` | test Node `test@43-66` | KEEP · 1 | P0 · moyenne | 0 / 2 / 0 | — |
| `F90de341e3e` | `T/admin-pilotage-command-policy.test.mjs` | test Node `test@53-106` | KEEP · 1 | P0 · moyenne | 0 / 4 / 0 | J09 |
| `F7b160e7195` | `T/admin-pilotage-command-workflow.test.mjs` | test Node `fixture@35-121` | KEEP · 1 | P0 · moyenne | 0 / 1 / 0 | — |
| `F44f431355d` | `T/admin-pilotage-execution.test.mjs` | test Node `dispatches@60-126` | KEEP · 1 | P0 · moyenne | 0 / 3 / 0 | J10 |
| `F2aadf57929` | `T/admin-pilotage-http.test.mjs` | test Node `fixture@26-129` | KEEP · 1 | P0 · faible | 0 / 5 / 0 | — |
| `Fde5683e0de` | `T/admin-pilotage-read-controller.test.mjs` | test Node `test@466-512` | KEEP · 1 | P0 · moyenne | 0 / 1 / 0 | — |
| `F568a6264ac` | `T/admin-pilotage-read-model.test.mjs` | test Node `fixture@97-200` | KEEP · 1 | P0 · moyenne | 0 / 4 / 0 | — |
| `F5bc9a92580` | `T/admin-pilotage-receipts.test.mjs` | test Node `fixture@20-136` | KEEP · 1 | P0 · faible | 0 / 3 / 0 | J09 |
| `Ff21b19dda3` | `T/admin-responsibility-balance.test.mjs` | test Node `facts@12-103` | KEEP · 1 | P0 · faible | 0 / 2 / 0 | — |
| `F6659d19986` | `T/admin-work-queue-http.test.mjs` | test Node `test@7-365` | KEEP · 1 | P0 · faible | 0 / 0 / 0 | — |
| `F846a23aa05` | `T/admin-work-queue.test.mjs` | test Node `test@216-271` | KEEP · 1 | P0 · moyenne | 0 / 3 / 0 | — |
| `Fa760b20591` | `T/context-controller-actions.test.mjs` | test Node `test@130-178` | KEEP · 1 | P0 · moyenne | 0 / 1 / 0 | — |
| `F7444517a43` | `T/editorial-programme-controller.test.mjs` | test Node `fixture@103-150` | KEEP · 1 | P0 · moyenne | 0 / 2 / 0 | — |
| `F9714d92087` | `T/editorial-rehearsal-controller.test.mjs` | test Node `fixture@61-131` | KEEP · 1 | P0 · moyenne | 0 / 2 / 0 | — |
| `F1e9c2d32a1` | `T/identity/admin-campaigns-journey.spec.ts` | Playwright `test@61-304` | KEEP · 1 | P0 · faible | 0 / 5 / 0 | J09 |
| `Fcd70ae6d7b` | `T/identity/pilotage-moderation-journey.spec.ts` | Playwright `test@132-349` | KEEP · 1 | P0 · faible | 0 / 4 / 0 | — |
| `F8ef857a6fe` | `T/integration/admin-campaigns.integration.mjs` | intégration `test@95-447` | KEEP · 1 | P0 · faible | 0 / 13 / 0 | — |
| `F2934513d13` | `T/integration/admin-pilotage.integration.mjs` | intégration `test@16-701` | KEEP · 1 | P0 · faible | 0 / 4 / 0 | — |
| `Ff9dfd91b59` | `T/integration/admin-responsibility-balance.integration.mjs` | intégration `test@22-435` | KEEP · 1 | P0 · faible | 0 / 13 / 0 | — |
| `Fe0ab30bca2` | `T/integration/admin-work-queue-currencies.integration.mjs` | intégration `test@11-86` | KEEP · 1 | P0 · faible | 0 / 3 / 0 | — |
| `Fbca88b0957` | `T/integration/admin-work-queue.integration.mjs` | intégration `test@124-441` | KEEP · 1 | P0 · faible | 0 / 6 / 0 | — |
| `Fe3e440e22d` | `T/integration/operational-priority.integration.mjs` | intégration `test@8-150` | KEEP · 1 | P0 · faible | 0 / 4 / 0 | — |
| `F05b44b2889` | `T/operational-priority.test.mjs` | test Node `fixture@63-126` | KEEP · 1 | P0 · faible | 0 / 7 / 0 | — |
| `F96e806a7c2` | `T/playwright/admin-attention.spec.ts` | Playwright `test@587-763` | KEEP · 1 | P0 · faible | 0 / 4 / 0 | J09 |
| `Fc670ef6aea` | `T/playwright/admin-campaigns.spec.ts` | Playwright `test@634-855` | KEEP · 1 | P0 · faible | 0 / 3 / 0 | — |
| `Feddc5dbece` | `T/playwright/admin-pilotage-acceptance.spec.ts` | Playwright `test@24-243` | KEEP · 1 | P0 · faible | 0 / 5 / 0 | — |
| `F2d3fab982c` | `T/playwright/admin-pilotage.spec.ts` | Playwright `fixtures@2627-2868` | KEEP · 1 | P0 · moyenne | 0 / 7 / 0 | — |
| `Fbfa776d10b` | `T/playwright/admin-preparation-receipts.spec.ts` | Playwright `fixture@120-322` | KEEP · 1 | P0 · moyenne | 0 / 6 / 0 | — |
| `F8ea97d1912` | `T/playwright/support/pilotage-workspace.ts` | support test `openInterventionQueue@17-33` | KEEP · 1 | P0 · faible | 10 / 1 / 0 | — |

### P05 · Rapports (15)

Composer transparence interne et indicateurs. Lecture privée, export selon contrat.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `F90cd8b0a05` | `W/pages/admin-transparency-page/admin-transparency-allocations.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F28f0e425c7` | `W/pages/admin-transparency-page/admin-transparency-allocations.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff0d1c7fc22` | `W/pages/admin-transparency-page/admin-transparency-allocations.component.ts` | Component `AdminTransparencyAllocationsComponent@12-33` | KEEP · 3 | P0 · faible | 1 / 7 / 0 | — |
| `F373386d197` | `W/pages/admin-transparency-page/admin-transparency-page.component.css` | CSS | KEEP · 3 | P1 · moyenne | 1 / 0 / 0 | — |
| `F9ad68dec03` | `W/pages/admin-transparency-page/admin-transparency-page.component.html` | HTML | KEEP · 3 | P1 · moyenne | 1 / 0 / 0 | — |
| `F2829c9c414` | `W/pages/admin-transparency-page/admin-transparency-page.component.ts` | page `AdminTransparencyPageComponent@27-125` | MERGE · 3 | P1 · forte | 1 / 14 / 0 | J14 |
| `F20ae88190c` | `W/pages/admin-transparency-page/admin-transparency-panels.css` | CSS | KEEP · 3 | P1 · moyenne | 2 / 0 / 0 | — |
| `Fa76dba614e` | `W/pages/admin-transparency-page/admin-transparency-presentation.models.ts` | contrat `AdminTransparencyMoneyFormatter@1-4` | KEEP · 3 | P1 · faible | 4 / 0 / 0 | — |
| `F15d2aa0add` | `W/pages/admin-transparency-page/admin-transparency-snapshot.component.css` | CSS | KEEP · 3 | P1 · moyenne | 1 / 0 / 0 | — |
| `F0111b77128` | `W/pages/admin-transparency-page/admin-transparency-snapshot.component.html` | HTML | KEEP · 3 | P1 · moyenne | 1 / 0 / 0 | — |
| `F57ddfdc144` | `W/pages/admin-transparency-page/admin-transparency-snapshot.component.ts` | Component `AdminTransparencySnapshotComponent@11-30` | KEEP · 3 | P1 · faible | 1 / 7 / 0 | — |
| `F8e9c14e10d` | `W/pages/admin-transparency-page/admin-transparency-summary.component.css` | CSS | KEEP · 3 | P1 · moyenne | 1 / 0 / 0 | — |
| `F9b40f0b434` | `W/pages/admin-transparency-page/admin-transparency-summary.component.html` | HTML | KEEP · 3 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fff61ed7186` | `W/pages/admin-transparency-page/admin-transparency-summary.component.ts` | Component `AdminTransparencySummaryComponent@8-26` | KEEP · 3 | P1 · faible | 1 / 6 / 0 | — |
| `F122ecace47` | `T/playwright/admin-transparency-ui.spec.ts` | Playwright `test@431-543` | KEEP · 3 | P1 · faible | 0 / 3 / 0 | — |

### P06 · Dossiers (581)

Rassembler fiche, accord, médias, suivi et preuve. Droits par action, historique et remboursement réservés au propriétaire.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `F6a15f1127e` | `apps/funding-api/migrations/003_add_sponsorship_details.sql` | SQL `idx_fund_contributions_sponsor_submitted_at@10` | KEEP · 3 | P0 · faible | 1 / 0 / 1 | — |
| `F669e77543e` | `apps/funding-api/migrations/004_add_sponsorship_review.sql` | SQL `idx_fund_contributions_sponsor_review_status@11` | KEEP · 3 | P0 · faible | 1 / 0 / 1 | — |
| `Fa9ebaa5704` | `apps/funding-api/migrations/005_add_sponsorship_followup_token.sql` | SQL `idx_fund_contributions_followup_token_hash@7` | KEEP · 3 | P0 · faible | 1 / 0 / 1 | — |
| `Fb15eeab827` | `apps/funding-api/migrations/012_create_sponsorship_credit_notes.sql` | SQL `sponsorship_credit_notes@3` | KEEP · 3 | P0 · faible | 1 / 0 / 1 | — |
| `F70bc1e6d52` | `apps/funding-api/migrations/017_create_sponsor_media_assets.sql` | SQL `sponsor_media_assets@1` | KEEP · 3 | P0 · faible | 1 / 0 / 1 | — |
| `F0ed5ef1968` | `apps/funding-api/migrations/019_create_sponsorship_access_and_drafts.sql` | SQL `sponsorship_access_tokens@2` | KEEP · 3 | P0 · faible | 1 / 0 / 1 | — |
| `Fa72cb2c989` | `apps/funding-api/migrations/032_keep_approved_sponsor_media_private.sql` | SQL | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `F6fd2e84030` | `apps/funding-api/migrations/034_create_sponsorship_moderation.sql` | SQL `moderation_policies@2` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `F6fe582348e` | `apps/funding-api/migrations/035_create_moderation_corrections_and_charter_acceptances.sql` | SQL `moderation_corrections@1` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `Fc80e586f33` | `apps/funding-api/migrations/036_complete_moderation_content_evidence.sql` | SQL | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `F95159bd168` | `apps/funding-api/migrations/037_create_moderation_governance.sql` | SQL `moderation_remote_removals@1` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `Fd582fb3cac` | `apps/funding-api/migrations/038_preserve_existing_public_moderation_visibility.sql` | SQL `moderation_legacy_visibility@2` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `Fb1c3acb00b` | `apps/funding-api/migrations/039_protect_moderation_policy_versions.sql` | SQL | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `Fe39f008cc3` | `apps/funding-api/migrations/041_sponsorship_commitments.sql` | SQL `sponsorship_offers@2` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `Fa4fe95fed8` | `apps/funding-api/migrations/043_sponsorship_fulfilment_evidence.sql` | SQL `sponsorship_obligation_reservations@6` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `F28ee08568b` | `apps/funding-api/migrations/044_sponsor_media_usage.sql` | SQL `sponsor_media_preferences@12` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `F5c868d83f4` | `apps/funding-api/migrations/046_obligation_reservation_release.sql` | SQL | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `F97ec2e5537` | `apps/funding-api/migrations/050_private_visual_moderation_projection.sql` | SQL | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `F95cc3aae1c` | `apps/funding-api/migrations/051_sponsorship_obligation_timing.sql` | SQL `sponsorship_obligation_timing@2` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `F2c47dcc197` | `apps/funding-api/migrations/052_sponsorship_historical_evidence_reviews.sql` | SQL `sponsorship_historical_evidence_reviews@3` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `F9eb51336e7` | `apps/funding-api/migrations/054_sponsorship_public_visibility_observations.sql` | SQL `sponsorship_public_visibility_observations@2` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `Ffd6770409b` | `apps/funding-api/migrations/060_sponsor_media_workspace.sql` | SQL `sponsor_media_workspaces@2` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `Ffe834f8d15` | `apps/funding-api/migrations/061_sponsor_media_analysis.sql` | SQL `sponsor_media_analysis_runs@2` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `F5d4f6209a0` | `apps/funding-api/migrations/062_create_sponsorship_information_request_receipts.sql` | SQL `sponsorship_information_request_receipts@1` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `F731b69caf2` | `apps/funding-api/migrations/067_documented_sponsorship_consent.sql` | SQL `admin_sponsorship_consent_records@3` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `F5307e462bf` | `apps/funding-api/migrations/070_sponsor_media_terms_acceptance.sql` | SQL `sponsor_media_terms_acceptances@5` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `Ff842b8a310` | `apps/funding-api/migrations/071_sponsorship_website_refresh_commands.sql` | SQL `sponsorship_website_refresh_commands@3` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `F6884dc1367` | `apps/funding-api/migrations/087_sponsor_organizations.sql` | SQL `sponsor_organization_access@2` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `F91fcfbe72b` | `A/admin-sponsorship-access.http.ts` | HTTP `createAdminSponsorshipAccessHttpHandler@40-124` | KEEP · 3 | P0 · forte | 2 / 3 / 1 | — |
| `Fd15e467657` | `A/admin-sponsorship-consent-policy.ts` | module `parseSponsorshipConsent@33-88` | KEEP · 3 | P0 · faible | 4 / 2 / 1 | — |
| `Fae7844da53` | `A/admin-sponsorship-consent.http.ts` | HTTP `createAdminSponsorshipConsentHttpHandler@28-110` | KEEP · 3 | P0 · forte | 2 / 4 / 1 | — |
| `F3b5d212042` | `A/admin-sponsorship-consent.service.ts` | service `AdminSponsorshipConsentService@89-299` | KEEP · 3 | P0 · faible | 4 / 6 / 2 | — |
| `F8ecfcb3e53` | `A/admin-sponsorship-decision-contracts.ts` | contrat `AdminSponsorshipMutationDecisionDependencies@43-60` | KEEP · 3 | P0 · faible | 5 / 6 / 0 | — |
| `F48468707ac` | `A/admin-sponsorship-decisions.http.ts` | HTTP `createAdminSponsorshipDecisionsHttpHandler@14-27` | KEEP · 3 | P0 · faible | 2 / 5 / 1 | — |
| `F90e2735533` | `A/admin-sponsorship-details.service.ts` | service `updateAdminSponsorshipDetails@78-173` | KEEP · 3 | P0 · faible | 6 / 4 / 4 | — |
| `Ff47dea90ad` | `A/admin-sponsorship-logo.http.ts` | HTTP `createAdminSponsorshipLogoHttpHandler@82-423` | KEEP · 3 | P0 · forte | 3 / 8 / 1 | — |
| `Fe84c1aad57` | `A/admin-sponsorship-media.http.ts` | HTTP `createAdminSponsorshipMediaHttpHandler@89-581` | KEEP · 3 | P0 · forte | 4 / 9 / 2 | — |
| `Fc0adad1081` | `A/admin-sponsorship-publication.http.ts` | HTTP `createAdminSponsorshipPublicationHttpHandler@30-263` | KEEP · 3 | P0 · forte | 1 / 4 / 0 | — |
| `F65db2052f3` | `A/admin-sponsorship-records.http.ts` | HTTP `createAdminSponsorshipRecordsHttpHandler@96-462` | KEEP · 3 | P0 · forte | 2 / 7 / 1 | J02 J06 J12 |
| `Fa8a966bf78` | `A/admin-sponsorship-refund.http.ts` | HTTP `createAdminSponsorshipRefundHttpHandler@114-580` | KEEP · 3 | P0 · forte | 4 / 8 / 2 | J13 |
| `F850e8f91b1` | `A/admin-sponsorship-review.http.ts` | HTTP `createAdminSponsorshipReviewHttpHandler@33-326` | KEEP · 3 | P0 · forte | 1 / 4 / 0 | — |
| `F35ce75103e` | `A/admin-sponsorship-website-visibility.http.ts` | HTTP `createAdminSponsorshipWebsiteVisibilityHttpHandler@11-99` | KEEP · 3 | P0 · forte | 1 / 3 / 0 | J10 |
| `F34c4a74c4c` | `A/business-helpers/media-exposure.ts` | module `createMediaExposureHelpers@17-148` | KEEP · 3 | P0 · faible | 7 / 6 / 4 | — |
| `F5910940c0d` | `A/http-composition/admin-sponsorship-media-composition.ts` | module `createAdminSponsorshipMediaComposition@49-228` | KEEP · 3 | P0 · faible | 1 / 19 / 0 | — |
| `Ffe761bb54e` | `A/moderation-legacy.ts` | module `approveModeratedSubject@38-50` | KEEP · 3 | P0 · faible | 5 / 4 / 1 | — |
| `Fda5fab38a3` | `A/moderation/admin-http.ts` | module `createAdminModerationHttpHandler@54-318` | KEEP · 3 | P0 · forte | 2 / 14 / 1 | — |
| `F7565800eb9` | `A/moderation/assignment.ts` | module `assignModerationCase@12-69` | KEEP · 3 | P0 · faible | 2 / 4 / 1 | — |
| `Ffb6d6e8940` | `A/moderation/assistance.ts` | module `isSafeModerationLinkDestination@56-127` | KEEP · 3 | P0 · faible | 2 / 2 / 1 | — |
| `F6dc5f8b6d2` | `A/moderation/charter.ts` | module `getSponsorshipCharterReviewPreview@93-131` | KEEP · 3 | P0 · faible | 7 / 3 / 3 | — |
| `Fa5d2161f07` | `A/moderation/content.ts` | module `getModerationContent@46-135` | KEEP · 3 | P0 · faible | 23 / 2 / 2 | — |
| `F655896d3c5` | `A/moderation/decision-commands.ts` | module `recordModerationDecision@26-168` | KEEP · 3 | P0 · faible | 2 / 6 / 1 | — |
| `Fc6ac3905ed` | `A/moderation/decision-queries.ts` | module `assertModerationApproved@29-67` | KEEP · 3 | P0 · faible | 2 / 4 / 0 | — |
| `F6e8e674949` | `A/moderation/decision-records.ts` | module `mapModerationDecision@35-58` | KEEP · 3 | P0 · faible | 4 / 2 / 0 | — |
| `Facc8f5d8fd` | `A/moderation/decision-restrictions.ts` | module `applyRestriction@12-60` | KEEP · 3 | P0 · faible | 2 / 4 / 0 | — |
| `F471fc7412d` | `A/moderation/followup.ts` | module `submitSponsorshipCorrection@250-392` | KEEP · 3 | P0 · faible | 2 / 11 / 1 | — |
| `Fb822b25bad` | `A/moderation/governance.ts` | module `moderationMetrics@6-60` | KEEP · 3 | P0 · faible | 6 / 2 / 2 | — |
| `Ff7cf0a5183` | `A/moderation/independent-review.ts` | module `confirmModerationDecision@18-116` | KEEP · 3 | P0 · faible | 1 / 7 / 0 | — |
| `Fc886729b00` | `A/moderation/notifications.ts` | module `renderModerationNotification@8-47` | KEEP · 3 | P0 · faible | 5 / 3 / 2 | — |
| `F8eb9f1fb2d` | `A/moderation/policy.ts` | module `moderationApprovedSql@12-26` | KEEP · 3 | P0 · faible | 51 / 0 / 3 | — |
| `Fe0e0120788` | `A/moderation/reads.ts` | module `listAdminModerationDecisions@24-41` | KEEP · 3 | P0 · faible | 1 / 1 / 0 | — |
| `F769d0adc5e` | `A/moderation/reconsiderations.ts` | module `resolveModerationReconsideration@31-113` | KEEP · 3 | P0 · faible | 3 / 6 / 2 | — |
| `Fbf1e430c5d` | `A/moderation/repository.ts` | module | KEEP · 3 | P0 · faible | 24 / 5 / 10 | — |
| `Fa3293f71b3` | `A/publication-automation/moderation.ts` | module `assertDeliveryModeration@10-63` | KEEP · 3 | P0 · faible | 4 / 6 / 1 | — |
| `F6dd44791a0` | `A/sponsor-image.service.ts` | service `processSponsorImage@43-88` | KEEP · 3 | P0 · faible | 7 / 1 / 1 | — |
| `F6381bd34d0` | `A/sponsor-logo-upload.ts` | module `detectSponsorLogoFileType@20-50` | KEEP · 3 | P0 · faible | 5 / 1 / 2 | — |
| `F4ef6a30b8a` | `A/sponsor-media-analysis.http.ts` | HTTP `createSponsorMediaAnalysisHttpHandler@30-134` | KEEP · 3 | P0 · forte | 2 / 4 / 1 | — |
| `Fd2a2e9caac` | `A/sponsor-media-analysis/cohere-queue.ts` | module `withCohereQueue@102-138` | KEEP · 3 | P0 · faible | 3 / 7 / 2 | — |
| `Fe581692cbb` | `A/sponsor-media-analysis/cohere.ts` | module `cohereAltAdapter@10-103` | KEEP · 3 | P0 · faible | 2 / 3 / 1 | — |
| `Fc4b5d2d8c8` | `A/sponsor-media-analysis/commands.ts` | module `executeAnalysisCommand@127-190` | KEEP · 3 | P0 · faible | 1 / 5 / 0 | — |
| `Fef038c7791` | `A/sponsor-media-analysis/projection.ts` | module `projectAnalysis@26-82` | KEEP · 3 | P0 · faible | 2 / 3 / 0 | — |
| `F58d1a417bf` | `A/sponsor-media-analysis/review.ts` | module `reviewAnalysisRun@14-117` | KEEP · 3 | P0 · faible | 1 / 4 / 0 | — |
| `Fffd6bef12a` | `A/sponsor-media-analysis/service.ts` | module `SponsorMediaAnalysisService@29-88` | KEEP · 3 | P0 · faible | 5 / 11 / 2 | — |
| `F5357551ca6` | `A/sponsor-media-analysis/shared.ts` | module `mediaAnalysisAudit@25-43` | KEEP · 3 | P0 · faible | 9 / 2 / 0 | — |
| `F0e6155d037` | `A/sponsor-media-analysis/start.ts` | module `startAnalysisRun@8-91` | KEEP · 3 | P0 · faible | 2 / 2 / 0 | — |
| `F0e504a48a2` | `A/sponsor-media-analysis/worker.ts` | worker `tickSponsorMediaAnalysis@124-261` | KEEP · 3 | P0 · faible | 4 / 4 / 1 | — |
| `F2c654889a0` | `A/sponsor-media-limits.ts` | module `loadSponsorMediaLimits@5-24` | KEEP · 3 | P0 · faible | 7 / 0 / 4 | — |
| `Fdaaccac07b` | `A/sponsor-media-storage.ts` | module `createSponsorLogoStorage@27-37` | KEEP · 3 | P0 · faible | 31 / 5 / 4 | — |
| `F66bc9f8208` | `A/sponsor-media-thumbnail.ts` | module `sponsorMediaThumbnail@6-22` | KEEP · 3 | P0 · faible | 2 / 0 / 1 | — |
| `F0482d66286` | `A/sponsor-media-upload.http.ts` | HTTP `createSponsorMediaUploadHttpHandler@30-139` | KEEP · 3 | P0 · forte | 2 / 4 / 1 | — |
| `F397c69d68f` | `A/sponsor-media-upload.service.ts` | service `SponsorMediaUploadService@33-213` | KEEP · 3 | P0 · faible | 6 / 12 / 3 | — |
| `Fc50f5c99dd` | `A/sponsor-media-upload/request.ts` | module `normalizeUploadInput@48-75` | KEEP · 3 | P0 · faible | 4 / 2 / 0 | — |
| `F960f0a0f3c` | `A/sponsor-media-upload/storage.ts` | module `cleanupReplacedUpload@55-102` | KEEP · 3 | P0 · faible | 1 / 5 / 0 | — |
| `Fe12692a67e` | `A/sponsor-media-usage.http.ts` | HTTP `createSponsorMediaUsageHttpHandler@57-277` | KEEP · 3 | P0 · forte | 2 / 8 / 0 | — |
| `F157953e992` | `A/sponsor-media-usage.repository.ts` | repository | KEEP · 3 | P0 · faible | 12 / 1 / 8 | — |
| `F945e34046a` | `A/sponsor-media-workspace/approve-all.ts` | module `SponsorMediaApproveAllService@222-907` | KEEP · 3 | P0 · faible | 3 / 10 / 2 | — |
| `F8733c1821f` | `A/sponsor-media-workspace/cleanup.ts` | module `SponsorMediaCleanupWorker@10-89` | KEEP · 3 | P0 · faible | 1 / 4 / 0 | — |
| `F45213d8198` | `A/sponsor-media-workspace/export.ts` | module `SponsorMediaExportService@55-134` | KEEP · 3 | P0 · forte | 3 / 8 / 2 | — |
| `Ff2cee7515e` | `A/sponsor-media-workspace/history.ts` | module `readMediaHistory@23-132` | KEEP · 3 | P0 · faible | 2 / 0 / 1 | — |
| `F2905704f58` | `A/sponsor-media-workspace/http.ts` | module `createSponsorMediaWorkspaceHttpHandler@78-201` | KEEP · 3 | P0 · forte | 4 / 7 / 3 | — |
| `F0de164f4b5` | `A/sponsor-media-workspace/plan-manifest.ts` | module `preparePlanManifest@42-240` | KEEP · 3 | P0 · faible | 3 / 5 / 0 | — |
| `F9d0683f4a5` | `A/sponsor-media-workspace/plan-mutations.ts` | module `applyPlanMutations@20-187` | KEEP · 3 | P0 · faible | 2 / 5 / 0 | — |
| `F8c49eac0dc` | `A/sponsor-media-workspace/plans.ts` | module `executeBatch@126-242` | KEEP · 3 | P0 · faible | 2 / 9 / 1 | — |
| `F146708d0a2` | `A/sponsor-media-workspace/policy.ts` | module `validatePlan@113-183` | KEEP · 3 | P0 · faible | 17 / 2 / 2 | — |
| `F6363d3bb74` | `A/sponsor-media-workspace/preparation.ts` | module `readMediaPreparation@126-173` | KEEP · 3 | P0 · faible | 5 / 2 / 1 | — |
| `F2e5a3b390e` | `A/sponsor-media-workspace/read.ts` | module `readWorkspace@17-123` | KEEP · 3 | P0 · faible | 4 / 6 / 0 | — |
| `Fae9063f514` | `A/sponsor-media-workspace/rules.ts` | module `setRules@24-91` | KEEP · 3 | P0 · faible | 1 / 4 / 0 | — |
| `F2e8626d650` | `A/sponsor-media-workspace/service.ts` | module `SponsorMediaWorkspaceService@26-150` | KEEP · 3 | P0 · faible | 12 / 10 / 7 | — |
| `F608698dbf0` | `A/sponsor-media-workspace/source-attestation.ts` | module `attestMediaSources@14-68` | KEEP · 3 | P0 · faible | 6 / 1 / 1 | — |
| `Fb34fee127b` | `A/sponsor-media.repository.ts` | repository | KEEP · 3 | P0 · faible | 29 / 4 / 18 | — |
| `F1438ea9c07` | `A/sponsor-media/followup-upload-receipt.ts` | module `readSponsorMediaFollowupUploadReceipt@7-33` | KEEP · 3 | P0 · faible | 3 / 2 / 2 | — |
| `F50f4f0f640` | `A/sponsor-media/local-storage.ts` | module `LocalSponsorMediaStorage@76-169` | KEEP · 3 | P0 · faible | 2 / 2 / 1 | — |
| `Fe8d1d54352` | `A/sponsor-media/organize.ts` | module `organizeSponsorMedia@19-99` | KEEP · 3 | P0 · faible | 2 / 7 / 1 | — |
| `Ffa479f0f75` | `A/sponsor-media/persistence-contracts.ts` | contrat `SponsorMediaAssetRow@8-36` | KEEP · 3 | P0 · faible | 7 / 5 / 0 | — |
| `F5fc4ad186d` | `A/sponsor-media/persistence-error.ts` | module `SponsorMediaPersistenceError@2-10` | KEEP · 3 | P0 · faible | 3 / 0 / 0 | — |
| `F05b736ed9a` | `A/sponsor-media/persistence-mappers.ts` | module `mapAsset@12-34` | KEEP · 3 | P0 · faible | 5 / 5 / 0 | — |
| `F696babf768` | `A/sponsor-media/persistence-queries.ts` | module `selectAssetColumns@7-33` | KEEP · 3 | P0 · faible | 5 / 2 / 0 | — |
| `Fd887d182dd` | `A/sponsor-media/persistence-read.ts` | module `listPublicSponsorMediaByContributionIds@95-146` | KEEP · 3 | P0 · faible | 3 / 8 / 0 | — |
| `F51276e9fc7` | `A/sponsor-media/persistence-write.ts` | module `createSponsorMediaAsset@66-344` | KEEP · 3 | P0 · faible | 5 / 13 / 2 | — |
| `Fc4b696810c` | `A/sponsor-media/public-url.ts` | module `sponsorMediaPublicUrl@2-3` | KEEP · 3 | P0 · faible | 6 / 0 / 0 | — |
| `F946b01d68c` | `A/sponsor-media/s3-response.ts` | module `responseBodyToBuffer@26-47` | KEEP · 3 | P0 · faible | 2 / 0 / 1 | — |
| `F9a9fd3a4f5` | `A/sponsor-media/s3-storage.ts` | module `OvhS3SponsorMediaStorage@147-306` | KEEP · 3 | P0 · faible | 2 / 3 / 1 | — |
| `F4686f14b0e` | `A/sponsor-media/storage-contracts.ts` | contrat `SponsorMediaStorage@33-43` | KEEP · 3 | P0 · faible | 5 / 0 / 0 | — |
| `Fbc6c8e8813` | `A/sponsor-media/storage-policy.ts` | module `normalizeDriver@5-20` | KEEP · 3 | P0 · faible | 3 / 1 / 0 | — |
| `Fb9ed68a919` | `A/sponsor-media/terms-acceptance.ts` | module `recordSponsorMediaTermsAcceptance@12-55` | KEEP · 3 | P0 · faible | 2 / 1 / 0 | — |
| `Ffdcc4bef26` | `A/sponsor-media/usage-persistence.ts` | module `updateSponsorMediaUsage@164-278` | KEEP · 3 | P0 · faible | 1 / 9 / 0 | — |
| `F91025f0796` | `A/sponsor-media/usage-policy.ts` | module `confirmedMediaUsageSql@7-18` | KEEP · 3 | P0 · faible | 6 / 1 / 0 | — |
| `F5e34ec3078` | `A/sponsor-organizations/access.ts` | module `requestOrganizationAccess@17-70` | KEEP · 3 | P0 · faible | 2 / 7 / 1 | — |
| `F2915c92424` | `A/sponsor-organizations/identity.ts` | module `link@68-122` | KEEP · 3 | P0 · faible | 4 / 6 / 1 | — |
| `Fbaaa212e1a` | `A/sponsor-organizations/library.ts` | module `find@17-50` | KEEP · 3 | P0 · faible | 2 / 5 / 1 | — |
| `Fee698d436b` | `A/sponsorship-access.service.ts` | service `issueSponsorshipAccess@260-328` | KEEP · 3 | P0 · faible | 14 / 8 / 6 | — |
| `F6c9a0aa2e2` | `A/sponsorship-admin-presentation.ts` | module `sponsorshipAdminUrl@7-13` | KEEP · 3 | P0 · faible | 17 / 2 / 1 | — |
| `Fdedff5d0a4` | `A/sponsorship-admin-read.repository.ts` | repository `listAdminSponsorships@347-516` | KEEP · 3 | P0 · faible | 3 / 5 / 1 | — |
| `Fc517585722` | `A/sponsorship-benefits.ts` | module `formatRecordedSponsorshipBenefits@29-50` | KEEP · 3 | P0 · faible | 5 / 1 / 3 | — |
| `Fa7c459b396` | `A/sponsorship-commitments.repository.ts` | repository | KEEP · 3 | P0 · faible | 24 / 4 / 7 | — |
| `Fb58b02a83f` | `A/sponsorship-commitments/adjustments.ts` | module `adjustSponsorshipObligation@23-168` | KEEP · 3 | P0 · faible | 1 / 7 / 0 | J05 |
| `Fc53019a4df` | `A/sponsorship-commitments/admin-http.ts` | module `createSponsorshipCommitmentsHttpHandler@34-189` | KEEP · 3 | P0 · forte | 4 / 8 / 2 | J05 |
| `F75a39659db` | `A/sponsorship-commitments/adoption.ts` | module `previewSponsorshipCommitmentAdoption@19-68` | KEEP · 3 | P0 · faible | 3 / 3 / 2 | — |
| `Fd81a520213` | `A/sponsorship-commitments/change-support.ts` | module `validateCommand@22-58` | KEEP · 3 | P0 · faible | 7 / 2 / 1 | — |
| `F441e08d702` | `A/sponsorship-commitments/changes.ts` | module | KEEP · 3 | P0 · faible | 19 / 3 / 15 | — |
| `F6048d779a2` | `A/sponsorship-commitments/historical-audit-projection.ts` | module `projectionSql@3-75` | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `Faecbf68351` | `A/sponsorship-commitments/historical-audit.ts` | module `reviewSponsorshipHistoricalEvidence@163-290` | KEEP · 3 | P0 · faible | 2 / 5 / 1 | — |
| `Fe058e6bb9a` | `A/sponsorship-commitments/notifications.ts` | module `enqueueSponsorshipObligationNotification@28-135` | KEEP · 3 | P0 · faible | 3 / 3 / 0 | — |
| `F98ea93c672` | `A/sponsorship-commitments/offers.ts` | module `recordCheckoutSponsorshipOffer@81-105` | KEEP · 3 | P0 · faible | 15 / 4 / 11 | J02 |
| `F6be931d410` | `A/sponsorship-commitments/projection.ts` | module `sponsorshipCommitmentProjectionSql@4-18` | KEEP · 3 | P0 · faible | 2 / 1 / 0 | — |
| `Fb0da503912` | `A/sponsorship-commitments/qualification.ts` | module `qualifySponsorshipCommitment@25-137` | KEEP · 3 | P0 · faible | 5 / 5 / 3 | J05 |
| `F40f6e9b4d0` | `A/sponsorship-commitments/repository.ts` | module `activateSponsorshipCommitments@149-238` | KEEP · 3 | P0 · faible | 15 / 7 / 11 | — |
| `Fce8dcc66b6` | `A/sponsorship-decisions.repository.ts` | repository `updateSponsorshipPublication@281-467` | KEEP · 3 | P0 · faible | 5 / 9 / 2 | — |
| `Fdaa6e944d9` | `A/sponsorship-fulfilment.repository.ts` | repository | KEEP · 3 | P0 · faible | 23 / 3 / 10 | — |
| `Ff5df6ce49d` | `A/sponsorship-fulfilment/evidence-write.ts` | module `fulfil@32-121` | KEEP · 3 | P0 · faible | 4 / 4 / 2 | J12 |
| `F0c705fb8aa` | `A/sponsorship-fulfilment/evidence.ts` | module `recordSocialFulfilment@19-53` | KEEP · 3 | P0 · faible | 1 / 7 / 0 | J12 |
| `F414e46cb9c` | `A/sponsorship-fulfilment/obligations.ts` | module `currentObligations@26-102` | KEEP · 3 | P0 · faible | 2 / 7 / 0 | — |
| `F7ccf2c4bb8` | `A/sponsorship-fulfilment/website-evidence.ts` | module `recordWebsiteFulfilment@327-474` | KEEP · 3 | P0 · faible | 2 / 8 / 0 | J12 |
| `F9bdcd987ef` | `A/sponsorship-golden-path.service.ts` | service `loadSponsorshipGoldenPathOnClient@34-139` | KEEP · 3 | P0 · faible | 4 / 9 / 3 | — |
| `F6a55e6e4f6` | `A/sponsorship-information-receipts.repository.ts` | repository `readSponsorshipInformationRequestReceipt@10-53` | KEEP · 3 | P0 · faible | 5 / 1 / 3 | — |
| `Fe7af540675` | `A/sponsorship-information.service.ts` | service `requestSponsorshipInformation@137-348` | KEEP · 3 | P0 · faible | 9 / 10 / 7 | — |
| `Feaff9dff5c` | `A/sponsorship-interventions.repository.ts` | repository `loadSponsorshipInterventionsReadModel@64-105` | KEEP · 3 | P0 · faible | 1 / 2 / 0 | — |
| `F146710f2d4` | `A/sponsorship-interventions.service.ts` | service `recordSponsorshipIntervention@82-132` | KEEP · 3 | P0 · faible | 7 / 8 / 5 | — |
| `Ff438f8b58b` | `A/sponsorship-media-consent.ts` | module `prepareSponsorshipMediaConsentRequest@61-138` | KEEP · 3 | P0 · faible | 4 / 6 / 1 | — |
| `Ff79beaa2bd` | `A/sponsorship-media-eligibility.ts` | module `SPONSOR_APPROVED_PRESENTATION_SQL@7-14` | KEEP · 3 | P0 · faible | 2 / 1 / 1 | — |
| `F98cab6350c` | `A/sponsorship-media-policy.ts` | module `summarizeSponsorshipMedia@12-36` | KEEP · 3 | P0 · faible | 2 / 1 / 0 | — |
| `Fa105d2ee99` | `A/sponsorship-obligation-timing.read.ts` | module | KEEP · 3 | P0 · faible | 4 / 1 / 1 | — |
| `F6948e298f7` | `A/sponsorship-obligation-timing.ts` | module | KEEP · 3 | P0 · faible | 4 / 2 / 3 | — |
| `F1960c785b0` | `A/sponsorship-persistence-helpers.ts` | module `parseSponsorFeedChannels@30-50` | KEEP · 3 | P0 · faible | 6 / 1 / 1 | — |
| `F206d4b6528` | `A/sponsorship-progress-evidence.ts` | module `loadSponsorshipEvidenceFacts@63-91` | KEEP · 3 | P0 · faible | 8 / 2 / 1 | — |
| `F41b302d129` | `A/sponsorship-progress-obligations.ts` | module `projectSponsorshipObligationProgress@57-105` | KEEP · 3 | P0 · faible | 1 / 2 / 0 | — |
| `Febe0f898a1` | `A/sponsorship-progress-workflow.ts` | module `projectSponsorshipPublicationWorkflow@32-217` | KEEP · 3 | P0 · faible | 5 / 3 / 3 | — |
| `F00d2afd382` | `A/sponsorship-progress.repository.ts` | repository `loadSponsorshipProgressFacts@92-206` | KEEP · 3 | P0 · faible | 8 / 9 / 0 | — |
| `F508741e6d7` | `A/sponsorship-progress.service.ts` | service `buildSponsorshipProgress@32-416` | KEEP · 3 | P0 · faible | 13 / 11 / 10 | — |
| `F267ee76a86` | `A/sponsorship-refund-operations.ts` | module `settleSponsorshipRefundOperation@149-274` | KEEP · 3 | P0 · faible | 6 / 2 / 3 | J13 |
| `F9dc3194adf` | `A/sponsorship-refund-progress.ts` | module `projectSponsorshipRefundProgress@27-100` | KEEP · 3 | P0 · faible | 2 / 1 / 0 | — |
| `F29baf3fd17` | `A/sponsorship-refund-workflow.repository.ts` | repository `getSponsorshipRefundTarget@43-111` | KEEP · 3 | P0 · faible | 4 / 3 / 2 | — |
| `F2526df7e9f` | `A/sponsorship-review-policy.ts` | module `canRequestSponsorshipMediaConsent@74-89` | KEEP · 3 | P0 · faible | 16 / 1 / 2 | — |
| `Fb3d18f4526` | `A/sponsorship-timing/admin-http.ts` | module `createSponsorshipTimingHttpHandler@12-84` | KEEP · 3 | P0 · forte | 2 / 7 / 1 | — |
| `F650bb0b324` | `A/sponsorship-timing/commands.ts` | module `executeSponsorshipTimingCommand@127-285` | KEEP · 3 | P0 · faible | 1 / 7 / 0 | — |
| `F6e15b7f148` | `A/sponsorship-timing/read.ts` | module `durationRestartRequiredSql@14-48` | KEEP · 3 | P0 · faible | 3 / 4 / 0 | — |
| `Fd453cdde27` | `A/sponsorship-timing/visibility-config.ts` | module `loadSponsorshipVisibilityConfig@9-70` | KEEP · 3 | P0 · faible | 3 / 0 / 1 | — |
| `Faf5dfde9ed` | `A/sponsorship-timing/visibility-http.ts` | module `createPublicObservationGet@73-191` | KEEP · 3 | P0 · faible | 4 / 1 / 2 | — |
| `Fba670734a9` | `A/sponsorship-timing/visibility-reader.ts` | module `observePublicPresence@90-237` | KEEP · 3 | P0 · faible | 2 / 2 / 1 | — |
| `Fe359cd8267` | `A/sponsorship-timing/visibility-worker.ts` | worker `SponsorshipPublicVisibilityWorker@31-278` | KEEP · 3 | P0 · faible | 4 / 5 / 2 | — |
| `Fd8e5c18464` | `A/sponsorship-website-eligibility.ts` | module `sponsorWebsiteBusinessSql@7-12` | KEEP · 3 | P0 · faible | 9 / 1 / 2 | — |
| `F26fffb2bec` | `A/sponsorship-website-media.ts` | module `readWebsiteMediaSources@45-117` | KEEP · 3 | P0 · faible | 6 / 5 / 2 | — |
| `F8cca2140f1` | `A/sponsorship-website-refresh.repository.ts` | repository `isWebsiteRefreshPassage@71-93` | KEEP · 3 | P0 · faible | 3 / 2 / 0 | — |
| `F89dae421e9` | `A/sponsorship-website.service.ts` | service `setSponsorshipWebsiteVisibility@96-281` | KEEP · 3 | P0 · faible | 16 / 12 / 14 | — |
| `Fab87d77534` | `W/components/admin-golden-path/admin-golden-path.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff501b620d6` | `W/components/admin-golden-path/admin-golden-path.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fe156e93ad5` | `W/components/admin-golden-path/admin-golden-path.component.ts` | Component `AdminGoldenPathComponent@18-87` | KEEP · 3 | P0 · faible | 1 / 9 / 0 | — |
| `F8c521f1040` | `W/components/admin-moderation/funding-moderation-actions.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F5b953f1d10` | `W/components/admin-moderation/funding-moderation-actions.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Faa675adb46` | `W/components/admin-moderation/funding-moderation-actions.component.ts` | Component `FundingModerationActionsComponent@35-440` | KEEP · 3 | P0 · faible | 7 / 13 / 1 | — |
| `Fb88a36d3ee` | `W/components/admin-moderation/funding-moderation-panel.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F18f710f2a7` | `W/components/admin-moderation/funding-moderation-panel.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F80912d2dd0` | `W/components/admin-moderation/funding-moderation-panel.component.ts` | Component `FundingModerationPanelComponent@36-274` | KEEP · 3 | P0 · faible | 2 / 14 / 1 | — |
| `F35f1013230` | `W/components/admin-moderation/funding-moderation-preview.ts` | module `field@92-139` | KEEP · 3 | P0 · faible | 2 / 1 / 1 | — |
| `F05453ba09a` | `W/components/admin-preflight-examination/admin-sponsorship-consent-form.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F1ef7ed0add` | `W/components/admin-preflight-examination/admin-sponsorship-consent-form.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F200d054556` | `W/components/admin-preflight-examination/admin-sponsorship-consent-form.component.ts` | Component `AdminSponsorshipConsentFormComponent@25-97` | KEEP · 3 | P0 · faible | 1 / 8 / 0 | — |
| `F68fc5d6f5b` | `W/components/admin-sponsors/admin-fulfilment-references.component.ts` | Component `AdminFulfilmentReferencesComponent@13-126` | KEEP · 3 | P0 · faible | 2 / 2 / 0 | — |
| `Fe350a8f978` | `W/components/admin-sponsors/admin-sponsor-audit-history.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F9cb27b4b27` | `W/components/admin-sponsors/admin-sponsor-audit-history.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F7c49de7080` | `W/components/admin-sponsors/admin-sponsor-audit-history.component.ts` | Component `AdminSponsorAuditHistoryComponent@17-60` | KEEP · 3 | P0 · faible | 1 / 7 / 0 | — |
| `Ff6559b43d4` | `W/components/admin-sponsors/admin-sponsor-decision-actions.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F50fc99286a` | `W/components/admin-sponsors/admin-sponsor-decision-actions.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F81f435617f` | `W/components/admin-sponsors/admin-sponsor-decision-actions.component.ts` | Component `AdminSponsorDecisionActionsComponent@17-64` | KEEP · 3 | P0 · faible | 1 / 8 / 0 | — |
| `F84e7a5ca7d` | `W/components/admin-sponsors/admin-sponsor-decision-approval.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F05cdb4b279` | `W/components/admin-sponsors/admin-sponsor-detail-header.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fcf4c9dbf8f` | `W/components/admin-sponsors/admin-sponsor-detail-header.component.ts` | Component `AdminSponsorDetailHeaderComponent@16-132` | KEEP · 3 | P0 · faible | 2 / 6 / 1 | — |
| `Fca9b6c00f4` | `W/components/admin-sponsors/admin-sponsor-detail-identity.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F3e8fc358b2` | `W/components/admin-sponsors/admin-sponsor-detail-identity.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff385b34621` | `W/components/admin-sponsors/admin-sponsor-detail-identity.component.ts` | Component `AdminSponsorDetailIdentityComponent@43-131` | KEEP · 3 | P0 · faible | 1 / 7 / 0 | — |
| `F92b861ce62` | `W/components/admin-sponsors/admin-sponsor-detail-media.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fed112e506a` | `W/components/admin-sponsors/admin-sponsor-detail-media.component.ts` | Component `AdminSponsorDetailMediaComponent@28-273` | KEEP · 3 | P0 · faible | 2 / 13 / 1 | — |
| `F93565d46b3` | `W/components/admin-sponsors/admin-sponsor-detail-overview.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fd83418b286` | `W/components/admin-sponsors/admin-sponsor-detail-overview.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fbb8491db0d` | `W/components/admin-sponsors/admin-sponsor-detail-overview.component.ts` | Component `AdminSponsorDetailOverviewComponent@31-107` | KEEP · 3 | P0 · faible | 1 / 7 / 0 | — |
| `F0baa427667` | `W/components/admin-sponsors/admin-sponsor-detail-tabs.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F5ed4484733` | `W/components/admin-sponsors/admin-sponsor-detail-tabs.component.ts` | Component `AdminSponsorDetailTabsComponent@19-95` | KEEP · 3 | P0 · faible | 2 / 7 / 1 | — |
| `F89f5be62fd` | `W/components/admin-sponsors/admin-sponsor-edit-controller.ts` | module `AdminSponsorEditController@48-215` | KEEP · 3 | P0 · faible | 2 / 3 / 1 | — |
| `F0d10f221a6` | `W/components/admin-sponsors/admin-sponsor-edit.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fa67b2547d6` | `W/components/admin-sponsors/admin-sponsor-edit.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fd6f07de877` | `W/components/admin-sponsors/admin-sponsor-edit.component.ts` | Component `AdminSponsorEditComponent@27-121` | KEEP · 3 | P0 · faible | 1 / 12 / 0 | — |
| `F2a170b5d4e` | `W/components/admin-sponsors/admin-sponsor-note-editor.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff8bccbf4e4` | `W/components/admin-sponsors/admin-sponsor-note.component.ts` | Component `AdminSponsorNoteComponent@16-150` | KEEP · 3 | P0 · faible | 2 / 6 / 1 | — |
| `F89a066c4c3` | `W/components/admin-sponsors/admin-sponsor-refund-history.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F8415fbc3ae` | `W/components/admin-sponsors/admin-sponsor-refund-history.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F98c267e42c` | `W/components/admin-sponsors/admin-sponsor-refund-history.component.ts` | Component `AdminSponsorRefundHistoryComponent@8-22` | KEEP · 3 | P0 · faible | 1 / 5 / 0 | — |
| `F8857927ae4` | `W/components/admin-sponsors/admin-sponsor-refund-panel.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F204f60332e` | `W/components/admin-sponsors/admin-sponsor-refund-panel.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff662f94a16` | `W/components/admin-sponsors/admin-sponsor-refund-panel.component.ts` | Component `AdminSponsorRefundPanelComponent@17-57` | KEEP · 3 | P0 · faible | 1 / 7 / 0 | — |
| `F3db7bef806` | `W/components/admin-sponsors/admin-sponsor-rejection-panel.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F5fbbaf9339` | `W/components/admin-sponsors/admin-sponsor-rejection-panel.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fa82538519c` | `W/components/admin-sponsors/admin-sponsor-rejection-panel.component.ts` | Component `AdminSponsorRejectionPanelComponent@15-48` | KEEP · 3 | P0 · faible | 1 / 5 / 0 | — |
| `F4b37c301eb` | `W/components/admin-sponsors/admin-sponsors-list-panel.component.ts` | Component `AdminSponsorsListPanelComponent@24-160` | KEEP · 3 | P0 · faible | 1 / 6 / 0 | — |
| `Fa9dde1b213` | `W/components/admin-sponsors/admin-sponsors-list-workspace.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F61e30487db` | `W/components/admin-sponsors/admin-sponsors-summary.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fea6c2f8d77` | `W/components/admin-sponsors/admin-sponsors-summary.component.ts` | Component `AdminSponsorsSummaryComponent@6-53` | KEEP · 3 | P0 · faible | 1 / 3 / 0 | — |
| `F1cccc49698` | `W/components/admin-sponsors/admin-sponsorship-access-controller.ts` | module `AdminSponsorshipAccessController@30-100` | KEEP · 3 | P0 · faible | 2 / 2 / 1 | — |
| `Fd9690da239` | `W/components/admin-sponsors/admin-sponsorship-access.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F04e5562257` | `W/components/admin-sponsors/admin-sponsorship-access.component.ts` | Component `AdminSponsorshipAccessComponent@22-112` | KEEP · 3 | P0 · faible | 1 / 7 / 0 | — |
| `F69b1bdb282` | `W/components/admin-sponsors/admin-sponsorship-adoption-controller.ts` | module `AdminSponsorshipAdoptionController@18-74` | KEEP · 3 | P0 · faible | 2 / 2 / 1 | — |
| `F022457cc91` | `W/components/admin-sponsors/admin-sponsorship-adoption.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F5868b95f50` | `W/components/admin-sponsors/admin-sponsorship-adoption.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F1e10d9f874` | `W/components/admin-sponsors/admin-sponsorship-adoption.component.ts` | Component `AdminSponsorshipAdoptionComponent@19-65` | KEEP · 3 | P0 · faible | 1 / 7 / 0 | — |
| `F5aedd98823` | `W/components/admin-sponsors/admin-sponsorship-commitments-controller.ts` | module `AdminSponsorshipCommitmentsController@76-648` | KEEP · 3 | P0 · faible | 2 / 4 / 1 | — |
| `F78abae2acf` | `W/components/admin-sponsors/admin-sponsorship-commitments.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fdcf3436d59` | `W/components/admin-sponsors/admin-sponsorship-commitments.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F0a85abe787` | `W/components/admin-sponsors/admin-sponsorship-commitments.component.ts` | Component `AdminSponsorshipCommitmentsComponent@45-620` | KEEP · 3 | P0 · faible | 1 / 17 / 0 | — |
| `F655e4e4710` | `W/components/admin-sponsors/admin-sponsorship-facts.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F77c26dacf9` | `W/components/admin-sponsors/admin-sponsorship-facts.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F8f46193141` | `W/components/admin-sponsors/admin-sponsorship-facts.component.ts` | Component `AdminSponsorshipFactsComponent@19-59` | KEEP · 3 | P0 · faible | 1 / 10 / 0 | — |
| `Fd334e7db8a` | `W/components/admin-sponsors/admin-sponsorship-guide.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F7574b1081c` | `W/components/admin-sponsors/admin-sponsorship-guide.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F9ea16af11f` | `W/components/admin-sponsors/admin-sponsorship-guide.component.ts` | Component `AdminSponsorshipGuideComponent@41-146` | KEEP · 3 | P0 · faible | 1 / 6 / 0 | — |
| `F64b0dd627d` | `W/components/admin-sponsors/admin-sponsorship-historical-audit-controller.ts` | module `AdminSponsorshipHistoricalAuditController@31-313` | KEEP · 3 | P0 · faible | 2 / 3 / 1 | — |
| `Fef027afe73` | `W/components/admin-sponsors/admin-sponsorship-historical-audit.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F3da1b1760d` | `W/components/admin-sponsors/admin-sponsorship-historical-audit.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F1e71fe5a72` | `W/components/admin-sponsors/admin-sponsorship-historical-audit.component.ts` | Component `AdminSponsorshipHistoricalAuditComponent@37-313` | KEEP · 3 | P0 · faible | 2 / 10 / 0 | — |
| `Fededde28f2` | `W/components/admin-sponsors/admin-sponsorship-interventions-controller.ts` | module `AdminSponsorshipInterventionsController@38-266` | KEEP · 3 | P0 · faible | 2 / 2 / 1 | — |
| `Ff500783fe9` | `W/components/admin-sponsors/admin-sponsorship-interventions.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F2d2520205a` | `W/components/admin-sponsors/admin-sponsorship-interventions.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F5ae0c51845` | `W/components/admin-sponsors/admin-sponsorship-interventions.component.ts` | Component `AdminSponsorshipInterventionsComponent@33-167` | KEEP · 3 | P0 · faible | 1 / 12 / 0 | — |
| `F76eba11d6b` | `W/components/admin-sponsors/admin-sponsorship-next-step.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F1ff9202c35` | `W/components/admin-sponsors/admin-sponsorship-next-step.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Feda7100c3c` | `W/components/admin-sponsors/admin-sponsorship-next-step.component.ts` | Component `AdminSponsorshipNextStepComponent@45-200` | KEEP · 3 | P0 · faible | 2 / 8 / 0 | — |
| `F3405ded382` | `W/components/admin-sponsors/admin-sponsorship-progress-controller.ts` | module `AdminSponsorshipProgressController@25-77` | KEEP · 3 | P0 · faible | 2 / 2 / 1 | — |
| `F8bbb2875b5` | `W/components/admin-sponsors/admin-sponsorship-progress.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F05412077f8` | `W/components/admin-sponsors/admin-sponsorship-progress.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F14ab8cb0f4` | `W/components/admin-sponsors/admin-sponsorship-progress.component.ts` | Component `AdminSponsorshipProgressComponent@39-172` | KEEP · 3 | P0 · faible | 2 / 12 / 0 | — |
| `Fd78837fbfb` | `W/components/admin-sponsors/admin-sponsorship-timing-controller.ts` | module `AdminSponsorshipTimingController@111-339` | KEEP · 3 | P0 · faible | 2 / 2 / 1 | — |
| `Feaca1beb60` | `W/components/admin-sponsors/admin-sponsorship-timing.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fd85a9ed6d2` | `W/components/admin-sponsors/admin-sponsorship-timing.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F25e8d527a8` | `W/components/admin-sponsors/admin-sponsorship-timing.component.ts` | Component `AdminSponsorshipTimingComponent@21-71` | KEEP · 3 | P0 · faible | 1 / 7 / 0 | — |
| `Fad6edb5e5a` | `W/components/admin-sponsors/list-filters/admin-sponsors-filters.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fb8bc1f8f72` | `W/components/admin-sponsors/list-filters/admin-sponsors-filters.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fc9b975eab8` | `W/components/admin-sponsors/list-filters/admin-sponsors-filters.component.ts` | Component `AdminSponsorsFiltersComponent@19-77` | KEEP · 3 | P0 · faible | 1 / 7 / 0 | — |
| `F009f4f4787` | `W/components/admin-sponsors/list-results/admin-sponsors-pagination.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F9083b615ba` | `W/components/admin-sponsors/list-results/admin-sponsors-pagination.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F07dd0b8711` | `W/components/admin-sponsors/list-results/admin-sponsors-pagination.component.ts` | Component `AdminSponsorsPaginationComponent@10-47` | KEEP · 3 | P0 · faible | 1 / 5 / 0 | — |
| `Fff1e986002` | `W/components/admin-sponsors/list-results/admin-sponsors-results.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F342e85f7f7` | `W/components/admin-sponsors/list-results/admin-sponsors-results.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F4134577e6f` | `W/components/admin-sponsors/list-results/admin-sponsors-results.component.ts` | Component `AdminSponsorsResultsComponent@15-45` | KEEP · 3 | P0 · faible | 1 / 6 / 0 | — |
| `Fbcb10aacd0` | `W/components/media-review/media-preview-collection.ts` | module `MediaPreviewCollection@9-107` | KEEP · 3 | P0 · faible | 12 / 0 / 1 | — |
| `F514ed8f999` | `W/components/media-review/media-review-analysis.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fe330bd611e` | `W/components/media-review/media-review-analysis.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F6f9618d83b` | `W/components/media-review/media-review-analysis.component.ts` | Component `MediaReviewAnalysisComponent@17-46` | KEEP · 3 | P0 · faible | 1 / 7 / 0 | — |
| `Febde90b49a` | `W/components/media-review/media-review-analysis.ts` | module `MediaReviewAnalysis@29-292` | KEEP · 3 | P0 · faible | 2 / 4 / 0 | — |
| `F080faf9491` | `W/components/media-review/media-review-approve-all-panel.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fe6e72e1120` | `W/components/media-review/media-review-approve-all-panel.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fe8a3ede6f6` | `W/components/media-review/media-review-approve-all-panel.component.ts` | Component `MediaReviewApproveAllPanelComponent@20-53` | KEEP · 3 | P0 · faible | 1 / 8 / 0 | — |
| `Ff4bec68101` | `W/components/media-review/media-review-approve-all.ts` | module `MediaReviewApproveAll@38-642` | KEEP · 3 | P0 · faible | 3 / 6 / 1 | — |
| `F3c41a4d0b9` | `W/components/media-review/media-review-carousel.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F70efab09dd` | `W/components/media-review/media-review-carousel.component.ts` | Component `MediaReviewCarouselComponent@21-166` | KEEP · 3 | P0 · faible | 1 / 5 / 0 | — |
| `Fd3e0b66087` | `W/components/media-review/media-review-commands.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F2c6ac4393e` | `W/components/media-review/media-review-commands.component.html` | HTML | KEEP · 3 | P0 · moyenne | 2 / 0 / 1 | — |
| `Fbf3790947d` | `W/components/media-review/media-review-commands.component.ts` | Component `MediaReviewCommandsComponent@40-99` | KEEP · 3 | P0 · faible | 2 / 11 / 1 | — |
| `F5460dd3c81` | `W/components/media-review/media-review-commands.ts` | module `MediaReviewCommands@20-276` | KEEP · 3 | P0 · faible | 3 / 2 / 1 | — |
| `F1616f04fc6` | `W/components/media-review/media-review-common.css` | CSS | KEEP · 3 | P0 · moyenne | 3 / 0 / 0 | — |
| `F2791432095` | `W/components/media-review/media-review-consent-previews.ts` | module `MediaReviewConsentPreviews@11-125` | KEEP · 3 | P0 · faible | 2 / 2 / 1 | — |
| `Fbd0fc8aae9` | `W/components/media-review/media-review-export.ts` | module `MediaReviewExport@33-220` | KEEP · 3 | P0 · faible | 1 / 4 / 0 | — |
| `F26f05e9540` | `W/components/media-review/media-review-history.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fd8466bdbb2` | `W/components/media-review/media-review-history.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F73ca85e1a3` | `W/components/media-review/media-review-history.component.ts` | Component `MediaReviewHistoryComponent@6-23` | KEEP · 3 | P0 · faible | 1 / 5 / 0 | — |
| `F62dce10c0c` | `W/components/media-review/media-review-history.ts` | module `MediaReviewHistory@14-76` | KEEP · 3 | P0 · faible | 2 / 3 / 0 | — |
| `F2018b3e98e` | `W/components/media-review/media-review-thumbnail.component.ts` | Component `MediaReviewThumbnailComponent@17-88` | KEEP · 3 | P0 · faible | 7 / 1 / 0 | — |
| `Fabb2fb20da` | `W/components/media-review/media-review-upload.ts` | module `MediaReviewUpload@18-122` | KEEP · 3 | P0 · faible | 2 / 4 / 1 | — |
| `F4f04688980` | `W/components/media-review/media-review-workspace-summary.ts` | module `projectMediaReviewAnalysisSummary@37-62` | KEEP · 3 | P0 · faible | 1 / 1 / 0 | — |
| `Fae4b32ec06` | `W/components/media-review/media-review-workspace.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fc9195011bd` | `W/components/media-review/media-review-workspace.component.html` | HTML | KEEP · 3 | P0 · moyenne | 2 / 0 / 1 | — |
| `F383424ed8a` | `W/components/media-review/media-review-workspace.component.ts` | Component `MediaReviewWorkspaceComponent@71-1165` | KEEP · 3 | P0 · faible | 3 / 36 / 1 | — |
| `F117c000cf1` | `W/components/media-review/media-review-workspace.controller.ts` | module `MediaReviewWorkspaceController@48-622` | KEEP · 3 | P0 · faible | 14 / 4 / 2 | — |
| `F2d2d2d352f` | `W/components/sponsor-media-usage/admin-sponsor-media-preference.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F618afb0426` | `W/components/sponsor-media-usage/admin-sponsor-media-preference.component.ts` | Component `AdminSponsorMediaPreferenceComponent@26-307` | KEEP · 3 | P0 · faible | 1 / 8 / 0 | — |
| `F6900f512c4` | `W/components/sponsor-media-usage/sponsor-media-usage-editor.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F53dd5968f9` | `W/components/sponsor-media-usage/sponsor-media-usage-editor.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fa6d6519020` | `W/components/sponsor-media-usage/sponsor-media-usage-editor.component.ts` | Component `SponsorMediaUsageEditorComponent@35-182` | KEEP · 3 | P0 · faible | 1 / 3 / 0 | — |
| `Ffff2bef2e9` | `W/components/sponsor-presentation-card/sponsor-presentation-card.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F57714bf4df` | `W/components/sponsor-presentation-card/sponsor-presentation-card.component.html` | HTML | KEEP · 3 | P0 · moyenne | 2 / 0 / 1 | — |
| `F709d0bb8b8` | `W/components/sponsor-presentation-card/sponsor-presentation-card.component.ts` | Component `SponsorPresentationCardComponent@25-51` | KEEP · 3 | P0 · faible | 2 / 2 / 0 | — |
| `F59b6187212` | `W/models/admin-dossier-authorization-notice.ts` | contrat `projectDossierAuthorizationNotice@14-52` | KEEP · 3 | P0 · faible | 2 / 1 / 1 | — |
| `Fa136a05e3f` | `W/models/admin-media-approval-availability.ts` | contrat `projectMediaApprovalAvailability@14-66` | KEEP · 3 | P0 · faible | 2 / 1 / 1 | — |
| `Fbf82eb4256` | `W/models/admin-sponsor-dossier-panels.ts` | contrat `AdminSponsorRefundFieldChange@22-30` | KEEP · 3 | P0 · faible | 6 / 1 / 0 | — |
| `F1305cf97d9` | `W/models/admin-sponsor-history.projection.ts` | contrat `AdminSponsorHistoryProjection@25-859` | KEEP · 3 | P0 · faible | 3 / 4 / 2 | — |
| `F464dc7dc40` | `W/models/admin-sponsor-overview.projection.ts` | contrat `projectSponsorOverview@283-423` | KEEP · 3 | P0 · faible | 3 / 4 / 1 | — |
| `Fdb52e88ae9` | `W/models/admin-sponsor-presentation.projection.ts` | contrat `AdminSponsorPresentationProjection@28-401` | KEEP · 3 | P0 · faible | 2 / 4 / 1 | — |
| `F43cfbe6cf7` | `W/models/admin-sponsor-review-presentation.ts` | contrat `sponsorRejectionRefundResultLabel@52-72` | KEEP · 3 | P0 · faible | 1 / 1 / 0 | — |
| `Fc1580730d6` | `W/models/admin-sponsor-workflow.ports.ts` | contrat `AdminSponsorReviewPorts@39-58` | KEEP · 3 | P0 · faible | 14 / 4 / 0 | — |
| `F9aa18da2cf` | `W/models/admin-sponsors-ui.models.ts` | contrat `AdminSponsorListRow@131-155` | KEEP · 3 | P0 · faible | 18 / 3 / 0 | — |
| `Fef610632ef` | `W/models/admin-sponsorship-navigation.ts` | contrat `sectionTabs@6-23` | KEEP · 3 | P0 · faible | 6 / 1 / 0 | — |
| `F4268cbcc4f` | `W/models/admin-sponsorship-services-summary.ts` | contrat `dossierServiceSummary@39-100` | KEEP · 3 | P0 · faible | 5 / 2 / 1 | — |
| `Fedc6127a8b` | `W/models/admin-sponsorship-workspace.ts` | contrat `dossierTabState@16-38` | KEEP · 3 | P0 · faible | 8 / 2 / 1 | — |
| `Fe038b8ab5a` | `W/models/sponsor-media-mutation-outcome.ts` | contrat `sponsorMediaMutationRejection@2-21` | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `F86113ccd5a` | `W/pages/admin-sponsors-page/admin-sponsor-page-presentation.ts` | module `AdminSponsorPagePresentation@9-94` | KEEP · 3 | P0 · faible | 1 / 1 / 0 | — |
| `Ffb4f338b75` | `W/pages/admin-sponsors-page/admin-sponsors-navigation.adapter.ts` | module `AdminSponsorsNavigationAdapter@48-141` | KEEP · 3 | P0 · faible | 2 / 4 / 1 | — |
| `Fd2a64658f2` | `W/pages/admin-sponsors-page/admin-sponsors-page.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fdb9aa74e36` | `W/pages/admin-sponsors-page/admin-sponsors-page.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F84fc456336` | `W/pages/admin-sponsors-page/admin-sponsors-page.component.ts` | page `AdminSponsorsPageComponent@1428-1437` | MERGE · 3 | P0 · forte | 1 / 70 / 0 | J02 J06 J12 J13 |
| `F2ef396c2ab` | `W/pages/admin-sponsors-page/admin-sponsors-workspace.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F966050da9c` | `W/pages/admin-sponsors-quality-page/admin-sponsors-quality-page.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F0b60113d88` | `W/pages/admin-sponsors-quality-page/admin-sponsors-quality-page.component.ts` | page `AdminSponsorsQualityPageComponent@17-87` | MERGE · 3 | P0 · forte | 1 / 8 / 0 | J05 |
| `Fecdc31841c` | `W/services/admin-sponsor-list-controller.ts` | module `AdminSponsorListController@89-557` | KEEP · 3 | P0 · faible | 4 / 5 / 2 | — |
| `F29e5747975` | `W/services/admin-sponsor-media-workflow.ts` | module `AdminSponsorMediaWorkflow@26-624` | KEEP · 3 | P0 · faible | 2 / 4 / 1 | — |
| `F2d5e563689` | `W/services/admin-sponsor-refund-workflow.ts` | module `AdminSponsorRefundWorkflow@16-475` | KEEP · 3 | P0 · faible | 2 / 3 / 1 | — |
| `Fea6ec1f922` | `W/services/admin-sponsor-review-workflow.ts` | module `AdminSponsorReviewWorkflow@23-736` | KEEP · 3 | P0 · faible | 3 / 3 / 2 | — |
| `F3e5e484359` | `W/services/admin-sponsorship-consent-controller.ts` | module `AdminSponsorshipConsentController@71-406` | KEEP · 3 | P0 · faible | 3 / 3 / 1 | — |
| `Fa022830394` | `W/services/funding-admin-commitments.client.ts` | client `FundingAdminCommitmentsClient@16-72` | KEEP · 3 | P0 · faible | 2 / 2 / 1 | J05 |
| `F282eefb6ee` | `W/services/funding-admin-historical-audit.client.ts` | client `FundingAdminHistoricalAuditClient@19-60` | KEEP · 3 | P0 · faible | 2 / 2 / 0 | — |
| `Fc095c3a21e` | `W/services/funding-admin-media-analysis.client.ts` | client `FundingAdminMediaAnalysisClient@15-63` | KEEP · 3 | P0 · faible | 1 / 3 / 0 | — |
| `F668d4539d9` | `W/services/funding-admin-media-review.client.ts` | client `FundingAdminMediaReviewClient@43-203` | KEEP · 3 | P0 · faible | 2 / 5 / 0 | — |
| `F5cb0e2da83` | `W/services/funding-admin-moderation.client.ts` | client `FundingAdminModerationClient@16-124` | KEEP · 3 | P0 · faible | 2 / 4 / 0 | — |
| `Fd49fe3c7e0` | `W/services/funding-admin-sponsorship-consent.client.ts` | client `FundingAdminSponsorshipConsentClient@16-173` | KEEP · 3 | P0 · faible | 3 / 3 / 1 | — |
| `F29c814d59b` | `W/services/funding-admin-sponsorships.client.ts` | client `FundingAdminSponsorshipsClient@52-688` | KEEP · 3 | P0 · faible | 4 / 15 / 2 | J02 J06 J10 J12 J13 |
| `F4fe3f53130` | `W/services/sponsor-media-upload-feedback.ts` | module `getSponsorMediaUploadFailureFeedback@43-69` | KEEP · 3 | P0 · faible | 4 / 1 / 2 | — |
| `Fc2b0d163bd` | `V/assets/i18n/admin-dossier-assistance.en.json` | i18n | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `F756519a700` | `V/assets/i18n/admin-dossier-assistance.fr-CA.json` | i18n | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `F7d39eac96e` | `V/assets/i18n/admin-golden-path.en.json` | i18n | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `F768218e124` | `V/assets/i18n/admin-golden-path.fr-CA.json` | i18n | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `F226d7fee55` | `V/assets/i18n/admin-media-review.en.json` | i18n | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `Ff4130adcaa` | `V/assets/i18n/admin-media-review.fr-CA.json` | i18n | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `Ff3e5d0eced` | `V/assets/i18n/admin-sponsor-overview.en.json` | i18n | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `F1819e29408` | `V/assets/i18n/admin-sponsor-overview.fr-CA.json` | i18n | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `F2b05a7a52b` | `V/assets/i18n/admin-sponsor-profile.en.json` | i18n | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `F793dcccd41` | `V/assets/i18n/admin-sponsor-profile.fr-CA.json` | i18n | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `Fd235354176` | `V/assets/i18n/admin-sponsors-cleanup.en.json` | i18n | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `F76cdea4aba` | `V/assets/i18n/admin-sponsors-cleanup.fr-CA.json` | i18n | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `F596e02d729` | `V/assets/i18n/admin-sponsors-quality.en.json` | i18n | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `F5e5bcd77fa` | `V/assets/i18n/admin-sponsors-quality.fr-CA.json` | i18n | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `Fe1675e5f1b` | `C/admin-sponsorship-consent.ts` | module `AdminSponsorshipConsent@24-35` | KEEP · 3 | P0 · faible | 4 / 0 / 1 | — |
| `F80d73e5df8` | `C/admin-sponsorship-details.ts` | module `validateAdminSponsorshipDetails@27-71` | KEEP · 3 | P0 · faible | 3 / 1 / 0 | — |
| `Fdd0022b75c` | `C/moderation-assistance.ts` | module `suggestTextModeration@24-102` | KEEP · 3 | P0 · faible | 1 / 1 / 0 | — |
| `F8d776a2cee` | `C/moderation-catalogue.ts` | module `MODERATION_REASONS@28-148` | KEEP · 3 | P0 · faible | 2 / 1 / 0 | — |
| `F4ff0beb9a4` | `C/moderation-contracts.ts` | contrat `MODERATION_REASON_CODES@16-34` | KEEP · 3 | P0 · faible | 3 / 0 / 0 | — |
| `Fc0e066d815` | `C/moderation-followup.ts` | module `SPONSORSHIP_CHARTER_TEXT@55-74` | KEEP · 3 | P0 · faible | 2 / 2 / 0 | — |
| `F32c6352fb2` | `C/moderation-policy.ts` | module `validateModerationDecision@53-167` | KEEP · 3 | P0 · faible | 1 / 2 / 0 | — |
| `F567ec9521b` | `C/moderation.ts` | module | KEEP · 3 | P0 · faible | 12 / 3 / 0 | — |
| `F7e3d848394` | `C/sponsor-media-actions.ts` | module `getSponsorMediaActions@17-84` | KEEP · 3 | P0 · faible | 2 / 0 / 1 | — |
| `Fbab4d1ef8d` | `C/sponsor-media-analysis.ts` | module `validateSponsorMediaAnalysisSuggestion@115-172` | KEEP · 3 | P0 · faible | 2 / 0 / 1 | — |
| `F1b0e1baa01` | `C/sponsor-media-approve-all.ts` | module `SponsorMediaApproveAllPlan@19-36` | KEEP · 3 | P0 · faible | 1 / 1 / 0 | — |
| `F33acd01fec` | `C/sponsor-media-review.ts` | module `classifySponsorMedia@171-223` | KEEP · 3 | P0 · faible | 3 / 5 / 1 | — |
| `Fccd3a18d76` | `C/sponsor-media-terms.ts` | module `normalizeSponsorMediaTermsAcceptance@44-70` | KEEP · 3 | P0 · faible | 4 / 0 / 1 | — |
| `F6993780a9d` | `C/sponsor-media-usage.ts` | module `normalizeSponsorMediaUsage@71-115` | KEEP · 3 | P0 · faible | 4 / 1 / 0 | — |
| `Fe031fd9b82` | `C/sponsor-media.ts` | module `SponsorMediaAsset@8-30` | KEEP · 3 | P0 · faible | 3 / 4 / 0 | — |
| `F662ac9e6ac` | `C/sponsor-organizations.ts` | module `SponsorOrganizationDossier@2-16` | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `F034962f449` | `C/sponsorship-benefits.ts` | module `SPONSORSHIP_BENEFIT_DEFINITIONS@14-44` | KEEP · 3 | P0 · faible | 7 / 3 / 0 | — |
| `F80a3fe6500` | `C/sponsorship-commitments.ts` | module `publicSponsorshipObligations@75-95` | KEEP · 3 | P0 · faible | 8 / 4 / 0 | J05 |
| `F06772d165b` | `C/sponsorship-contracts.ts` | contrat `AdminSponsorshipRecord@55-100` | KEEP · 3 | P0 · faible | 5 / 7 / 0 | J13 |
| `Fc6167bb92a` | `C/sponsorship-fulfilment.ts` | module `SponsorshipFulfilmentEvidence@7-19` | KEEP · 3 | P0 · faible | 5 / 2 / 0 | J12 |
| `F5d0e9e7c9a` | `C/sponsorship-golden-path.ts` | module `SponsorshipGoldenPath@32-61` | KEEP · 3 | P0 · faible | 2 / 6 / 0 | — |
| `Fe3190eff17` | `C/sponsorship-historical-audit.ts` | module `SponsorshipHistoricalAuditItem@20-36` | KEEP · 3 | P0 · faible | 1 / 2 / 0 | — |
| `Fb83ddfc934` | `C/sponsorship-interventions.ts` | module `SponsorshipInterventionsResponse@22-38` | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `Fd5d83f3a72` | `C/sponsorship-obligation-timing.ts` | module `SponsorshipObligationTiming@28-49` | KEEP · 3 | P0 · faible | 3 / 0 / 1 | — |
| `F332b6efe45` | `C/sponsorship-offers.ts` | module `normalizeSponsorshipOfferSnapshot@132-276` | KEEP · 3 | P0 · faible | 10 / 4 / 0 | J02 |
| `F5528b864fb` | `C/sponsorship-pricing.ts` | module `DEFAULT_SPONSORSHIP_PRICING_CONFIG@3-13` | KEEP · 3 | P0 · faible | 3 / 1 / 0 | — |
| `F0d6d4219f8` | `C/sponsorship-progress.ts` | module `AdminSponsorshipProgress@83-143` | KEEP · 3 | P0 · faible | 6 / 3 / 0 | — |
| `F5374ebbd42` | `C/sponsorship-recognition-terms.ts` | module `SPONSORSHIP_RECOGNITION_TERMS_TEXT@3-18` | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `Fe9af0d1eb5` | `C/sponsorship-validation.ts` | module `isSponsorshipEmail@13-33` | KEEP · 3 | P0 · faible | 3 / 0 / 1 | — |
| `F2aedd16482` | `T/admin-dossier-authorization-notice.test.mjs` | test Node `test@132-157` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F4bccfbdd1b` | `T/admin-media-approval-availability.test.mjs` | test Node `test@66-93` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F3e19283417` | `T/admin-sponsor-decision-panels.test.mjs` | test Node `test@324-396` | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `F568236c623` | `T/admin-sponsor-edit-controller.test.mjs` | test Node `fixture@46-105` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `Facea193ee9` | `T/admin-sponsor-history-panels.test.mjs` | test Node `test@421-522` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `F0cff5b1be7` | `T/admin-sponsor-history-projection.test.mjs` | test Node `test@594-686` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F4a244f82aa` | `T/admin-sponsor-list-controller.test.mjs` | test Node `fixture@79-201` | KEEP · 3 | P0 · faible | 0 / 7 / 0 | — |
| `F8a2ae39730` | `T/admin-sponsor-media-workflow.test.mjs` | test Node `fixture@60-161` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `F5d4d9cacd5` | `T/admin-sponsor-overview-projection.test.mjs` | test Node `test@211-254` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F27b75ef76a` | `T/admin-sponsor-presentation-projection.test.mjs` | test Node `test@492-626` | KEEP · 3 | P0 · moyenne | 0 / 6 / 0 | — |
| `F73edb69fda` | `T/admin-sponsor-refund-workflow.test.mjs` | test Node `fixture@48-125` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F5c9a246a3b` | `T/admin-sponsor-review-workflow.test.mjs` | test Node `fixture@34-135` | KEEP · 3 | P0 · moyenne | 0 / 4 / 0 | — |
| `F3ca0f90c15` | `T/admin-sponsors-navigation-adapter.test.mjs` | test Node `test@55-137` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F43b2a5e912` | `T/admin-sponsorship-access-controller.test.mjs` | test Node `fixture@17-70` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F78afcabae7` | `T/admin-sponsorship-access-http.test.mjs` | test Node `fixture@23-89` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `F00687ec4f7` | `T/admin-sponsorship-adoption-controller.test.mjs` | test Node `fixture@7-31` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F3c22459b3d` | `T/admin-sponsorship-commitments-controller.test.mjs` | test Node `fixture@24-131` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `Fdbda85cd0d` | `T/admin-sponsorship-consent-controller.test.mjs` | test Node `fixture@74-130` | KEEP · 3 | P0 · moyenne | 0 / 4 / 0 | — |
| `F76f5fe9d3d` | `T/admin-sponsorship-consent.test.mjs` | test Node `test@140-212` | KEEP · 3 | P0 · faible | 0 / 5 / 0 | — |
| `F9537608165` | `T/admin-sponsorship-decisions-http.test.mjs` | test Node `fixture@69-214` | KEEP · 3 | P0 · faible | 0 / 6 / 0 | — |
| `Fe2fa88f608` | `T/admin-sponsorship-details.test.mjs` | test Node `test@19-61` | KEEP · 3 | P0 · faible | 0 / 2 / 0 | — |
| `Fe91a960677` | `T/admin-sponsorship-historical-audit-controller.test.mjs` | test Node `fixture@38-89` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F344ecec857` | `T/admin-sponsorship-interventions-controller.test.mjs` | test Node `test@514-567` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fa4b2379d47` | `T/admin-sponsorship-media-http.test.mjs` | test Node `fixture@80-337` | KEEP · 3 | P0 · faible | 0 / 6 / 0 | — |
| `Ff36e818dc6` | `T/admin-sponsorship-progress-controller.test.mjs` | test Node `dossier@7-36` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F387cff6e5f` | `T/admin-sponsorship-records-http.test.mjs` | test Node `fixture@80-201` | KEEP · 3 | P0 · faible | 0 / 7 / 0 | — |
| `Ff06e7dc0c7` | `T/admin-sponsorship-refund-http.test.mjs` | test Node `fixture@56-226` | KEEP · 3 | P0 · faible | 0 / 5 / 0 | J13 |
| `Fc5b994fa73` | `T/admin-sponsorship-services-summary.test.mjs` | test Node `test@322-361` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F7655eb825b` | `T/admin-sponsorship-timing-controller.test.mjs` | test Node `fixture@7-80` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fc28fac9456` | `T/admin-sponsorship-workspace.test.mjs` | test Node `test@176-220` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `Fcea0e0b641` | `T/api-business-media-helpers.test.mjs` | test Node `test@499-579` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `Fb08bee2709` | `T/e2e-sponsorship-seed.test.mjs` | test Node `test@163-222` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `F8da83e55a7` | `T/funding-admin-commitments-client.test.mjs` | test Node `test@5-60` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fdf772e828e` | `T/funding-media-usage-transport.test.mjs` | test Node `test@117-165` | KEEP · 3 | P0 · faible | 0 / 5 / 0 | — |
| `Fd4b58752e1` | `T/funding-moderation-actions-session.test.mjs` | test Node `fixture@66-121` | KEEP · 3 | P0 · faible | 0 / 6 / 0 | — |
| `Fd3c3366607` | `T/funding-moderation-preview.test.mjs` | test Node `test@146-239` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F6b7c9057a0` | `T/funding-moderation-session.test.mjs` | test Node `fixture@45-113` | KEEP · 3 | P0 · faible | 0 / 5 / 0 | — |
| `F6e656b0781` | `T/funding-sponsorship-e2e-coverage.test.mjs` | test Node `test@381-522` | KEEP · 3 | P0 · faible | 0 / 31 / 0 | — |
| `F17e890fde3` | `T/http-request-adapters.test.mjs` | test Node `test@171-211` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `F8361bab1a9` | `T/identity/docker-moderation-config.mjs` | support test `dockerModerationConfiguration@30-72` | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `Ff9f262af2b` | `T/identity/docker-moderation-server.mjs` | support test `startDockerModerationServer@14-65` | KEEP · 3 | P0 · faible | 1 / 3 / 0 | — |
| `F2ba8bec1a1` | `T/identity/moderation-correction-reconsideration.spec.ts` | Playwright `test@13-333` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `F497f9465f0` | `T/identity/owner-obligation-journey.spec.ts` | Playwright `test@24-475` | KEEP · 3 | P0 · moyenne | 0 / 7 / 0 | — |
| `F22fdde2119` | `T/integration/admin-logo-proxies.integration.mjs` | intégration `test@21-328` | KEEP · 3 | P0 · faible | 0 / 2 / 0 | — |
| `Fb960629866` | `T/integration/admin-sponsorship-consent.integration.mjs` | intégration `test@21-608` | KEEP · 3 | P0 · faible | 0 / 9 / 0 | — |
| `Ff617a9cd5d` | `T/integration/admin-sponsorship-details.integration.mjs` | intégration `test@15-286` | KEEP · 3 | P0 · faible | 0 / 4 / 0 | — |
| `Fce60dbc5b6` | `T/integration/moderation-decisions.integration.mjs` | intégration `test@18-511` | KEEP · 3 | P0 · moyenne | 0 / 5 / 0 | — |
| `Fcaf6c179ee` | `T/integration/moderation-followup-charter.integration.mjs` | intégration `test@41-1046` | KEEP · 3 | P0 · faible | 0 / 12 / 0 | — |
| `F63c0db67a5` | `T/integration/moderation-historical-visibility.integration.mjs` | intégration `test@12-148` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `F2d00aa1de7` | `T/integration/moderation-publication-guards.integration.mjs` | intégration `test@32-996` | KEEP · 3 | P0 · faible | 0 / 16 / 0 | — |
| `Fab70f98c08` | `T/integration/sponsor-media-analysis.integration.mjs` | intégration `test@9-371` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `F3b8924a8c1` | `T/integration/sponsor-media-approve-all-auth.integration.mjs` | intégration `test@26-289` | KEEP · 3 | P0 · faible | 0 / 9 / 0 | — |
| `F1faaf21fd1` | `T/integration/sponsor-media-approve-all.integration.mjs` | intégration `test@44-1054` | KEEP · 3 | P0 · faible | 0 / 10 / 0 | — |
| `F07de275d45` | `T/integration/sponsor-media-audit.integration.mjs` | intégration `test@8-127` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `Ffd33aca116` | `T/integration/sponsor-media-exposure.integration.mjs` | intégration `test@30-391` | KEEP · 3 | P0 · faible | 0 / 10 / 0 | — |
| `F8ecd551cc3` | `T/integration/sponsor-media-history.integration.mjs` | intégration `test@7-74` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `Ff8a81cb3a2` | `T/integration/sponsor-media-limits.integration.mjs` | intégration `test@11-214` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fcda426e2da` | `T/integration/sponsor-media-preparation.integration.mjs` | intégration `test@16-520` | KEEP · 3 | P0 · faible | 0 / 8 / 0 | — |
| `F987bdd7e59` | `T/integration/sponsor-media-terms.integration.mjs` | intégration `test@33-538` | KEEP · 3 | P0 · moyenne | 0 / 6 / 0 | — |
| `Fdbcdc0ddb7` | `T/integration/sponsor-media-upgrade.integration.mjs` | intégration `test@30-200` | KEEP · 3 | P0 · faible | 0 / 2 / 0 | — |
| `Ff52ff296e2` | `T/integration/sponsor-media-upload.integration.mjs` | intégration `test@10-442` | KEEP · 3 | P0 · faible | 0 / 4 / 0 | — |
| `F2c7e34942a` | `T/integration/sponsor-media-usage.integration.mjs` | intégration `test@35-427` | KEEP · 3 | P0 · moyenne | 0 / 6 / 0 | — |
| `Faaccec7871` | `T/integration/sponsor-media-workspace.integration.mjs` | intégration `test@25-700` | KEEP · 3 | P0 · moyenne | 0 / 5 / 0 | — |
| `Fed1b618e96` | `T/integration/sponsor-organizations.integration.mjs` | intégration `test@40-175` | KEEP · 3 | P0 · moyenne | 0 / 4 / 0 | — |
| `F7094f57d5b` | `T/integration/sponsorship-access.integration.mjs` | intégration `test@34-440` | KEEP · 3 | P0 · faible | 0 / 5 / 0 | — |
| `Fcc8c883da4` | `T/integration/sponsorship-benefit-policy.integration.mjs` | intégration `test@25-409` | KEEP · 3 | P0 · faible | 0 / 9 / 0 | — |
| `F76b54b8b3d` | `T/integration/sponsorship-commitments.integration.mjs` | intégration `test@29-807` | KEEP · 3 | P0 · faible | 0 / 10 / 0 | J02 J05 |
| `F92297743f9` | `T/integration/sponsorship-consent-request.integration.mjs` | intégration `test@12-277` | KEEP · 3 | P0 · faible | 0 / 5 / 0 | — |
| `Fbcb2271f00` | `T/integration/sponsorship-fulfilment.integration.mjs` | intégration `test@32-429` | KEEP · 3 | P0 · moyenne | 0 / 10 / 0 | J12 |
| `Fc5ad77180f` | `T/integration/sponsorship-golden-path.integration.mjs` | intégration `test@9-125` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `Fb233db7156` | `T/integration/sponsorship-historical-audit.integration.mjs` | intégration `test@16-428` | KEEP · 3 | P0 · moyenne | 0 / 5 / 0 | — |
| `F28cc8cb6ca` | `T/integration/sponsorship-information-receipts.integration.mjs` | intégration `test@101-417` | KEEP · 3 | P0 · faible | 0 / 6 / 0 | — |
| `F93c3d495ab` | `T/integration/sponsorship-interventions.integration.mjs` | intégration `test@12-369` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fb5009208d5` | `T/integration/sponsorship-media-attention.integration.mjs` | intégration `test@27-235` | KEEP · 3 | P0 · faible | 0 / 6 / 0 | — |
| `F6816f69b2c` | `T/integration/sponsorship-media-consent-request.integration.mjs` | intégration `test@18-427` | KEEP · 3 | P0 · faible | 0 / 7 / 0 | — |
| `F5727e6419d` | `T/integration/sponsorship-obligation-timing.integration.mjs` | intégration `test@36-1288` | KEEP · 3 | P0 · faible | 0 / 16 / 0 | — |
| `F4e28ae6052` | `T/integration/sponsorship-progress.integration.mjs` | intégration `test@105-605` | KEEP · 3 | P0 · faible | 0 / 11 / 0 | — |
| `F5b5ce0643d` | `T/integration/sponsorship-review-media.integration.mjs` | intégration `test@21-264` | KEEP · 3 | P0 · faible | 0 / 5 / 0 | — |
| `F45e7fd67a1` | `T/integration/sponsorship-v4.integration.mjs` | intégration `test@112-277` | KEEP · 3 | P0 · faible | 0 / 7 / 0 | — |
| `Ff75e045544` | `T/integration/sponsorship-website-required-elements.integration.mjs` | intégration `test@23-279` | KEEP · 3 | P0 · faible | 0 / 10 / 0 | — |
| `Fb512c77fe8` | `T/integration/sponsorship-website-storage.integration.mjs` | intégration `test@21-302` | KEEP · 3 | P0 · moyenne | 0 / 8 / 0 | — |
| `F49a585fccd` | `T/integration/sponsorship-website-terms.integration.mjs` | intégration `test@29-372` | KEEP · 3 | P0 · faible | 0 / 12 / 0 | — |
| `F633ea6d367` | `T/integration/sponsorship-website-text-first.integration.mjs` | intégration `test@28-658` | KEEP · 3 | P0 · faible | 0 / 9 / 0 | — |
| `F8dd332cc61` | `T/integration/sponsorship-website.integration.mjs` | intégration `test@19-363` | KEEP · 3 | P0 · faible | 0 / 6 / 0 | — |
| `Ffadc177cc2` | `T/integration/support/moderation-fixture.mjs` | support test `fixtureModerationDecision@12-38` | KEEP · 3 | P0 · moyenne | 55 / 2 / 0 | — |
| `F393d8a0214` | `T/integration/support/publication-visual-load-fixture.mjs` | support test `seedVisualLoadFixture@28-167` | KEEP · 3 | P0 · moyenne | 2 / 5 / 0 | — |
| `Fa993405b9d` | `T/integration/support/sponsorship-agreement-fixture.d.mts` | support test `recordFixtureSponsorshipAgreement@3-12` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `F82ef42fa16` | `T/integration/support/sponsorship-agreement-fixture.mjs` | support test `recordFixtureSponsorshipAgreement@6-80` | KEEP · 3 | P0 · moyenne | 41 / 2 / 0 | — |
| `Ff2dd99291e` | `T/media-approve-all-controller.test.mjs` | test Node `fixture@161-251` | KEEP · 3 | P0 · moyenne | 0 / 4 / 0 | — |
| `Fbcd09ad3e1` | `T/media-consent-previews.test.mjs` | test Node `fixture@21-47` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F344fd6a112` | `T/media-review-workspace-controller.test.mjs` | test Node `fixture@52-135` | KEEP · 3 | P0 · moyenne | 0 / 6 / 0 | — |
| `F3506e39e87` | `T/moderation-assistance.test.mjs` | test Node `test@93-155` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `Ff319026a37` | `T/moderation-http.test.mjs` | test Node `test@176-228` | KEEP · 3 | P0 · faible | 0 / 6 / 0 | — |
| `Fd0f6505a29` | `T/moderation-notifications.test.mjs` | test Node `test@59-83` | KEEP · 3 | P0 · faible | 0 / 2 / 0 | — |
| `Fa7b5b1ff20` | `T/moderation-policy.test.mjs` | test Node `test@61-124` | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `F5b6dd91ae4` | `T/moderation-publication-guards.test.mjs` | test Node `test@111-150` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F6215a1f0f9` | `T/packages-sponsorship-details.test.mjs` | test Node `test@44-65` | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `F3e647f0d1f` | `T/playwright-moderation-ui.config.mjs` | support test | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `Fa656e21db8` | `T/playwright-sponsor-media-usage.config.mjs` | support test | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `F9290c0fe91` | `T/playwright-sponsors-ui.config.mjs` | support test | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `Fa8783a9d0b` | `T/playwright-sponsorship-offer.config.mjs` | support test | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `F4743b2d373` | `T/playwright/admin-dossier-v2.ui.spec.ts` | Playwright `test@153-253` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `F744ed905fa` | `T/playwright/admin-intelligent-media-gallery.ui.spec.ts` | Playwright `test@21-149` | KEEP · 3 | P0 · faible | 0 / 4 / 0 | — |
| `Fca7545bbc2` | `T/playwright/admin-media-review-return.spec.ts` | Playwright `queueFixture@15-92` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `Ff0b3136f5f` | `T/playwright/admin-media-usage-defaults.ui.spec.ts` | Playwright `test@37-111` | KEEP · 3 | P0 · faible | 0 / 4 / 0 | — |
| `F7c6c2490ce` | `T/playwright/admin-sponsor-finance.ui.ts` | support test `registerSponsorFinanceTests@60-350` | KEEP · 3 | P0 · faible | 1 / 2 / 0 | — |
| `F24927623d5` | `T/playwright/admin-sponsor-history-panels.ui.ts` | support test `registerSponsorHistoryPanelTests@27-547` | KEEP · 3 | P0 · faible | 1 / 2 / 0 | — |
| `Febb36e8fea` | `T/playwright/admin-sponsor-identity.ui.ts` | support test `registerSponsorIdentityTests@76-650` | KEEP · 3 | P0 · faible | 1 / 2 / 0 | — |
| `F0c50c6597d` | `T/playwright/admin-sponsor-interventions.ui.ts` | support test `registerSponsorInterventionTests@30-337` | KEEP · 3 | P0 · faible | 1 / 2 / 0 | — |
| `F74ca679ee1` | `T/playwright/admin-sponsor-list-controller.ui.ts` | support test `test@71-252` | KEEP · 3 | P0 · faible | 0 / 2 / 0 | — |
| `Fb8ee370959` | `T/playwright/admin-sponsor-profile.ui.ts` | support test `registerSponsorProfileTests@63-338` | KEEP · 3 | P0 · faible | 1 / 2 / 0 | — |
| `Fd6b7497087` | `T/playwright/admin-sponsor-tools.ui.ts` | support test `registerSponsorToolTests@61-461` | KEEP · 3 | P0 · faible | 1 / 1 / 0 | — |
| `F9c74b28dc5` | `T/playwright/admin-sponsor-workspace.ui.ts` | support test `registerSponsorWorkspaceTests@23-307` | KEEP · 3 | P0 · faible | 1 / 2 / 0 | — |
| `F6ae9bb9556` | `T/playwright/admin-sponsors-filters.ui.ts` | support test `registerSponsorFiltersTests@18-159` | KEEP · 3 | P0 · faible | 1 / 1 / 0 | — |
| `F7349f5fc7e` | `T/playwright/admin-sponsors-quality.ui.ts` | support test `registerSponsorsQualityTests@112-260` | KEEP · 3 | P0 · faible | 1 / 1 / 0 | — |
| `F169623b333` | `T/playwright/admin-sponsors-results.ui.ts` | support test `registerSponsorResultsTests@50-328` | KEEP · 3 | P0 · faible | 1 / 2 / 0 | — |
| `F3f3e75d3b7` | `T/playwright/admin-sponsorship-commitments.ui.ts` | support test `registerSponsorshipCommitmentTests@157-427` | KEEP · 3 | P0 · faible | 1 / 3 / 0 | — |
| `Fb7a324e571` | `T/playwright/admin-sponsorship-historical-audit.ui.ts` | support test `registerSponsorshipHistoricalAuditTests@114-771` | KEEP · 3 | P0 · faible | 1 / 3 / 0 | — |
| `F76a2b5259e` | `T/playwright/admin-sponsorship-progress.spec.ts` | Playwright `fixtures@183-825` | KEEP · 3 | P0 · faible | 0 / 29 / 0 | — |
| `Fdd07750740` | `T/playwright/admin-sponsorship-review.spec.ts` | Playwright `test@298-358` | KEEP · 3 | P0 · faible | 0 / 7 / 0 | — |
| `Fc7db48ff28` | `T/playwright/admin-sponsorship-timing.ui.ts` | support test `registerSponsorshipTimingTests@197-439` | KEEP · 3 | P0 · faible | 1 / 3 / 0 | — |
| `F004bf9e6d3` | `T/playwright/dossier-service-summary.ui.ts` | support test `registerDossierServiceSummaryTests@205-367` | KEEP · 3 | P0 · faible | 1 / 2 / 0 | — |
| `Fe27a6627d1` | `T/playwright/media-review-workspace.ui.ts` | support test `registerMediaReviewWorkspaceTests@6-11` | KEEP · 3 | P0 · faible | 1 / 3 / 0 | — |
| `F4b6891b4b2` | `T/playwright/media-review-workspace/analysis-scenarios.ts` | support test `registerMediaWorkspaceAnalysisTests@46-344` | KEEP · 3 | P0 · faible | 1 / 5 / 0 | — |
| `F483b7c3c09` | `T/playwright/media-review-workspace/approve-all-scenarios.ts` | support test `registerApproveAllMediaTests@284-1027` | KEEP · 3 | P0 · faible | 1 / 5 / 0 | — |
| `F5feddd1bbd` | `T/playwright/media-review-workspace/decision-scenarios.ts` | support test `registerMediaWorkspaceDecisionTests@227-1486` | KEEP · 3 | P0 · faible | 1 / 5 / 0 | — |
| `Fefdc4a327a` | `T/playwright/media-review-workspace/fixture.ts` | support test `createMediaWorkspaceFixture@23-209` | KEEP · 3 | P0 · faible | 6 / 2 / 0 | — |
| `F7a02a4ae36` | `T/playwright/sponsor-media-upload-feedback.spec.ts` | Playwright `test@25-143` | KEEP · 3 | P0 · faible | 0 / 5 / 0 | — |
| `F00e9f73571` | `T/playwright/sponsor-media-usage.ui.ts` | support test `registerPrivateMediaUsageTests@179-997` | KEEP · 3 | P0 · faible | 2 / 7 / 0 | — |
| `F7766a92807` | `T/playwright/sponsor-navigation.spec.ts` | Playwright `test@170-257` | KEEP · 3 | P0 · faible | 0 / 7 / 0 | — |
| `Fdfb8eedbc6` | `T/playwright/sponsor-organizations.ui.ts` | support test `registerOrganizationTests@110-224` | KEEP · 3 | P0 · faible | 1 / 2 / 0 | — |
| `F2baf700e89` | `T/playwright/sponsor-rejected-state.spec.ts` | Playwright `test@16-76` | KEEP · 3 | P0 · faible | 0 / 6 / 0 | — |
| `F48b5a5de97` | `T/playwright/sponsors-public.spec.ts` | Playwright `test@113-188` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `Ff04a56b3e1` | `T/playwright/sponsorship-access.spec.ts` | Playwright `test@17-174` | KEEP · 3 | P0 · faible | 0 / 5 / 0 | — |
| `F8867c20cc5` | `T/playwright/sponsorship-draft-conflict-acceptance.spec.ts` | Playwright `test@16-201` | KEEP · 3 | P0 · faible | 0 / 5 / 0 | — |
| `Fe5dc046da8` | `T/playwright/sponsorship-information-acceptance.spec.ts` | Playwright `test@45-697` | KEEP · 3 | P0 · faible | 0 / 11 / 0 | — |
| `F82509c75a8` | `T/playwright/sponsorship-media-acceptance.spec.ts` | Playwright `test@62-916` | KEEP · 3 | P0 · faible | 0 / 13 / 0 | — |
| `F2b4f93abb1` | `T/playwright/sponsorship-moderation-followup.spec.ts` | Playwright `test@132-228` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `F601af52550` | `T/playwright/sponsorship-rendered-queue-acceptance.spec.ts` | Playwright `test@14-294` | KEEP · 3 | P0 · faible | 0 / 6 / 0 | — |
| `Fc42a98dabc` | `T/playwright/sponsorship-revision-acceptance.spec.ts` | Playwright `test@47-652` | KEEP · 3 | P0 · faible | 0 / 14 / 0 | — |
| `F9020ed8352` | `T/playwright/sponsorship-tiers-acceptance.spec.ts` | Playwright `test@83-1224` | KEEP · 3 | P0 · faible | 0 / 17 / 0 | — |
| `Fe9d03ec8c7` | `T/playwright/support/acceptance-media-review.ts` | support test `executeAcceptanceMediaPlan@173-229` | KEEP · 3 | P0 · faible | 8 / 5 / 0 | — |
| `Ffa97fb8127` | `T/playwright/support/acceptance-media-usage.ts` | support test `setupAcceptanceMediaUsageViaApi@77-182` | KEEP · 3 | P0 · faible | 11 / 3 / 0 | — |
| `Ffff4a2987b` | `T/playwright/support/acceptance-moderation.ts` | support test `approveAcceptanceFixture@16-48` | KEEP · 3 | P0 · faible | 8 / 5 / 0 | — |
| `F16c70ead7f` | `T/playwright/support/acceptance-sponsorship-amount.ts` | support test `setAcceptanceSponsorshipAmount@6-16` | KEEP · 3 | P0 · faible | 13 / 1 / 0 | — |
| `F7f23d2b7f5` | `T/playwright/support/acceptance-sponsorship-dossier.ts` | support test `approveAcceptanceSponsorshipDossier@13-47` | KEEP · 3 | P0 · faible | 5 / 5 / 0 | — |
| `F737884532e` | `T/playwright/support/intelligent-media-gallery.fixtures.ts` | support test `intelligentGalleryFixture@23-364` | KEEP · 3 | P0 · faible | 2 / 3 / 0 | — |
| `Fea6125eba6` | `T/playwright/support/moderation.ts` | support test `moderationFixture@73-153` | KEEP · 3 | P0 · faible | 35 / 4 / 0 | — |
| `Fde45c7a79d` | `T/playwright/support/sponsorship-dossier.ts` | support test `openPublicationSection@56-100` | KEEP · 3 | P0 · faible | 27 / 2 / 0 | — |
| `Fe898b8776a` | `T/playwright/support/synthetic-media-previews.ts` | support test `syntheticMediaPreview@11-22` | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `F698113f2e8` | `T/sponsor-image-processing.test.mjs` | test Node `test@47-78` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F39e47a4fa0` | `T/sponsor-media-analysis-http.test.mjs` | test Node `fixture@7-45` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F629e887555` | `T/sponsor-media-analysis.test.mjs` | test Node `test@82-140` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `F0a649a3854` | `T/sponsor-media-approve-all.test.mjs` | test Node `test@15-50` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `Ff19cc95418` | `T/sponsor-media-attestation.test.mjs` | test Node `test@8-52` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `Ff396caa5f0` | `T/sponsor-media-cohere.test.mjs` | test Node `test@45-88` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fdee2dfd436` | `T/sponsor-media-local-adapter.test.mjs` | test Node `test@40-84` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `Fbbde10090c` | `T/sponsor-media-organization.test.mjs` | test Node `fixture@13-52` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F49b734d4df` | `T/sponsor-media-persistence-read.test.mjs` | test Node `test@187-241` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F58793cc14a` | `T/sponsor-media-preparation.test.mjs` | test Node `test@268-356` | KEEP · 3 | P0 · faible | 0 / 6 / 0 | — |
| `F67ed4dcecd` | `T/sponsor-media-review.test.mjs` | test Node `test@75-109` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F02cd000950` | `T/sponsor-media-s3-adapter.test.mjs` | test Node `test@359-430` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `Ffcf0932d86` | `T/sponsor-media-storage.test.mjs` | test Node `test@61-117` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F5196d43741` | `T/sponsor-media-terms.test.mjs` | test Node `test@43-105` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F0de44975a3` | `T/sponsor-media-thumbnail.test.mjs` | test Node `test@7-23` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F98903aae89` | `T/sponsor-media-transactions.test.mjs` | test Node `fixture@82-213` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fe22102ea93` | `T/sponsor-media-upload-feedback.test.mjs` | test Node `test@82-120` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `F8872af418a` | `T/sponsor-media-upload-http.test.mjs` | test Node `fixture@29-65` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F0c9706d7da` | `T/sponsor-media-usage.test.mjs` | test Node `test@66-99` | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `Fe6ffe049ee` | `T/sponsor-media-workspace-http.test.mjs` | test Node `fixture@11-65` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `F91baea8b16` | `T/sponsorship-access.test.mjs` | test Node `test@8-37` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F043abcf285` | `T/sponsorship-admin-presentation.test.mjs` | test Node `test@88-196` | KEEP · 3 | P0 · faible | 0 / 6 / 0 | — |
| `Fc8cc279102` | `T/sponsorship-benefit-catalog.test.mjs` | test Node `test@286-362` | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `F01ce8e3f99` | `T/sponsorship-commitments.test.mjs` | test Node `test@115-209` | KEEP · 3 | P0 · faible | 0 / 9 / 0 | — |
| `F0dd4e6ef5e` | `T/sponsorship-golden-path.test.mjs` | test Node `fixture@44-113` | KEEP · 3 | P0 · faible | 0 / 2 / 0 | — |
| `Ff75b69acf6` | `T/sponsorship-historical-audit-http.test.mjs` | test Node `test@79-106` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | J05 |
| `F9732aa93a9` | `T/sponsorship-input-validation.test.mjs` | test Node `test@58-92` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `Ff0871d5995` | `T/sponsorship-interventions.test.mjs` | test Node `test@64-128` | KEEP · 3 | P0 · faible | 0 / 2 / 0 | — |
| `Fb5068ea7ce` | `T/sponsorship-invoice-benefits.test.mjs` | test Node `test@6-31` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `Fa1c3fdb4bf` | `T/sponsorship-media-attention.test.mjs` | test Node `test@180-232` | KEEP · 3 | P0 · faible | 0 / 5 / 0 | — |
| `F2907fc13e1` | `T/sponsorship-media-consent.test.mjs` | test Node `test@148-195` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `F305aea8629` | `T/sponsorship-media-policy.test.mjs` | test Node `scenarios@68-135` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `F0dabb6176a` | `T/sponsorship-obligation-notifications.test.mjs` | test Node `test@69-100` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F683aa6f507` | `T/sponsorship-obligation-timing.test.mjs` | test Node `test@84-125` | KEEP · 3 | P0 · moyenne | 0 / 4 / 0 | — |
| `F90bd72aa62` | `T/sponsorship-payment-activation.test.mjs` | test Node `fixture@12-72` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F7c46c4961d` | `T/sponsorship-persistence-boundaries.test.mjs` | test Node `test@131-212` | KEEP · 3 | P0 · faible | 0 / 9 / 0 | — |
| `F68ed3eaf4d` | `T/sponsorship-progress.test.mjs` | test Node `test@241-296` | KEEP · 3 | P0 · faible | 0 / 4 / 0 | — |
| `Fecd40e7336` | `T/sponsorship-public-observations.test.mjs` | test Node `test@92-143` | KEEP · 3 | P0 · moyenne | 0 / 4 / 0 | — |
| `F4d10d00d35` | `T/sponsorship-refund-workflow.repository.test.mjs` | test Node `test@60-97` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F0f0483b65a` | `T/sponsorship-timing-http.test.mjs` | test Node `test@51-78` | KEEP · 3 | P0 · faible | 0 / 2 / 0 | — |
| `Fff4568f1e6` | `T/sponsorship-upload-http.test.mjs` | test Node `test@7-224` | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `Ffd34447dd9` | `T/sponsorship-website-media.test.mjs` | test Node `test@229-293` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F4acd3a8df7` | `T/sponsorship-website.test.mjs` | test Node `test@6-46` | KEEP · 3 | P0 · faible | 0 / 2 / 0 | — |
| `F6c00fdde74` | `T/support/admin-sponsors-source.mjs` | support test `readAdminSponsorsSource@15-47` | KEEP · 3 | P0 · faible | 3 / 0 / 0 | — |
| `Fd490d54651` | `T/support/moderation-query-fixture.mjs` | support test `moderationQueryFixture@4-29` | KEEP · 3 | P0 · faible | 3 / 0 / 0 | — |
| `F76a2be0e30` | `T/support/moderation-ui-fixture.mjs` | support test `moderationDecision@2-20` | KEEP · 3 | P0 · faible | 6 / 0 / 0 | — |
| `Fe96326e093` | `T/support/sponsorship-commitment-fixture.mjs` | support test `recordedSponsorshipCommitment@31-77` | KEEP · 3 | P0 · faible | 18 / 0 / 0 | — |

### P07 · Factures & Prestations (251)

Lire pièces, contributions, charges, allocations et preuves. Lecture privée, export et dépenses réservés au propriétaire.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `Fc8817ac169` | `apps/funding-api/migrations/009_add_contribution_public_reference.sql` | SQL `idx_fund_contributions_public_reference@15` | KEEP · 3 | P0 · faible | 1 / 0 / 1 | — |
| `Fd2f57e9392` | `apps/funding-api/migrations/011_create_sponsorship_invoices.sql` | SQL `sponsorship_invoices@3` | KEEP · 3 | P0 · faible | 1 / 0 / 1 | — |
| `F9e4f0ef318` | `apps/funding-api/migrations/013_add_sponsorship_refund_status.sql` | SQL `idx_fund_contributions_sponsorship_refund_status@57` | KEEP · 3 | P0 · faible | 2 / 0 / 2 | — |
| `Fe9d5deaee8` | `apps/funding-api/migrations/014_add_sponsorship_refund_amount_reason.sql` | SQL | KEEP · 3 | P0 · faible | 2 / 0 / 2 | — |
| `F1283a6ab3e` | `apps/funding-api/migrations/027_create_contribution_activity.sql` | SQL `contribution_payment_confirmations@7` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `Fad7a0acc8d` | `apps/funding-api/migrations/028_create_admin_stripe_backfills.sql` | SQL `admin_stripe_backfills@1` | KEEP · 3 | P0 · faible | 1 / 0 / 1 | — |
| `Ff0ed56cce1` | `apps/funding-api/migrations/029_create_sponsorship_refund_operations.sql` | SQL `sponsorship_refund_operations@2` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `Ffba0bb8347` | `apps/funding-api/migrations/031_create_checkout_operations.sql` | SQL `checkout_operations@3` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `F82d0690b02` | `A/admin-accounting.http.ts` | HTTP `createAdminAccountingHttpHandler@98-615` | KEEP · 3 | P0 · forte | 2 / 7 / 1 | J14 |
| `Fda1628f793` | `A/admin-contributions-export.service.ts` | service `exportAdminContributions@113-165` | KEEP · 3 | P0 · faible | 4 / 3 / 3 | — |
| `F4fb0edc738` | `A/admin-contributions.http.ts` | HTTP `createAdminContributionsHttpHandler@44-226` | KEEP · 3 | P0 · forte | 4 / 4 / 2 | J03 |
| `Fe21857b52c` | `A/admin-document-resend-receipts.repository.ts` | repository `readAdminDocumentResendReceipt@10-60` | KEEP · 3 | P0 · faible | 3 / 1 / 1 | — |
| `Feb184e2cca` | `A/admin-document-resend.service.ts` | service `queueAdminDocumentResend@16-81` | KEEP · 3 | P0 · faible | 4 / 4 / 2 | — |
| `F8914ac26d1` | `A/admin-documents.http.ts` | HTTP `createAdminDocumentsHttpHandler@93-653` | KEEP · 3 | P0 · forte | 4 / 10 / 2 | J04 J13 |
| `F5d9d639427` | `A/admin-financial-currency.ts` | module `assertAdminFinancialCurrency@12-24` | KEEP · 3 | P0 · faible | 11 / 0 / 4 | — |
| `F4ede51cb69` | `A/admin-payment-journey.service.ts` | service `buildPaymentJourney@37-231` | KEEP · 3 | P0 · faible | 6 / 7 / 3 | — |
| `F88c3c51d52` | `A/admin-reminder.service.ts` | service `queueDueSponsorshipReviewReminder@183-246` | KEEP · 3 | P0 · faible | 9 / 7 / 5 | — |
| `F80e0738d7c` | `A/admin-stripe-backfill.http.ts` | HTTP `createAdminStripeBackfillHttpHandler@34-131` | KEEP · 3 | P0 · forte | 3 / 3 / 1 | — |
| `F01de70f63d` | `A/admin-stripe-backfill.service.ts` | service `AdminStripeBackfillService@113-371` | KEEP · 3 | P0 · faible | 6 / 3 / 3 | — |
| `F6144a6a47b` | `A/admin-stripe-event.service.ts` | service `getAdminStripeEvent@9-43` | KEEP · 3 | P0 · faible | 4 / 2 / 3 | — |
| `F8bd69d53cb` | `A/business-helpers/checkout.ts` | module `stripeCheckoutSessionStatus@3-11` | KEEP · 3 | P0 · faible | 3 / 0 / 2 | — |
| `F87e4057a4b` | `A/business-helpers/contribution-reference.ts` | module `createContributionReferenceHelpers@43-58` | KEEP · 3 | P0 · faible | 4 / 1 / 2 | — |
| `Ffb321ac3ab` | `A/checkout-operations.service.ts` | service `createDurableCheckoutService@61-269` | KEEP · 3 | P0 · faible | 13 / 3 / 8 | J01 |
| `F995bb9c807` | `A/checkout-payment-facts.ts` | module `confirmedCheckoutSessionPaymentFacts@7-38` | KEEP · 3 | P0 · faible | 3 / 2 / 0 | — |
| `Fa8c0cdc577` | `A/contribution-payment-state.ts` | module `paymentStatusPredecessors@12-22` | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `F1366d3f772` | `A/contributions-persistence-helpers.ts` | module `allowedSponsorFeedStatuses@14-19` | KEEP · 3 | P0 · faible | 9 / 1 / 0 | — |
| `F77bf5b73bb` | `A/contributions-persistence-mappers.ts` | module `mapAdminContributionRow@74-104` | KEEP · 3 | P0 · faible | 3 / 2 / 0 | — |
| `F96018da592` | `A/contributions-read.repository.ts` | repository `getAdminContributionsSummary@51-126` | KEEP · 3 | P0 · faible | 5 / 7 / 2 | — |
| `F523efa171a` | `A/contributions-write.repository.ts` | repository `upsertCheckoutSessionFromWebhook@222-386` | KEEP · 3 | P0 · faible | 9 / 5 / 5 | — |
| `F79aa565d65` | `A/expense-creation-receipts.repository.ts` | repository `readAdminExpenseCreateReceipt@55-78` | KEEP · 3 | P0 · faible | 3 / 2 / 1 | — |
| `F0e10baf2d2` | `A/fund-contributions.repository.ts` | repository | KEEP · 3 | P0 · faible | 70 / 18 / 31 | — |
| `Fb04157188e` | `A/fund-expenses.repository.ts` | repository `updateAdminExpense@442-588` | KEEP · 3 | P0 · faible | 5 / 7 / 3 | — |
| `Fc2d41b8c13` | `A/fund-refund-projection.ts` | module `effectiveRefundsSql@2-28` | KEEP · 3 | P0 · faible | 4 / 0 / 0 | — |
| `Fa62fa2c6db` | `A/fund-refunds.ts` | module `resolveRefundedAmountMinor@4-10` | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `F66e985b238` | `A/public-allocations.repository.ts` | repository `getLatestPublicAllocations@22-62` | KEEP · 3 | P0 · faible | 1 / 3 / 0 | — |
| `Fab1774db26` | `A/sponsorship-document-pdf.service.ts` | service `renderSponsorshipCreditNotePdf@453-521` | KEEP · 3 | P0 · faible | 6 / 1 / 4 | — |
| `F67b784c38f` | `A/sponsorship-documents/contracts.ts` | contrat `CreateSponsorshipInvoiceInput@1-9` | KEEP · 3 | P0 · faible | 3 / 0 / 0 | — |
| `Fec20878863` | `A/sponsorship-documents/credit-notes.repository.ts` | repository `createSponsorshipCreditNoteForRefund@52-191` | KEEP · 3 | P0 · faible | 6 / 5 / 3 | J13 |
| `F8e83f067c7` | `A/sponsorship-documents/invoices.backfill.ts` | module `backfillMissingSponsorshipInvoices@37-171` | KEEP · 3 | P0 · faible | 4 / 4 / 3 | — |
| `Faca396dc3c` | `A/sponsorship-documents/invoices.read.ts` | module `listAdminSponsorshipInvoices@97-243` | KEEP · 3 | P0 · faible | 7 / 5 / 5 | — |
| `Fdd69b0d728` | `A/sponsorship-documents/invoices.write.ts` | module `issueSponsorshipInvoice@75-240` | KEEP · 3 | P0 · faible | 5 / 7 / 3 | J04 |
| `Ffec41c4373` | `A/sponsorship-documents/queries.ts` | module `sponsorshipCreditNoteSelect@27-52` | KEEP · 3 | P0 · faible | 5 / 0 / 2 | — |
| `F75e81fd00a` | `A/sponsorship-invoice-config.ts` | module `loadSponsorshipInvoiceConfig@13-36` | KEEP · 3 | P0 · faible | 7 / 0 / 3 | — |
| `Fb4ca4f3812` | `A/sponsorship-invoice.mapping.ts` | module `parseLineItems@102-146` | KEEP · 3 | P0 · faible | 8 / 1 / 3 | — |
| `F8da6e8aa69` | `A/sponsorship-invoices.repository.ts` | repository | KEEP · 3 | P0 · faible | 19 / 6 / 11 | — |
| `F74f9c38109` | `A/stripe-backfill.cli.ts` | module `parseArgs@93-275` | KEEP · 3 | P0 · faible | 2 / 1 / 1 | — |
| `F742745e1e8` | `A/stripe-backfill.service.ts` | service `runStripeBackfill@20-40` | KEEP · 3 | P0 · faible | 8 / 7 / 6 | — |
| `Feff4b729be` | `A/stripe-backfill/checkout.ts` | module `backfillPaymentIntentTransaction@147-238` | KEEP · 3 | P0 · faible | 1 / 12 / 0 | — |
| `Fc08193e1ed` | `A/stripe-backfill/contracts.ts` | contrat `StripeBackfillSummary@20-58` | KEEP · 3 | P0 · faible | 7 / 0 / 0 | — |
| `Fe299f25a14` | `A/stripe-backfill/disputes.ts` | module `backfillDisputes@40-91` | KEEP · 3 | P0 · faible | 2 / 5 / 1 | — |
| `F2a7aaaa9ad` | `A/stripe-backfill/repository.ts` | module `insertBackfilledFundTransaction@72-160` | KEEP · 3 | P0 · faible | 3 / 2 / 0 | — |
| `Fcd6a36c98f` | `A/stripe-backfill/shared.ts` | module `syntheticStripeEventId@4-7` | KEEP · 3 | P0 · faible | 3 / 0 / 0 | — |
| `Fbccba6a256` | `A/stripe-backfill/summary.ts` | module `emptySummary@7-51` | KEEP · 3 | P0 · faible | 3 / 1 / 0 | — |
| `Fcac08b76d5` | `A/stripe-checkout-config.ts` | module `simulatedCheckoutEnabled@2-18` | KEEP · 3 | P0 · faible | 2 / 0 / 1 | — |
| `Fb2c81645be` | `A/stripe-disputes.service.ts` | service `reconcileStripeDispute@34-253` | KEEP · 3 | P0 · faible | 3 / 2 / 1 | — |
| `F45745532c1` | `A/stripe-event-projection.ts` | module `projectObject@61-83` | KEEP · 3 | P0 · faible | 5 / 0 / 1 | — |
| `F7537fbd018` | `A/stripe-event-records.repository.ts` | repository `insertStripeEventRecord@10-43` | KEEP · 3 | P0 · faible | 4 / 1 / 2 | — |
| `F20b8e626d3` | `A/stripe-events.repository.ts` | repository `withStripeEventProcessing@21-146` | KEEP · 3 | P0 · faible | 4 / 1 / 3 | J03 |
| `Fe37920011d` | `A/stripe-object-normalization.ts` | module `buildBalanceData@61-89` | KEEP · 3 | P0 · faible | 11 / 0 / 1 | — |
| `Fc450b09e20` | `A/stripe-project-scope.ts` | module `stripeEventBelongsToProject@33-89` | KEEP · 3 | P0 · faible | 7 / 0 / 0 | — |
| `F640eeaaedc` | `A/stripe-refunds.service.ts` | service `syncStripeChargeRefunds@112-283` | KEEP · 3 | P0 · faible | 5 / 5 / 2 | — |
| `Fd769a732b0` | `A/stripe-webhook.http.ts` | HTTP `createStripeWebhookHttpHandler@24-77` | KEEP · 3 | P0 · forte | 2 / 3 / 1 | J03 J13 |
| `F9a998b8afb` | `A/stripe-webhook.service.ts` | service `processStripeWebhook@67-144` | KEEP · 3 | P0 · faible | 12 / 4 / 10 | J03 |
| `F094615beed` | `A/stripe-webhook/checkout-handlers.ts` | module `handleStripeCheckoutEvent@53-100` | KEEP · 3 | P0 · faible | 4 / 6 / 1 | J03 |
| `F688cbae8f4` | `A/stripe-webhook/event-time.ts` | module `toIsoFromUnix@1-2` | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `F86814cd582` | `A/stripe-webhook/financial-handlers.ts` | module `handleStripeFinancialEvent@32-263` | KEEP · 3 | P0 · faible | 4 / 11 / 2 | J03 |
| `Fde7ecc16dc` | `A/stripe-webhook/refund-handlers.ts` | module `reconcileStripeRefundEvent@14-119` | KEEP · 3 | P0 · faible | 1 / 3 / 0 | J13 |
| `F6dfcff72ef` | `A/stripe-webhook/sponsorship-payment-finalization.ts` | module `finalizeSponsorshipPayment@32-122` | KEEP · 3 | P0 · faible | 4 / 7 / 1 | J02 J04 |
| `Fe067075ecf` | `W/components/admin-stripe-backfill/admin-stripe-backfill.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F5e77ec2592` | `W/components/admin-stripe-backfill/admin-stripe-backfill.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fa86556120b` | `W/components/admin-stripe-backfill/admin-stripe-backfill.component.ts` | Component `AdminStripeBackfillComponent@30-338` | KEEP · 3 | P0 · faible | 1 / 9 / 0 | — |
| `F827edec2b4` | `W/pages/admin-contributions-page/admin-contributions-browser.ts` | module `adminContributionsBrowser@7-30` | KEEP · 3 | P0 · faible | 2 / 0 / 1 | — |
| `F6846b6c80c` | `W/pages/admin-contributions-page/admin-contributions-controller.ts` | module `AdminContributionsController@16-199` | KEEP · 3 | P0 · faible | 3 / 4 / 2 | — |
| `F653461031a` | `W/pages/admin-contributions-page/admin-contributions-detail.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fc41c061ae7` | `W/pages/admin-contributions-page/admin-contributions-detail.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F0c5b168629` | `W/pages/admin-contributions-page/admin-contributions-detail.component.ts` | Component `AdminContributionsDetailComponent@18-46` | KEEP · 3 | P0 · faible | 1 / 8 / 0 | — |
| `F69a5af0197` | `W/pages/admin-contributions-page/admin-contributions-export-workflow.ts` | module `AdminContributionsExportWorkflow@11-85` | KEEP · 3 | P0 · faible | 2 / 2 / 1 | — |
| `F5c4c51583b` | `W/pages/admin-contributions-page/admin-contributions-export.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fb28c9672d6` | `W/pages/admin-contributions-page/admin-contributions-export.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F1e4bf23477` | `W/pages/admin-contributions-page/admin-contributions-export.component.ts` | Component `AdminContributionsExportComponent@5-22` | KEEP · 3 | P0 · faible | 1 / 5 / 0 | — |
| `F7b575cef4b` | `W/pages/admin-contributions-page/admin-contributions-filters.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F3a96c35ca2` | `W/pages/admin-contributions-page/admin-contributions-filters.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F245ef47ef5` | `W/pages/admin-contributions-page/admin-contributions-filters.component.ts` | Component `AdminContributionsFiltersComponent@15-59` | KEEP · 3 | P0 · faible | 1 / 6 / 0 | — |
| `F33c7892115` | `W/pages/admin-contributions-page/admin-contributions-list.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F92a7a633fb` | `W/pages/admin-contributions-page/admin-contributions-list.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F20704fe1d5` | `W/pages/admin-contributions-page/admin-contributions-list.component.ts` | Component `AdminContributionsListComponent@14-36` | KEEP · 3 | P0 · faible | 1 / 7 / 0 | — |
| `Fa04c9bdf40` | `W/pages/admin-contributions-page/admin-contributions-page.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F6550b78ab9` | `W/pages/admin-contributions-page/admin-contributions-page.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff6d2c3f27e` | `W/pages/admin-contributions-page/admin-contributions-page.component.ts` | page `AdminContributionsPageComponent@44-345` | MERGE · 3 | P0 · forte | 1 / 23 / 0 | J03 |
| `F70afeb534b` | `W/pages/admin-contributions-page/admin-contributions-summary.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fd183a5d1d0` | `W/pages/admin-contributions-page/admin-contributions-summary.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F3f54d1d109` | `W/pages/admin-contributions-page/admin-contributions-summary.component.ts` | Component `AdminContributionsSummaryComponent@6-22` | KEEP · 3 | P0 · faible | 1 / 6 / 0 | — |
| `F0e92ba1a5e` | `W/pages/admin-contributions-page/admin-contributions-view.ts` | module `ContributionRowView@7-18` | KEEP · 3 | P0 · faible | 5 / 1 / 0 | — |
| `F86b198c568` | `W/pages/admin-contributions-page/admin-contributions.contracts.ts` | contrat `AdminContributionsExportPorts@18-29` | KEEP · 3 | P0 · faible | 2 / 3 / 0 | — |
| `Fbe284e55c1` | `W/pages/admin-expenses-page/admin-expense-card.component.ts` | Component `AdminExpenseCardComponent@24-121` | KEEP · 3 | P0 · faible | 1 / 9 / 0 | — |
| `Fd67f65e478` | `W/pages/admin-expenses-page/admin-expense-create.component.ts` | Component `AdminExpenseCreateComponent@17-71` | KEEP · 3 | P0 · faible | 1 / 5 / 0 | — |
| `F0ec82def6b` | `W/pages/admin-expenses-page/admin-expense-fields.css` | CSS | KEEP · 3 | P0 · moyenne | 2 / 0 / 0 | — |
| `Fb374a9923a` | `W/pages/admin-expenses-page/admin-expense-filters.component.ts` | Component `AdminExpenseFiltersComponent@18-79` | KEEP · 3 | P0 · faible | 1 / 6 / 0 | — |
| `F231eaee76a` | `W/pages/admin-expenses-page/admin-expense-form-fields.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F4818b071da` | `W/pages/admin-expenses-page/admin-expense-form-fields.component.ts` | Component `AdminExpenseFormFieldsComponent@22-76` | KEEP · 3 | P0 · faible | 2 / 7 / 0 | — |
| `F363a7a9cc6` | `W/pages/admin-expenses-page/admin-expense-panels.css` | CSS | KEEP · 3 | P0 · moyenne | 2 / 0 / 0 | — |
| `Fd2e48a80d0` | `W/pages/admin-expenses-page/admin-expense-presentation.types.ts` | module `ExpenseEdit@4-15` | KEEP · 3 | P0 · faible | 11 / 1 / 0 | — |
| `F0c20126b1b` | `W/pages/admin-expenses-page/admin-expenses-mutation-workflow.ts` | module `AdminExpensesMutationWorkflow@28-344` | KEEP · 3 | P0 · faible | 2 / 6 / 1 | — |
| `F9c1c334100` | `W/pages/admin-expenses-page/admin-expenses-page.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fc455497dac` | `W/pages/admin-expenses-page/admin-expenses-page.component.ts` | page `AdminExpensesPageComponent@42-524` | MERGE · 3 | P0 · forte | 1 / 20 / 0 | J14 |
| `Fba73bfc247` | `W/pages/admin-expenses-page/admin-expenses-read-controller.ts` | module `AdminExpensesReadController@19-189` | KEEP · 3 | P0 · faible | 4 / 4 / 2 | — |
| `F974f442242` | `W/pages/admin-expenses-page/admin-expenses.contracts.ts` | contrat `AdminExpensesMutationPorts@33-49` | KEEP · 3 | P0 · faible | 2 / 4 / 0 | — |
| `F63c0cb1875` | `W/pages/admin-invoices-page/admin-document-delivery.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F5e4c63bd45` | `W/pages/admin-invoices-page/admin-document-delivery.component.ts` | Component `AdminDocumentDeliveryComponent@17-144` | KEEP · 3 | P0 · faible | 1 / 6 / 0 | — |
| `Fa5e0308798` | `W/pages/admin-invoices-page/admin-document-email-status.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ffc40542a66` | `W/pages/admin-invoices-page/admin-document-email-status.component.ts` | Component `AdminDocumentEmailStatusComponent@10-45` | KEEP · 3 | P0 · faible | 2 / 1 / 0 | — |
| `F2f0487d88f` | `W/pages/admin-invoices-page/admin-invoice-detail.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F5dfca5b0ba` | `W/pages/admin-invoices-page/admin-invoice-detail.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F9f89bf43ec` | `W/pages/admin-invoices-page/admin-invoice-detail.component.ts` | Component `AdminInvoiceDetailComponent@25-60` | KEEP · 3 | P0 · faible | 1 / 10 / 0 | — |
| `F8b6765ebbb` | `W/pages/admin-invoices-page/admin-invoice-list.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F49a6a857fa` | `W/pages/admin-invoices-page/admin-invoice-list.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F2509515385` | `W/pages/admin-invoices-page/admin-invoice-list.component.ts` | Component `AdminInvoiceListComponent@15-36` | KEEP · 3 | P0 · faible | 1 / 8 / 0 | — |
| `F44c8f4ac78` | `W/pages/admin-invoices-page/admin-invoice.models.ts` | contrat `AdminInvoiceDetailView@47-65` | KEEP · 3 | P0 · faible | 7 / 1 / 0 | — |
| `Fca981d56b4` | `W/pages/admin-invoices-page/admin-invoices-page.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F0532b82f53` | `W/pages/admin-invoices-page/admin-invoices-page.component.ts` | page `AdminInvoicesPageComponent@40-513` | MERGE · 3 | P0 · forte | 1 / 19 / 0 | J04 |
| `Ff3aac8e496` | `W/pages/admin-invoices-page/admin-invoices-presentation.ts` | module `AdminInvoicesPresentation@36-145` | KEEP · 3 | P0 · faible | 1 / 2 / 0 | — |
| `F4ebe538d76` | `W/services/admin-document-delivery-browser.ts` | module `adminDocumentDeliveryBrowser@8-33` | KEEP · 3 | P0 · faible | 8 / 0 / 1 | — |
| `F166debf9af` | `W/services/admin-document-delivery-controller.ts` | module `AdminDocumentDeliveryController@67-788` | KEEP · 3 | P0 · faible | 2 / 7 / 1 | — |
| `Fcf1d83bf8a` | `W/services/admin-document-pdf-download-controller.ts` | module `AdminDocumentPdfDownloadController@32-123` | KEEP · 3 | P0 · faible | 1 / 4 / 0 | — |
| `F53dc5c648c` | `W/services/admin-financial-capabilities.ts` | module `adminFinancialCapabilities@6-33` | KEEP · 3 | P0 · faible | 3 / 1 / 1 | — |
| `F61fafe99f5` | `W/services/admin-financial-translations.ts` | module `registerAdminFinancialTranslations@9-19` | KEEP · 3 | P0 · faible | 1 / 3 / 0 | — |
| `F4fa5e01830` | `W/services/admin-invoice-backfill-controller.ts` | module `AdminInvoiceBackfillController@34-125` | KEEP · 3 | P0 · faible | 2 / 4 / 0 | — |
| `F7e2eb4a8ea` | `W/services/funding-admin-accounting.client.ts` | client `FundingAdminAccountingClient@19-177` | KEEP · 3 | P0 · faible | 2 / 3 / 1 | J14 |
| `F8ed9cddb0f` | `W/services/funding-admin-documents.client.ts` | client `FundingAdminDocumentsClient@23-204` | KEEP · 3 | P0 · faible | 1 / 3 / 0 | J04 J13 |
| `Ff702d85579` | `V/assets/i18n/admin-finance.en.json` | i18n | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `F57ffd4d77c` | `V/assets/i18n/admin-finance.fr-CA.json` | i18n | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `F16e786e102` | `V/assets/i18n/admin-financial-safety.en.json` | i18n | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `F2994cea022` | `V/assets/i18n/admin-financial-safety.fr-CA.json` | i18n | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `Fc038c279b9` | `C/admin-contributions.ts` | module `AdminDashboardResponse@63-95` | KEEP · 3 | P0 · faible | 1 / 3 / 0 | — |
| `Fc0716a3358` | `C/admin-expenses.ts` | module `AdminExpenseCreateRequest@70-84` | KEEP · 3 | P0 · faible | 2 / 1 / 0 | — |
| `F1a646c1361` | `C/admin-payment-journey.ts` | module `AdminPaymentJourney@14-31` | KEEP · 3 | P0 · faible | 3 / 2 / 0 | — |
| `Ff7df59e22e` | `C/admin-stripe-backfill.ts` | module `AdminStripeBackfillRun@16-26` | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `F4300fed0f2` | `C/admin-stripe-event.ts` | module `AdminStripeEvent@2-10` | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `F1a4c1b20e1` | `C/checkout.ts` | module `CheckoutConsentPayload@6-17` | KEEP · 3 | P0 · faible | 2 / 4 / 0 | J01 J03 |
| `Fcd3c7bde0f` | `C/contribution-amounts.ts` | module `isValidPersonalContributionAmount@4-14` | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `F83421a5365` | `C/contribution-contracts.ts` | contrat `ContributionType@1` | KEEP · 3 | P0 · faible | 7 / 0 / 0 | — |
| `F381652c1af` | `C/sponsorship-documents.ts` | module `AdminSponsorshipCreditNoteRecord@8-37` | KEEP · 3 | P0 · faible | 3 / 0 / 0 | J04 J13 |
| `Fd17ff67673` | `T/admin-accounting-http.test.mjs` | test Node `fixture@29-207` | KEEP · 3 | P0 · faible | 0 / 5 / 0 | — |
| `F3e48299835` | `T/admin-contributions-controller.test.mjs` | test Node `test@90-130` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F93abe1f607` | `T/admin-contributions-export-workflow.test.mjs` | test Node `test@254-324` | KEEP · 3 | P0 · moyenne | 0 / 4 / 0 | — |
| `F82bd17b5ec` | `T/admin-contributions-export.test.mjs` | test Node `test@16-56` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F4796c4f372` | `T/admin-contributions-http.test.mjs` | test Node `fixture@23-101` | KEEP · 3 | P0 · moyenne | 0 / 4 / 0 | — |
| `F1a14371282` | `T/admin-document-delivery-controller.test.mjs` | test Node `fixture@82-165` | KEEP · 3 | P0 · moyenne | 0 / 4 / 0 | — |
| `F4642e6ac3d` | `T/admin-document-resend-receipts-http.test.mjs` | test Node `fixture@18-87` | KEEP · 3 | P0 · faible | 0 / 2 / 0 | — |
| `Fbb84a84569` | `T/admin-documents-http.test.mjs` | test Node `fixture@64-181` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `F180b3cb53a` | `T/admin-expenses-mutation-workflow.test.mjs` | test Node `fixture@80-175` | KEEP · 3 | P0 · moyenne | 0 / 4 / 0 | — |
| `Fe7e139c525` | `T/admin-expenses-read-controller.test.mjs` | test Node `test@105-166` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F9b7da0d66f` | `T/admin-financial-capabilities.test.mjs` | test Node `test@37-72` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F10212b1953` | `T/admin-payment-followup.test.mjs` | test Node `test@517-567` | KEEP · 3 | P0 · faible | 0 / 4 / 0 | — |
| `F1341a83494` | `T/admin-payment-journey.test.mjs` | test Node `test@227-281` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fd0d9126af8` | `T/admin-sponsorship-search.test.mjs` | test Node `test@6-29` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `Ff4d704587d` | `T/admin-stripe-backfill-http.test.mjs` | test Node `fixture@13-89` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `Fc738f71d9c` | `T/admin-stripe-backfill.test.mjs` | test Node `test@10-30` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `F7411371b11` | `T/admin-stripe-event.test.mjs` | test Node `test@9-19` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `Fbe1212bc62` | `T/contribution-amounts.test.mjs` | test Node `test@19-44` | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `F725e206c4e` | `T/contributions-persistence-boundaries.test.mjs` | test Node `test@101-179` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F4cb374f33d` | `T/contributions-write-boundaries.test.mjs` | test Node `test@141-192` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F79b3e0cb7a` | `T/dev-web-stripe.test.mjs` | test Node `fixture@32-118` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `F587fe736f5` | `T/e2e-accounting-seed.test.mjs` | test Node `test@163-242` | KEEP · 3 | P0 · faible | 0 / 2 / 0 | — |
| `F453df4cddc` | `T/e2e-stripe-stub-seed.test.mjs` | test Node `test@59-130` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `F1fe73c5afc` | `T/funding-admin-accounting-client.test.mjs` | test Node `test@8-17` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F60ab1401e7` | `T/identity/admin-stripe-backfill-journey.spec.ts` | Playwright `test@7-273` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `F6a856d4a2c` | `T/identity/financial-access-revocation.spec.ts` | Playwright `test@343-548` | KEEP · 3 | P0 · faible | 0 / 2 / 0 | — |
| `F26c221aab1` | `T/identity/private-contributions-export.spec.ts` | Playwright `test@10-355` | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `Fcde9c5b11b` | `T/identity/stripe-provider.d.mts` | support test `startIdentityStripeProvider@1-6` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `Fc1237b3347` | `T/identity/stripe-provider.mjs` | support test `startIdentityStripeProvider@6-113` | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `Fb10314ac58` | `T/integration/admin-financial-currencies.integration.mjs` | intégration `test@17-207` | KEEP · 3 | P0 · faible | 0 / 5 / 0 | — |
| `F99b66ff3c2` | `T/integration/admin-inspection.integration.mjs` | intégration `test@11-99` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `Fd5730b8a73` | `T/integration/admin-payment-followup.integration.mjs` | intégration `test@19-202` | KEEP · 3 | P0 · faible | 0 / 10 / 0 | — |
| `F4bb057de59` | `T/integration/admin-stripe-backfill.integration.mjs` | intégration `test@13-531` | KEEP · 3 | P0 · moyenne | 0 / 5 / 0 | — |
| `F246198e580` | `T/integration/checkout-idempotency.integration.mjs` | intégration `test@165-698` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | J01 |
| `Fa04fc6a0b4` | `T/integration/contributions-persistence-boundaries.integration.mjs` | intégration `test@13-142` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `Ffe353cc67c` | `T/integration/contributions-write-boundaries.integration.mjs` | intégration `test@95-299` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `F5543a2bb27` | `T/integration/document-resend.integration.mjs` | intégration `test@42-298` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `Fde72e65012` | `T/integration/expense-creation-receipts.integration.mjs` | intégration `test@88-381` | KEEP · 3 | P0 · moyenne | 0 / 5 / 0 | — |
| `Fbcb7d080df` | `T/integration/finance-delivery-finalization.integration.mjs` | intégration `test@133-341` | KEEP · 3 | P0 · faible | 0 / 6 / 0 | — |
| `F50129de317` | `T/integration/funding-payment-trust.integration.mjs` | intégration `test@102-354` | KEEP · 3 | P0 · faible | 0 / 4 / 0 | — |
| `F3094dea354` | `T/integration/historical-payment-recovery.integration.mjs` | intégration `test@100-332` | KEEP · 3 | P0 · faible | 0 / 4 / 0 | — |
| `Fd51777d0c1` | `T/integration/private-contributions-export.integration.mjs` | intégration `test@21-81` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `Fd42f29b1a3` | `T/integration/reference-recovery.integration.mjs` | intégration `test@10-145` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F382ec167d3` | `T/integration/sponsorship-credit-notes.integration.mjs` | intégration `test@18-274` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fffd4a5a80a` | `T/integration/sponsorship-invoice-benefits.integration.mjs` | intégration `test@73-686` | KEEP · 3 | P0 · faible | 0 / 9 / 0 | J02 J04 |
| `F17bcc85207` | `T/integration/sponsorship-payment-activation.integration.mjs` | intégration `test@234-645` | KEEP · 3 | P0 · faible | 0 / 9 / 0 | — |
| `F02059fca0f` | `T/integration/sponsorship-persistence-boundaries.integration.mjs` | intégration `test@35-620` | KEEP · 3 | P0 · moyenne | 0 / 4 / 0 | — |
| `Fb2426b67ab` | `T/integration/stripe-event-recovery.integration.mjs` | intégration `test@55-584` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `F4613924853` | `T/integration/stripe-financial-integrity.integration.mjs` | intégration `test@190-652` | KEEP · 3 | P0 · faible | 0 / 9 / 0 | — |
| `F4fe5247eaa` | `T/integration/stripe-reconciliation-regressions.integration.mjs` | intégration `test@239-863` | KEEP · 3 | P0 · faible | 0 / 11 / 0 | J03 J15 |
| `Fc6a9743e35` | `T/integration/stripe-refund-events.integration.mjs` | intégration `test@190-571` | KEEP · 3 | P0 · faible | 0 / 7 / 0 | J13 |
| `F343c6c5c31` | `T/playwright-accounting-ui.config.mjs` | support test | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `F38c1f46a67` | `T/playwright/admin-allocation-create-ui.spec.ts` | Playwright `test@433-543` | KEEP · 3 | P0 · faible | 0 / 2 / 0 | — |
| `F14ded28f86` | `T/playwright/admin-allocation-edit-ui.spec.ts` | Playwright `test@364-493` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `Fd6783d8346` | `T/playwright/admin-contributions-ui.spec.ts` | Playwright `test@800-954` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `Fc9b2274393` | `T/playwright/admin-contributions.spec.ts` | Playwright `test@27-72` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `Ff0779c1abd` | `T/playwright/admin-document-resend-ui.spec.ts` | Playwright `test@766-923` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `Ff0da844cb9` | `T/playwright/admin-expenses.spec.ts` | Playwright `test@38-112` | KEEP · 3 | P0 · faible | 0 / 2 / 0 | — |
| `F971fec0bf3` | `T/playwright/admin-financial-capabilities.ui.spec.ts` | Playwright `test@206-317` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `F09cf4f4a01` | `T/playwright/admin-refund-integrity.spec.ts` | Playwright `test@47-88` | KEEP · 3 | P0 · faible | 0 / 3 / 0 | — |
| `F4d214dfc1a` | `T/playwright/admin-stripe-backfill-ui.spec.ts` | Playwright `setup@7-125` | KEEP · 3 | P0 · faible | 0 / 2 / 0 | — |
| `F1eff856150` | `T/playwright/checkout-response-recovery-acceptance.spec.ts` | Playwright `test@35-292` | KEEP · 3 | P0 · faible | 0 / 7 / 0 | J01 |
| `Fb94d3a54db` | `T/playwright/contribution-journey-acceptance.spec.ts` | Playwright `test@102-364` | KEEP · 3 | P0 · faible | 0 / 7 / 0 | — |
| `F62a83a79ee` | `T/playwright/document-resend-acceptance.spec.ts` | Playwright `test@21-379` | KEEP · 3 | P0 · faible | 0 / 7 / 0 | — |
| `Fad57f82242` | `T/playwright/funding-accounting-integrity.spec.ts` | Playwright `test@179-296` | KEEP · 3 | P0 · faible | 0 / 5 / 0 | — |
| `Fd4f9b9772d` | `T/playwright/historical-payment-recovery-acceptance.spec.ts` | Playwright `test@35-396` | KEEP · 3 | P0 · moyenne | 0 / 8 / 0 | — |
| `F5ba73e6bb4` | `T/playwright/payment-recovery-acceptance.spec.ts` | Playwright `test@39-360` | KEEP · 3 | P0 · faible | 0 / 7 / 0 | — |
| `Fd860524ae3` | `T/playwright/payment-recovery-ui.spec.ts` | Playwright `test@5-66` | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `F42144da08c` | `T/playwright/personal-contribution-acceptance.spec.ts` | Playwright `test@49-437` | KEEP · 3 | P0 · faible | 0 / 5 / 0 | — |
| `Fbf257678ef` | `T/playwright/publication-payment-ineligibility-acceptance.spec.ts` | Playwright `test@54-766` | KEEP · 3 | P0 · faible | 0 / 14 / 0 | — |
| `F68949a2acc` | `T/playwright/refund-journey-acceptance.spec.ts` | Playwright `test@49-511` | KEEP · 3 | P0 · faible | 0 / 7 / 0 | — |
| `F486d8b4840` | `T/playwright/refund-status-recovery-acceptance.spec.ts` | Playwright `test@50-381` | KEEP · 3 | P0 · faible | 0 / 8 / 0 | J13 |
| `Ff129102e32` | `T/playwright/stripe-backfill-reconciliation.spec.ts` | Playwright `test@87-128` | KEEP · 3 | P0 · faible | 0 / 4 / 0 | — |
| `Fe83a482a35` | `T/playwright/support/acceptance-checkout-gate.ts` | support test `prepareCheckoutGate@6-64` | KEEP · 3 | P0 · faible | 1 / 1 / 0 | — |
| `F8d2f116364` | `T/playwright/support/contribution-toasts.ts` | support test `dismissContributionToasts@4-17` | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `F2f3f57277c` | `T/playwright/support/payment-journey.ts` | support test `expectCompletedPaymentJourney@104-148` | KEEP · 3 | P0 · faible | 3 / 5 / 0 | — |
| `F19e56dcede` | `T/playwright/support/public-financial-accessibility.ts` | support test `installPublicFinancialAccessibilityFixtures@50-97` | KEEP · 3 | P0 · faible | 1 / 2 / 0 | — |
| `F098b57037c` | `T/playwright/support/sandbox-payment.fixtures.ts` | support test `sandboxPaymentFixtures@23-195` | KEEP · 3 | P0 · faible | 2 / 2 / 0 | — |
| `Ffbd390a43d` | `T/playwright/support/stripe-backfill-cli.ts` | support test `runStripeBackfill@40-65` | KEEP · 3 | P0 · moyenne | 2 / 1 / 0 | — |
| `F65e737f1ea` | `T/playwright/support/stripe-stub-client.d.mts` | support test `updateStripeBalanceTransaction@14-17` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `F44091d7c87` | `T/playwright/support/stripe-stub-client.mjs` | support test `post@16-27` | KEEP · 3 | P0 · faible | 4 / 0 / 0 | — |
| `F70ee91bd04` | `T/playwright/support/stripe-webhook.ts` | support test `buildChargeRefundedEvent@146-183` | KEEP · 3 | P0 · faible | 14 / 1 / 0 | — |
| `F5a5593d35d` | `T/playwright/webhook-idempotence.spec.ts` | Playwright `test@76-152` | KEEP · 3 | P0 · faible | 0 / 4 / 0 | — |
| `F6f95390f12` | `T/playwright/webhook-ordering-and-backfill.spec.ts` | Playwright `test@82-149` | KEEP · 3 | P0 · faible | 0 / 4 / 0 | — |
| `F70631bb74b` | `T/playwright/webhook-recovery-acceptance.spec.ts` | Playwright `test@42-459` | KEEP · 3 | P0 · faible | 0 / 8 / 0 | — |
| `Fb9a79e4175` | `T/sponsorship-credit-notes.repository.test.mjs` | test Node `test@77-143` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F43c47d028a` | `T/sponsorship-document-pdf.test.mjs` | test Node `test@9-63` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `Fcf6f93232f` | `T/sponsorship-invoice-config.test.mjs` | test Node `test@106-213` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `Ff8c869fd2c` | `T/sponsorship-invoice-mapping.test.mjs` | test Node `test@337-394` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `Fd3b8cc98b6` | `T/sponsorship-invoice-read-persistence.test.mjs` | test Node `test@141-235` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `Fd4ba43c212` | `T/sponsorship-invoices-backfill.test.mjs` | test Node `test@137-242` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F4018a7729a` | `T/sponsorship-invoices-write.test.mjs` | test Node `emit@28-69` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | J04 |
| `F733b767f3e` | `T/stripe-backfill-phases.test.mjs` | test Node `test@291-471` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F0463302e7b` | `T/stripe-cli.test.mjs` | test Node `test@57-82` | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `F473fb4acac` | `T/stripe-disputes-service.test.mjs` | test Node `fixture@5-65` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F7d5e8645d4` | `T/stripe-events-resend.test.mjs` | test Node `test@95-121` | KEEP · 3 | P0 · faible | 0 / 2 / 0 | — |
| `F680d84a204` | `T/stripe-object-normalization.test.mjs` | test Node `test@91-131` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F26bbebdb81` | `T/stripe-stub-checkout.test.mjs` | test Node `test@29-191` | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `F7af00546d3` | `T/stripe-stub-disputes.test.mjs` | test Node `test@6-196` | KEEP · 3 | P0 · faible | 0 / 0 / 0 | — |
| `Ff89c54419e` | `T/stripe-stub-mail.test.mjs` | test Node `test@6-29` | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `F50585afdb3` | `T/stripe-stub-payment-operations.test.mjs` | test Node `test@24-77` | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `F951b35f72c` | `T/stripe-stub/checkout-page.mjs` | support test `styles@9-50` | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `F370b86c02a` | `T/stripe-stub/mail.mjs` | support test `listCapturedMail@3-25` | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `F867be46bd9` | `T/stripe-stub/payment-operations.mjs` | support test `createPaymentOperations@9-116` | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `F66afb48d9d` | `T/stripe-stub/server.mjs` | support test `server@952-1259` | KEEP · 3 | P0 · faible | 0 / 5 / 0 | — |
| `F4f84160875` | `T/stripe-stub/social.mjs` | support test `socialSimulator@19-143` | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `F151e8b0385` | `T/stripe-webhook-http.test.mjs` | test Node `fixture@24-61` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | J03 |
| `Fab72dd72f5` | `T/stripe-webhook-recovery.test.mjs` | test Node `databaseFixture@149-263` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | J03 |
| `Feea23fc91e` | `T/support/admin-accounting-source.mjs` | support test `readAdminAccountingSource@6-30` | KEEP · 3 | P0 · moyenne | 2 / 1 / 0 | — |

### P08 · Courriels (59)

Conserver file, filtres, reçus et réconciliation. Lecture, opérateur pour reprise, test réservé au propriétaire.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `F0c7026b686` | `apps/funding-api/migrations/010_create_email_messages.sql` | SQL `email_messages@3` | KEEP · 1 | P0 · faible | 1 / 0 / 1 | — |
| `F7f224758aa` | `apps/funding-api/migrations/033_add_email_delivery_uncertainty.sql` | SQL | KEEP · 1 | P0 · faible | 0 / 0 / 0 | — |
| `F149636064c` | `A/admin-email-retry.service.ts` | service `retryAdminEmailWithAudit@29-154` | KEEP · 1 | P0 · faible | 4 / 6 / 2 | — |
| `F0af3313704` | `A/admin-email.http.ts` | HTTP `createAdminEmailHttpHandler@80-463` | KEEP · 1 | P0 · forte | 3 / 4 / 1 | J15 |
| `F5ed5748d87` | `A/email-delivery-reconciliation.repository.ts` | repository `reconcileEmailDelivery@5-55` | KEEP · 1 | P0 · faible | 3 / 1 / 2 | — |
| `Fb6e4430506` | `A/email-notification.service.ts` | service `queueEmailConfigurationTest@309-341` | KEEP · 1 | P0 · faible | 27 / 10 / 7 | — |
| `F8aa2e380d4` | `A/email-queue-read.repository.ts` | repository `listAdminEmailQueue@195-240` | KEEP · 1 | P0 · faible | 4 / 3 / 2 | — |
| `F9994a0fd26` | `A/email-queue.persistence.ts` | module `hasEmailMessagesTable@3-11` | KEEP · 1 | P0 · faible | 2 / 0 / 0 | — |
| `Fc9dc508726` | `A/email-queue.repository.ts` | repository `insertEmailQueueMessage@92-180` | KEEP · 1 | P0 · faible | 11 / 5 / 5 | — |
| `F4f0923d66a` | `A/email-test.cli.ts` | module `runEmailTestCli@44-95` | KEEP · 1 | P0 · faible | 1 / 1 / 1 | — |
| `F42b5d0fbf7` | `A/email-verify.cli.ts` | module `runEmailVerifyCli@23-46` | KEEP · 1 | P0 · faible | 2 / 1 / 1 | — |
| `Ff9cf54de95` | `A/services/email/email-notification.types.ts` | module `EmailTemplateKey@12-28` | KEEP · 1 | P0 · faible | 5 / 3 / 0 | — |
| `F4578537af3` | `A/services/email/email-queue.service.ts` | service `queueAndProcessEmail@248-329` | KEEP · 1 | P0 · faible | 8 / 6 / 3 | — |
| `F677ed15c5e` | `A/services/email/email-rendering.ts` | module `formatDate@18-33` | KEEP · 1 | P0 · faible | 5 / 0 / 0 | — |
| `Ff801ec5767` | `A/services/email/email.config.ts` | module `loadTransactionalEmailConfig@123-198` | KEEP · 1 | P0 · faible | 3 / 1 / 0 | — |
| `Fe0df14b731` | `A/services/email/email.service.ts` | service `sendTransactionalEmail@201-285` | KEEP · 1 | P0 · faible | 3 / 2 / 1 | — |
| `F48a6a06842` | `A/services/email/email.templates.ts` | module `renderSponsorshipReviewReminderNotification@175-268` | KEEP · 1 | P0 · faible | 1 / 3 / 0 | — |
| `Fb069138f21` | `A/services/email/email.types.ts` | module `TransactionalEmailError@107-124` | KEEP · 1 | P0 · faible | 6 / 0 / 0 | — |
| `F664fc18081` | `A/services/email/index.ts` | module | KEEP · 1 | P0 · faible | 13 / 7 / 2 | — |
| `F9ffb3a09c8` | `A/services/email/sponsorship-documents.templates.ts` | module `renderSponsorshipInvoiceEmail@18-228` | KEEP · 1 | P0 · faible | 1 / 2 / 0 | — |
| `F9184f885dd` | `A/services/email/sponsorship.templates.ts` | module `renderSponsorshipConfirmationEmail@72-139` | KEEP · 1 | P0 · faible | 3 / 4 / 2 | — |
| `F3abcbaa910` | `W/pages/admin-email-queue-page/admin-email-queue-controller.ts` | module `AdminEmailQueueController@31-402` | KEEP · 1 | P0 · faible | 2 / 5 / 1 | — |
| `F0db89e209f` | `W/pages/admin-email-queue-page/admin-email-queue-filters.component.css` | CSS | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff925bc0a2b` | `W/pages/admin-email-queue-page/admin-email-queue-filters.component.html` | HTML | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fbd0e54821b` | `W/pages/admin-email-queue-page/admin-email-queue-filters.component.ts` | Component `AdminEmailQueueFiltersComponent@13-45` | KEEP · 1 | P0 · faible | 1 / 7 / 0 | — |
| `F983c176fa3` | `W/pages/admin-email-queue-page/admin-email-queue-messages.component.css` | CSS | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `Faab54f48b0` | `W/pages/admin-email-queue-page/admin-email-queue-messages.component.html` | HTML | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fc5c449d689` | `W/pages/admin-email-queue-page/admin-email-queue-messages.component.ts` | Component `AdminEmailQueueMessagesComponent@20-60` | KEEP · 1 | P0 · faible | 1 / 9 / 0 | — |
| `F54564dbd2f` | `W/pages/admin-email-queue-page/admin-email-queue-page.component.css` | CSS | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fc86351b210` | `W/pages/admin-email-queue-page/admin-email-queue-page.component.ts` | page `AdminEmailQueuePageComponent@265-279` | KEEP · 1 | P0 · forte | 1 / 16 / 0 | — |
| `F27fb7e3f0c` | `W/pages/admin-email-queue-page/admin-email-queue-presentation.ts` | module `filterEmailQueueMessages@39-62` | KEEP · 1 | P0 · faible | 7 / 1 / 1 | — |
| `F581fa96ba1` | `W/pages/admin-email-queue-page/admin-email-queue-summary.component.css` | CSS | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `F1f38bfa314` | `W/pages/admin-email-queue-page/admin-email-queue-summary.component.html` | HTML | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `F6e1914f8af` | `W/pages/admin-email-queue-page/admin-email-queue-summary.component.ts` | Component `AdminEmailQueueSummaryComponent@6-22` | KEEP · 1 | P0 · faible | 1 / 6 / 0 | — |
| `F8c10be64cd` | `W/services/funding-admin-operations.client.ts` | client `FundingAdminOperationsClient@20-217` | KEEP · 1 | P0 · forte | 1 / 8 / 0 | J15 |
| `F1661fd51ae` | `T/admin-email-http.test.mjs` | test Node `fixture@53-205` | KEEP · 1 | P0 · moyenne | 0 / 3 / 0 | — |
| `Fa1b30d504d` | `T/admin-email-queue-controller.test.mjs` | test Node `test@350-392` | KEEP · 1 | P0 · moyenne | 0 / 2 / 0 | — |
| `F8fe78d846e` | `T/admin-email-queue-presentation.test.mjs` | test Node `test@52-80` | KEEP · 1 | P0 · moyenne | 0 / 1 / 0 | — |
| `F7c5500ca8f` | `T/admin-email-transactions.test.mjs` | test Node `fixture@42-194` | KEEP · 1 | P0 · faible | 0 / 2 / 0 | — |
| `F1335e89369` | `T/email-dns-server.test.mjs` | test Node `test@11-37` | KEEP · 1 | P0 · faible | 0 / 1 / 0 | — |
| `F05c3dbb6cf` | `T/email-dns.test.mjs` | test Node `test@71-125` | KEEP · 1 | P0 · faible | 0 / 3 / 0 | — |
| `F9fe364373f` | `T/email-notification-rendering.test.mjs` | test Node `test@188-259` | KEEP · 1 | P0 · moyenne | 0 / 1 / 0 | — |
| `F568f936da7` | `T/email-queue-delivery.test.mjs` | test Node `test@280-347` | KEEP · 1 | P0 · moyenne | 0 / 2 / 0 | — |
| `F824cb0aee7` | `T/email-queue-read-persistence-boundaries.test.mjs` | test Node `test@148-205` | KEEP · 1 | P0 · moyenne | 0 / 2 / 0 | — |
| `F8963870b23` | `T/email-smtp.test.mjs` | test Node `test@193-264` | KEEP · 1 | P0 · moyenne | 0 / 3 / 0 | — |
| `F14e5b6698f` | `T/identity/email-uncertain-reconciliation-journey.spec.ts` | Playwright `test@19-248` | KEEP · 1 | P0 · faible | 0 / 5 / 0 | J15 |
| `Fbe1b3b6ad2` | `T/identity/setup-email-journey.spec.ts` | Playwright `test@115-525` | KEEP · 1 | P0 · faible | 0 / 4 / 0 | — |
| `Fcb35facdae` | `T/integration/admin-email-context.integration.mjs` | intégration `test@65-381` | KEEP · 1 | P0 · faible | 0 / 3 / 0 | — |
| `Ff61586e575` | `T/integration/admin-email-retry-audit.integration.mjs` | intégration `test@12-192` | KEEP · 1 | P0 · moyenne | 0 / 4 / 0 | — |
| `Fe427bc82d4` | `T/integration/admin-email-test.integration.mjs` | intégration `test@11-83` | KEEP · 1 | P0 · moyenne | 0 / 2 / 0 | — |
| `F1adc6aafc8` | `T/integration/email-queue-read-boundaries.integration.mjs` | intégration `test@29-268` | KEEP · 1 | P0 · moyenne | 0 / 2 / 0 | — |
| `F16a34c4cf9` | `T/integration/email-recovery.integration.mjs` | intégration `test@30-197` | KEEP · 1 | P0 · faible | 0 / 5 / 0 | — |
| `F05cb378e7c` | `T/playwright/admin-email-queue.spec.ts` | Playwright `test@68-103` | KEEP · 1 | P0 · faible | 0 / 3 / 0 | — |
| `F404d60c248` | `T/playwright/admin-email-recovery-ui.spec.ts` | Playwright `test@476-605` | KEEP · 1 | P0 · faible | 0 / 4 / 0 | — |
| `Ff384fe2043` | `T/playwright/sponsorship-email-recovery-acceptance.spec.ts` | Playwright `test@37-584` | KEEP · 1 | P0 · faible | 0 / 7 / 0 | — |
| `F70fed30289` | `T/stripe-stub/smtp-gate.d.mts` | support test `createSmtpGate@3-14` | KEEP · 1 | P0 · faible | 0 / 0 / 0 | — |
| `Ff58f8ca76b` | `T/stripe-stub/smtp-gate.mjs` | support test `createSmtpGate@6-60` | KEEP · 1 | P0 · faible | 5 / 0 / 0 | — |
| `Ffc4c7640a8` | `T/support/email-dns-server.mjs` | support test `startEmailDnsServer@41-143` | KEEP · 1 | P0 · faible | 2 / 0 / 0 | — |
| `F5d2f3c48d0` | `T/support/email-notification-source.mjs` | support test `readEmailNotificationSource@5-18` | KEEP · 1 | P0 · faible | 2 / 0 / 0 | — |

### P10 · Audit (8)

Préserver recherche et inspection des actions. Lecture privée.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `F1a5c43b29c` | `A/admin-audit.http.ts` | HTTP `createAdminAuditHttpHandler@25-64` | KEEP · 1 | P0 · forte | 2 / 3 / 1 | J15 |
| `Fb932995711` | `A/fund-admin-audit.repository.ts` | repository `listAdminAuditLog@107-153` | KEEP · 1 | P0 · faible | 20 / 2 / 1 | J15 |
| `Fbb370f90e7` | `W/pages/admin-audit-page/admin-audit-page.component.css` | CSS | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `F327678c710` | `W/pages/admin-audit-page/admin-audit-page.component.html` | HTML | KEEP · 1 | P0 · moyenne | 2 / 0 / 1 | — |
| `F850611dcac` | `W/pages/admin-audit-page/admin-audit-page.component.ts` | page `AdminAuditPageComponent@183-197` | KEEP · 1 | P0 · forte | 2 / 11 / 1 | J15 |
| `F8b03b6193e` | `C/admin-audit.ts` | module `AdminAuditLogEntry@1-10` | KEEP · 1 | P0 · faible | 2 / 0 / 0 | J15 |
| `F7592cba276` | `T/admin-audit-http.test.mjs` | test Node `fixture@7-55` | KEEP · 1 | P0 · moyenne | 0 / 1 / 0 | J15 |
| `F0e0496271a` | `T/playwright/admin-audit-ui.spec.ts` | Playwright `test@233-325` | KEEP · 1 | P0 · faible | 0 / 3 / 0 | J15 |

### P11 · Intégrations (20)

Séparer destinations et connecteurs. Selon endpoint, configuration privilégiée.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `Fe8b75c6a86` | `A/preflight-runtime.http.ts` | HTTP `createPreflightRuntimeHttpHandler@86-227` | KEEP · 5 | P0 · forte | 2 / 3 / 1 | — |
| `Fae7ed35b58` | `A/preflight/activation-http.ts` | module `createConnectorControlHttpHandler@22-116` | KEEP · 5 | P0 · forte | 3 / 4 / 2 | — |
| `F55de8c7d52` | `A/preflight/repair-http.ts` | module `createPreflightRepairHttpHandler@66-220` | KEEP · 5 | P0 · forte | 2 / 5 / 1 | — |
| `Fac6ae0b584` | `W/components/admin-destination-settings/admin-destination-settings.component.css` | CSS | KEEP · 5 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fa0000d5659` | `W/components/admin-destination-settings/admin-destination-settings.component.html` | HTML | KEEP · 5 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fa9f2c08f27` | `W/components/admin-destination-settings/admin-destination-settings.component.ts` | Component `AdminDestinationSettingsComponent@56-637` | KEEP · 5 | P1 · faible | 2 / 15 / 0 | — |
| `Fdb4d3463a7` | `W/components/admin-destination-settings/admin-destination-settings.presentation.ts` | module `destinationSettingsPresentation@54-158` | KEEP · 5 | P1 · faible | 1 / 3 / 0 | — |
| `Fd47fccb7dd` | `W/components/engine-supervision/engine-preflight-runtime.component.css` | CSS | KEEP · 5 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fb459b39106` | `W/components/engine-supervision/engine-preflight-runtime.component.html` | HTML | KEEP · 5 | P0 · moyenne | 1 / 0 / 0 | — |
| `F9f0f2e66af` | `W/components/engine-supervision/engine-preflight-runtime.component.ts` | Component `EnginePreflightRuntimeComponent@29-230` | KEEP · 5 | P0 · faible | 1 / 8 / 0 | — |
| `F01142e8cf6` | `W/pages/admin-destination-settings-page/admin-destination-settings-page.component.ts` | page `AdminDestinationSettingsPageComponent@15-71` | EXTRACT · 5 | P1 · forte | 1 / 2 / 0 | — |
| `F98b78dc2d4` | `C/preflight-connector-control.ts` | module `PreflightConnectorControlStatus@15-27` | KEEP · 5 | P0 · faible | 1 / 0 / 0 | — |
| `F0773e28345` | `C/preflight-runtime.ts` | module `PreflightRuntimeStatus@2-13` | KEEP · 5 | P0 · faible | 1 / 0 / 0 | — |
| `Fa0e07ac74d` | `T/destination-connection-qualification.test.mjs` | test Node `test@50-105` | KEEP · 5 | P1 · faible | 0 / 1 / 0 | — |
| `Fd1104800d6` | `T/funding-admin-transport.test.mjs` | test Node `operationalRequests@2107-2256` | KEEP · 5 | P1 · moyenne | 0 / 3 / 0 | — |
| `Fa532e4991c` | `T/identity/destination-settings-journey.spec.ts` | Playwright `test@10-266` | KEEP · 5 | P0 · faible | 0 / 3 / 0 | — |
| `F99387aed79` | `T/preflight-connector-control.test.mjs` | test Node `test@157-272` | KEEP · 5 | P0 · faible | 0 / 4 / 0 | — |
| `F35d5c6863d` | `T/preflight-repair.test.mjs` | test Node `test@39-158` | KEEP · 5 | P0 · moyenne | 0 / 1 / 0 | — |
| `Fa5e1e91886` | `T/preflight-runtime.test.mjs` | test Node `test@407-514` | KEEP · 5 | P0 · faible | 0 / 4 / 0 | — |
| `F8aa84da4a2` | `T/sandbox-preflight-runtime.test.mjs` | test Node `fixture@23-133` | KEEP · 5 | P0 · faible | 0 / 1 / 0 | — |

### P12 · Sécurité (94)

Gérer comptes, rôles et révocations. Accès nominatif géré par propriétaire.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `Feedeb44b51` | `apps/funding-api/migrations/020_create_admin_identity.sql` | SQL `admin_accounts@1` | KEEP · 5 | P0 · faible | 0 / 0 / 0 | — |
| `F5202ee7376` | `A/admin-authorization.ts` | module `createAdminAuthorization@42-141` | KEEP · 5 | P0 · forte | 12 / 3 / 11 | — |
| `F82d5c5b2c6` | `A/admin-identity.ts` | module `AdminIdentityService@55-220` | KEEP · 5 | P0 · forte | 39 / 11 / 34 | — |
| `F0bd80b58a4` | `A/admin-identity/audit.ts` | module `auditAdminIdentity@3-15` | KEEP · 5 | P0 · faible | 1 / 0 / 0 | — |
| `F1030fadad1` | `A/admin-identity/contracts.ts` | contrat `AdminAccessListing@50-64` | KEEP · 5 | P0 · faible | 8 / 0 / 1 | — |
| `F77080403ec` | `A/admin-identity/http.ts` | module `parseAdminAccountInput@78-99` | KEEP · 5 | P0 · faible | 3 / 2 / 1 | — |
| `F57c831c38b` | `A/admin-identity/local-password-policy.ts` | module `loadLocalPasswordOnly@2-33` | KEEP · 5 | P0 · faible | 2 / 0 / 0 | — |
| `Ff5b97806ef` | `A/admin-identity/oidc.ts` | module `createAdminOidcHandler@73-218` | KEEP · 5 | P0 · forte | 3 / 4 / 2 | — |
| `F1dcd65a5fd` | `A/admin-identity/persistence.ts` | module `createAdminIdentityPersistence@6-180` | KEEP · 5 | P0 · faible | 2 / 2 / 1 | — |
| `Ff30a44c336` | `A/admin-identity/policy.ts` | module `adminRoleAllows@74-153` | KEEP · 5 | P0 · faible | 15 / 1 / 11 | — |
| `F998147f96e` | `A/admin-identity/provider-health.ts` | module `usableSignatureKey@143-216` | KEEP · 5 | P0 · faible | 3 / 0 / 1 | — |
| `Fbde03d733c` | `A/admin-session.http.ts` | HTTP `createAdminSessionHttpHandler@25-96` | KEEP · 5 | P0 · forte | 3 / 3 / 1 | — |
| `Ffebf57ae7d` | `A/admin-token-session.ts` | module `createAdminTokenSessionService@37-163` | KEEP · 5 | P0 · faible | 6 / 1 / 4 | — |
| `Fdb7873d08a` | `W/components/admin-identity-setup/admin-identity-setup.component.css` | CSS | KEEP · 5 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff8588985e4` | `W/components/admin-identity-setup/admin-identity-setup.component.html` | HTML | KEEP · 5 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fb0924f380c` | `W/components/admin-identity-setup/admin-identity-setup.component.ts` | Component `AdminIdentitySetupComponent@26-75` | KEEP · 5 | P0 · faible | 2 / 6 / 0 | — |
| `F9090f48538` | `W/components/admin-identity-setup/identity-setup-fields.ts` | module `IDENTITY_SETUP_ENV_KEYS@2-11` | KEEP · 5 | P0 · faible | 2 / 0 / 0 | — |
| `Fa7796136ae` | `W/components/admin-identity-setup/identity-setup-projections.ts` | module `projectIdentityGuideObservations@38-69` | KEEP · 5 | P0 · faible | 4 / 1 / 2 | — |
| `Fb0396732a0` | `W/pages/admin-access-page/admin-access-accounts.component.html` | HTML | KEEP · 5 | P0 · moyenne | 1 / 0 / 0 | — |
| `F41b61b2c6f` | `W/pages/admin-access-page/admin-access-accounts.component.ts` | Component `AdminAccessAccountsComponent@13-29` | KEEP · 5 | P0 · faible | 1 / 6 / 0 | — |
| `Fe3898ac898` | `W/pages/admin-access-page/admin-access-controller.ts` | module `AdminAccessController@19-144` | KEEP · 5 | P0 · faible | 2 / 3 / 1 | — |
| `Ff38a6fe652` | `W/pages/admin-access-page/admin-access-controls.css` | CSS | KEEP · 5 | P0 · moyenne | 3 / 0 / 0 | — |
| `F09f51310ed` | `W/pages/admin-access-page/admin-access-editor.component.css` | CSS | KEEP · 5 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fc87f3c0019` | `W/pages/admin-access-page/admin-access-editor.component.html` | HTML | KEEP · 5 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fe788ed7ed0` | `W/pages/admin-access-page/admin-access-editor.component.ts` | Component `AdminAccessEditorComponent@16-38` | KEEP · 5 | P0 · faible | 1 / 8 / 0 | — |
| `F70f9876ee8` | `W/pages/admin-access-page/admin-access-page.component.css` | CSS | KEEP · 5 | P0 · moyenne | 1 / 0 / 0 | — |
| `Faf4ff265a4` | `W/pages/admin-access-page/admin-access-page.component.ts` | page `AdminAccessPageComponent@28-162` | REFACTOR · 5 | P0 · forte | 1 / 12 / 0 | — |
| `F48c3059a47` | `W/pages/admin-access-page/admin-access-presentation.types.ts` | module `AdminAccessFieldChange@14-19` | KEEP · 5 | P0 · faible | 4 / 1 / 0 | — |
| `F18e09744ea` | `W/pages/admin-access-page/admin-access-sessions.component.html` | HTML | KEEP · 5 | P0 · moyenne | 1 / 0 / 0 | — |
| `F77f33a2aad` | `W/pages/admin-access-page/admin-access-sessions.component.ts` | Component `AdminAccessSessionsComponent@23-79` | KEEP · 5 | P0 · faible | 1 / 7 / 0 | — |
| `Ff3abfac473` | `W/pages/admin-identity-setup-page/admin-identity-setup-page.component.css` | CSS | KEEP · 5 | P0 · moyenne | 1 / 0 / 0 | — |
| `F7fbaed8871` | `W/pages/admin-identity-setup-page/admin-identity-setup-page.component.html` | HTML | KEEP · 5 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fce4238b3a6` | `W/pages/admin-identity-setup-page/admin-identity-setup-page.component.ts` | page `AdminIdentitySetupPageComponent@9-26` | KEEP · 5 | P0 · forte | 1 / 6 / 0 | — |
| `F9911a41132` | `W/pages/admin-login-page/admin-login-page.component.css` | CSS | KEEP · 5 | P0 · moyenne | 1 / 0 / 0 | — |
| `F94f02ddc3f` | `W/pages/admin-login-page/admin-login-page.component.ts` | page `AdminLoginPageComponent@15-193` | KEEP · 5 | P0 · forte | 2 / 8 / 1 | — |
| `F47841d0d05` | `W/services/funding-admin-identity-key.ts` | module `fundingAdminIdentityKey@4-9` | KEEP · 5 | P0 · faible | 32 / 1 / 1 | — |
| `Fda840940bc` | `T/admin-access-controller.test.mjs` | test Node `test@120-170` | KEEP · 5 | P0 · moyenne | 0 / 2 / 0 | — |
| `F3dff955371` | `T/admin-authorization.test.mjs` | test Node `oidcFixture@70-122` | KEEP · 5 | P0 · moyenne | 0 / 4 / 0 | — |
| `F7d04b6fff1` | `T/admin-identity-guide-projections.test.mjs` | test Node `test@58-86` | KEEP · 5 | P0 · moyenne | 0 / 1 / 0 | — |
| `F8b35ed2ebd` | `T/admin-identity-http.test.mjs` | test Node `test@174-227` | KEEP · 5 | P0 · moyenne | 0 / 1 / 0 | — |
| `F43c102006a` | `T/admin-identity-oidc.test.mjs` | test Node `test@436-659` | KEEP · 5 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fd19c85819e` | `T/admin-identity-persistence.test.mjs` | test Node `fixture@13-54` | KEEP · 5 | P0 · moyenne | 0 / 1 / 0 | — |
| `Fd7749b8027` | `T/admin-identity-policy.test.mjs` | test Node `test@281-330` | KEEP · 5 | P0 · faible | 0 / 2 / 0 | — |
| `F5aec4b53b6` | `T/admin-identity-provider-health.test.mjs` | test Node `test@115-173` | KEEP · 5 | P0 · moyenne | 0 / 1 / 0 | — |
| `Fb805641432` | `T/admin-identity-setup.test.mjs` | test Node `test@104-159` | KEEP · 5 | P0 · moyenne | 0 / 1 / 0 | — |
| `F7db551a4f5` | `T/admin-session-http.test.mjs` | test Node `fixture@10-70` | KEEP · 5 | P0 · moyenne | 0 / 3 / 0 | — |
| `Fa83309e3bb` | `T/admin-token-session.test.mjs` | test Node `test@28-61` | KEEP · 5 | P0 · moyenne | 0 / 1 / 0 | — |
| `Fd36b725c2a` | `T/api-admin-http-composition.test.mjs` | test Node `fixture@17-158` | KEEP · 5 | P0 · moyenne | 0 / 3 / 0 | — |
| `Fa44e3c60e3` | `T/identity-login-navigation.test.mjs` | test Node `loginPage@16-74` | KEEP · 5 | P0 · faible | 0 / 1 / 0 | — |
| `F8167a1e5e8` | `T/identity-page.test.mjs` | test Node `test@30-81` | KEEP · 5 | P0 · faible | 0 / 2 / 0 | — |
| `Fdd29d06324` | `T/identity/admin-identity.spec.ts` | Playwright `test@48-609` | KEEP · 5 | P0 · faible | 0 / 4 / 0 | — |
| `Ff203a1df62` | `T/identity/assets/identity.css` | CSS | KEEP · 5 | P0 · faible | 0 / 0 / 0 | — |
| `Fcc1a8dfe14` | `T/identity/identity-page.mjs` | support test `renderIdentityPage@46-89` | KEEP · 5 | P0 · faible | 2 / 0 / 0 | — |
| `F36162527e5` | `T/identity/identity-page.spec.ts` | Playwright `test@12-120` | KEEP · 5 | P0 · faible | 0 / 1 / 0 | — |
| `F31da613c79` | `T/identity/keycloak-identity.integration.mjs` | intégration `test@174-709` | KEEP · 5 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fc0c625a867` | `T/identity/keycloak-initial-user.integration.mjs` | intégration `test@29-521` | KEEP · 5 | P0 · faible | 0 / 2 / 0 | — |
| `Fb6076d669f` | `T/identity/keycloak-local-https-guards.test.mjs` | test Node `test@48-83` | KEEP · 5 | P0 · faible | 0 / 1 / 0 | — |
| `F0b315def41` | `T/identity/keycloak-local-https-stack.mjs` | support test `startLocalKeycloakHttpsStack@103-850` | KEEP · 5 | P0 · faible | 3 / 7 / 0 | — |
| `F5645fc00b7` | `T/identity/keycloak-local-https.integration.mjs` | intégration `test@25-522` | KEEP · 5 | P0 · faible | 0 / 1 / 0 | — |
| `Fb18cd72200` | `T/identity/keycloak-local-password.integration.mjs` | intégration `test@91-255` | KEEP · 5 | P0 · faible | 0 / 1 / 0 | — |
| `F5592fb5d35` | `T/identity/local-https-exchange.mjs` | support test `createLocalHttpsExchange@4-79` | KEEP · 5 | P0 · faible | 2 / 0 / 0 | — |
| `Fcf80a1c172` | `T/identity/local-https-exchange.test.mjs` | test Node `test@87-132` | KEEP · 5 | P0 · faible | 0 / 2 / 0 | — |
| `F794d91ef3c` | `T/identity/oidc-provider.d.mts` | support test `startIdentityProvider@1-15` | KEEP · 5 | P0 · faible | 0 / 0 / 0 | — |
| `Ff273c9aaa3` | `T/identity/oidc-provider.mjs` | support test `startIdentityProvider@23-221` | KEEP · 5 | P0 · faible | 4 / 1 / 0 | — |
| `Ff6ff7bd036` | `T/identity/social-connection-recovery.spec.ts` | Playwright `test@30-615` | KEEP · 5 | P0 · faible | 0 / 5 / 0 | — |
| `F4203405de7` | `T/identity/social-provider.d.mts` | support test `startSocialProvider@16-36` | KEEP · 5 | P0 · faible | 0 / 1 / 0 | — |
| `F0a0e9abb25` | `T/identity/social-provider.mjs` | support test `startSocialProvider@5-100` | KEEP · 5 | P0 · faible | 3 / 0 / 0 | — |
| `F05fc6ce6b5` | `T/identity/stack.d.mts` | support test `startIdentityStack@7-25` | KEEP · 5 | P0 · faible | 0 / 1 / 0 | — |
| `F56d7f52d16` | `T/identity/stack.mjs` | support test `startIdentityStack@13-242` | KEEP · 5 | P0 · faible | 20 / 4 / 0 | — |
| `F07abce10ba` | `T/identity/support/backup-object-store.d.mts` | support test `startBackupObjectStore@1-6` | KEEP · 5 | P0 · faible | 0 / 0 / 0 | — |
| `Fa7114f5a31` | `T/identity/support/backup-object-store.mjs` | support test `startBackupObjectStore@11-155` | KEEP · 5 | P0 · faible | 1 / 0 / 0 | — |
| `Fb4ed98ee0f` | `T/integration/admin-identity.integration.mjs` | intégration `test@23-563` | KEEP · 5 | P0 · moyenne | 0 / 2 / 0 | — |
| `F36ba867903` | `T/keycloak-config.test.mjs` | test Node `test@357-520` | KEEP · 5 | P0 · faible | 0 / 4 / 0 | — |
| `Febeaffec2d` | `T/keycloak-deployment.test.mjs` | test Node `fixture@23-176` | KEEP · 5 | P0 · faible | 0 / 14 / 0 | — |
| `Fe6812263a9` | `T/keycloak-https-ci.test.mjs` | test Node `test@51-73` | KEEP · 5 | P0 · faible | 0 / 0 / 0 | — |
| `Fcfbe6344fa` | `T/keycloak-initial-user-cli.test.mjs` | test Node `runner@63-174` | KEEP · 5 | P0 · faible | 0 / 19 / 0 | — |
| `Fe0c28f0f62` | `T/keycloak-initial-user.test.mjs` | test Node `dockerFixture@63-139` | KEEP · 5 | P0 · faible | 0 / 2 / 0 | — |
| `F462bb2b044` | `T/keycloak-local-mfa.test.mjs` | test Node `fixture@26-280` | KEEP · 5 | P0 · faible | 0 / 2 / 0 | — |
| `F50c7dfbb33` | `T/keycloak-password-reset.test.mjs` | test Node `test@490-635` | KEEP · 5 | P0 · faible | 0 / 2 / 0 | — |
| `F1db7c273a3` | `T/keycloak-provision-launchers.test.mjs` | test Node `fixture@218-288` | KEEP · 5 | P0 · faible | 0 / 20 / 0 | — |
| `Fa637b2ea37` | `T/keycloak-provision-user-cli.test.mjs` | test Node `cli@95-180` | KEEP · 5 | P0 · faible | 0 / 7 / 0 | — |
| `F45a4be9be6` | `T/keycloak-provision-user.test.mjs` | test Node `fixture@59-154` | KEEP · 5 | P0 · faible | 0 / 4 / 0 | — |
| `F96f56bff8d` | `T/keycloak-realm.test.mjs` | test Node `test@57-101` | KEEP · 5 | P0 · faible | 0 / 0 / 0 | — |
| `Fdd444c36f2` | `T/keycloak-reset-password-cli.test.mjs` | test Node `runner@51-168` | KEEP · 5 | P0 · faible | 0 / 8 / 0 | — |
| `F5f83a8dab6` | `T/keycloak-sso.test.mjs` | test Node `fixture@5-144` | KEEP · 5 | P0 · faible | 0 / 1 / 0 | — |
| `F0f51b3b311` | `T/local-identity.test.mjs` | test Node `test@337-500` | KEEP · 5 | P0 · faible | 0 / 5 / 0 | — |
| `F0f1779b878` | `T/local-password-policy.test.mjs` | test Node `test@27-72` | KEEP · 5 | P0 · faible | 0 / 4 / 0 | — |
| `F508bb74eaa` | `T/playwright/admin-access-ui.spec.ts` | Playwright `test@610-756` | KEEP · 5 | P0 · faible | 0 / 3 / 0 | — |
| `Fdc7ace7f58` | `T/playwright/admin-identity-setup-ui.spec.ts` | Playwright `test@314-412` | KEEP · 5 | P0 · faible | 0 / 5 / 0 | — |
| `F8331c66d47` | `T/playwright/support/acceptance-oidc-moderation-identity.ts` | support test `establishPeople@85-115` | KEEP · 5 | P0 · faible | 1 / 2 / 0 | — |
| `Fbccfbc9d0b` | `T/playwright/support/acceptance-oidc-moderation.ts` | support test `submitRejection@92-157` | KEEP · 5 | P0 · faible | 3 / 4 / 0 | — |
| `Fec1432aabc` | `T/playwright/support/admin-auth.ts` | support test `openFixtureSponsorship@45-67` | KEEP · 5 | P0 · faible | 50 / 1 / 0 | — |
| `Fe9dbc1c38d` | `T/production-identity.test.mjs` | test Node `httpsFixture@492-593` | KEEP · 5 | P0 · faible | 0 / 3 / 0 | — |
| `F49ae46045f` | `T/remaining-http-dispatch.test.mjs` | test Node `test@251-401` | KEEP · 5 | P0 · moyenne | 0 / 1 / 0 | — |

### P13 · Configurations (54)

Distinguer réglages communs et sauvegardes. Opérations privilégiées.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `F6821d13392` | `A/admin-backups.http.ts` | HTTP `createAdminBackupsHttpHandler@44-147` | KEEP · 5 | P0 · forte | 3 / 3 / 1 | — |
| `F61dddb83c5` | `A/admin-setup.http.ts` | HTTP `createAdminSetupHttpHandler@23-57` | KEEP · 5 | P1 · forte | 3 / 3 / 1 | — |
| `F16468de93c` | `A/business-helpers/admin-setup.ts` | module `createAdminSetupHelpers@46-175` | KEEP · 5 | P1 · faible | 2 / 6 / 1 | — |
| `F219238260b` | `A/database-backup/capture.ts` | module `captureDatabase@46-115` | KEEP · 5 | P0 · faible | 2 / 4 / 1 | — |
| `Fd6d83fe6f8` | `A/database-backup/config.ts` | module `backupConfig@16-94` | KEEP · 5 | P0 · faible | 5 / 0 / 1 | — |
| `Fd20e783cbb` | `A/database-backup/health.ts` | module `pool@6` | KEEP · 5 | P0 · faible | 0 / 2 / 0 | — |
| `Fd61c90b272` | `A/database-backup/policy.ts` | module `BACKUP_MAX_BYTES@2` | KEEP · 5 | P0 · faible | 5 / 0 / 0 | — |
| `F3eef16353c` | `A/database-backup/service.ts` | module `requestBackup@113-190` | KEEP · 5 | P0 · faible | 5 / 2 / 2 | — |
| `Ff43afee4fa` | `A/database-backup/storage.ts` | module `BackupStorage@23-157` | KEEP · 5 | P0 · faible | 3 / 1 / 2 | — |
| `Fd1afa6cdb4` | `A/database-backup/worker.ts` | worker `runBackupWorker@143-284` | KEEP · 5 | P0 · faible | 2 / 5 / 2 | — |
| `F27b514afe9` | `W/components/admin-backups/admin-backups-browser.ts` | module `createAdminBackupsBrowser@27-53` | KEEP · 5 | P0 · faible | 4 / 0 / 1 | — |
| `F044d804981` | `W/components/admin-backups/admin-backups-controller.ts` | module `AdminBackupsController@25-267` | KEEP · 5 | P0 · faible | 2 / 4 / 1 | — |
| `Fbb025de68b` | `W/components/admin-backups/admin-backups.component.css` | CSS | KEEP · 5 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fa5cb477dec` | `W/components/admin-backups/admin-backups.component.html` | HTML | KEEP · 5 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fe14c6797c5` | `W/components/admin-backups/admin-backups.component.ts` | Component `AdminBackupsComponent@34-210` | KEEP · 5 | P0 · faible | 1 / 14 / 0 | — |
| `Fe5a7ba9ad6` | `W/pages/admin-setup-page/admin-setup-checklist.component.css` | CSS | KEEP · 5 | P1 · moyenne | 1 / 0 / 0 | — |
| `F5421c5da7a` | `W/pages/admin-setup-page/admin-setup-checklist.component.html` | HTML | KEEP · 5 | P1 · moyenne | 1 / 0 / 0 | — |
| `F4c7b08c31c` | `W/pages/admin-setup-page/admin-setup-checklist.component.ts` | Component `AdminSetupChecklistComponent@14-31` | KEEP · 5 | P1 · faible | 1 / 7 / 0 | — |
| `F69efae1c5b` | `W/pages/admin-setup-page/admin-setup-email-test-workflow.ts` | module `AdminSetupEmailTestWorkflow@28-207` | KEEP · 5 | P0 · faible | 2 / 5 / 1 | — |
| `Fa95858ec66` | `W/pages/admin-setup-page/admin-setup-environment.component.css` | CSS | KEEP · 5 | P1 · moyenne | 1 / 0 / 0 | — |
| `F77f2921666` | `W/pages/admin-setup-page/admin-setup-environment.component.html` | HTML | KEEP · 5 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fae723c827e` | `W/pages/admin-setup-page/admin-setup-environment.component.ts` | Component `AdminSetupEnvironmentComponent@16-36` | KEEP · 5 | P1 · faible | 1 / 8 / 0 | — |
| `F42360aa4ce` | `W/pages/admin-setup-page/admin-setup-page.component.css` | CSS | KEEP · 5 | P1 · moyenne | 1 / 0 / 0 | — |
| `F8f0c0be9a3` | `W/pages/admin-setup-page/admin-setup-page.component.html` | HTML | KEEP · 5 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fa279853981` | `W/pages/admin-setup-page/admin-setup-page.component.ts` | page `AdminSetupPageComponent@383-402` | EXTRACT · 5 | P1 · forte | 1 / 26 / 0 | — |
| `F1c046b6d59` | `W/pages/admin-setup-page/admin-setup-presentation.css` | CSS | KEEP · 5 | P1 · moyenne | 6 / 0 / 0 | — |
| `F0112248e2f` | `W/pages/admin-setup-page/admin-setup-read-controller.ts` | module `AdminSetupReadController@16-78` | KEEP · 5 | P1 · faible | 2 / 3 / 1 | — |
| `Fc0310f1edd` | `W/pages/admin-setup-page/admin-setup-readiness.component.css` | CSS | KEEP · 5 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fd5c3ef899a` | `W/pages/admin-setup-page/admin-setup-readiness.component.html` | HTML | KEEP · 5 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fba962beb41` | `W/pages/admin-setup-page/admin-setup-readiness.component.ts` | Component `AdminSetupReadinessComponent@16-44` | KEEP · 5 | P1 · faible | 1 / 10 / 0 | — |
| `Fc7ca37f7d4` | `W/pages/admin-setup-page/admin-setup-recommendation.component.css` | CSS | KEEP · 5 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fddfe93293c` | `W/pages/admin-setup-page/admin-setup-recommendation.component.html` | HTML | KEEP · 5 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fd0d7205170` | `W/pages/admin-setup-page/admin-setup-recommendation.component.ts` | Component `AdminSetupRecommendationComponent@16-33` | KEEP · 5 | P1 · faible | 1 / 7 / 0 | — |
| `F19c644737a` | `W/pages/admin-setup-page/admin-setup-services.component.css` | CSS | KEEP · 5 | P1 · moyenne | 1 / 0 / 0 | — |
| `F6a26c9d2ba` | `W/pages/admin-setup-page/admin-setup-services.component.html` | HTML | KEEP · 5 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fc3f636e719` | `W/pages/admin-setup-page/admin-setup-services.component.ts` | Component `AdminSetupServicesComponent@26-55` | KEEP · 5 | P1 · faible | 1 / 10 / 0 | — |
| `F35717c6768` | `W/pages/admin-setup-page/setup-presentation.ts` | module `SetupPresentation@63-352` | KEEP · 5 | P1 · faible | 4 / 3 / 0 | — |
| `Fe3042dd7c2` | `W/pages/admin-setup-page/setup-projections.ts` | module `projectRecommendation@136-245` | KEEP · 5 | P1 · faible | 6 / 4 / 1 | — |
| `Fb5d09e4389` | `C/admin-backups.ts` | module `AdminBackupsResponse@14-26` | KEEP · 5 | P0 · faible | 1 / 0 / 0 | — |
| `F1d047f6dec` | `T/admin-backups-browser.test.mjs` | test Node `test@51-87` | KEEP · 5 | P0 · moyenne | 0 / 2 / 0 | — |
| `F568c994a7b` | `T/admin-backups-controller.test.mjs` | test Node `fixture@40-107` | KEEP · 5 | P0 · moyenne | 0 / 2 / 0 | — |
| `F968f8a7b09` | `T/admin-backups-http.test.mjs` | test Node `fixture@16-99` | KEEP · 5 | P0 · moyenne | 0 / 3 / 0 | — |
| `Fc9918cf1fe` | `T/admin-setup-email-test-workflow.test.mjs` | test Node `fixture@44-93` | KEEP · 5 | P0 · moyenne | 0 / 3 / 0 | — |
| `F482e7d17be` | `T/admin-setup-http.test.mjs` | test Node `fixture@6-49` | KEEP · 5 | P1 · moyenne | 0 / 1 / 0 | — |
| `F42bacec2a4` | `T/admin-setup-projections.test.mjs` | test Node `test@233-296` | KEEP · 5 | P1 · faible | 0 / 2 / 0 | — |
| `Fdfa1051bb8` | `T/admin-setup-read-controller.test.mjs` | test Node `test@40-62` | KEEP · 5 | P1 · moyenne | 0 / 2 / 0 | — |
| `F49668589bc` | `T/database-backup.test.mjs` | test Node `test@74-126` | KEEP · 5 | P0 · faible | 0 / 4 / 0 | — |
| `F5eb2548127` | `T/identity/admin-backup-request-journey.spec.ts` | Playwright `test@19-327` | KEEP · 5 | P0 · moyenne | 0 / 6 / 0 | — |
| `Fa33ebf8e93` | `T/integration/database-backup-capture.integration.mjs` | intégration `test@9-145` | KEEP · 5 | P0 · faible | 0 / 3 / 0 | — |
| `F1672c87472` | `T/integration/database-backup.integration.mjs` | intégration `test@21-207` | KEEP · 5 | P0 · moyenne | 0 / 3 / 0 | — |
| `F6eb6f62d9a` | `T/playwright/admin-backups-ui.spec.ts` | Playwright `test@641-915` | KEEP · 5 | P0 · faible | 0 / 5 / 0 | — |
| `Fec850b0da1` | `T/playwright/admin-setup-email-ui.spec.ts` | Playwright `test@13-160` | KEEP · 5 | P0 · faible | 0 / 3 / 0 | — |
| `Ff97475abde` | `T/playwright/admin-setup-layout.spec.ts` | Playwright `test@315-441` | KEEP · 5 | P1 · faible | 0 / 5 / 0 | — |
| `F86fd456664` | `T/playwright/admin-setup.spec.ts` | Playwright `test@63-118` | KEEP · 5 | P1 · faible | 0 / 2 / 0 | — |

### P14 · Santé du système (17)

Projeter mesures et diagnostics horodatés. Selon projection, setup restreint.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `F33ad62bb19` | `A/admin-preparation-readiness.ts` | module `assertPreparationReadiness@12-102` | KEEP · 5 | P1 · faible | 5 / 1 / 2 | — |
| `Fe7bfa69c78` | `A/admin-service-preparation-readiness.ts` | module `assertServicePreparationReadiness@6-54` | KEEP · 5 | P1 · faible | 3 / 1 / 1 | — |
| `F1be43f41ad` | `A/admin-sponsorship-consent-readiness.ts` | module `assertSponsorshipConsentReadiness@6-39` | KEEP · 5 | P0 · faible | 2 / 1 / 1 | — |
| `Ff21621a04e` | `A/operations-alerts.ts` | module `deliverOperationsAlerts@128-169` | KEEP · 5 | P1 · faible | 5 / 1 / 3 | — |
| `F006a5b7bbf` | `A/preparation-assistance-readiness.ts` | module `assertPreparationAssistanceReadiness@4-40` | KEEP · 5 | P1 · faible | 3 / 0 / 2 | — |
| `F93c073429d` | `A/sponsor-media-analysis-readiness.ts` | module `assertSponsorMediaAnalysisReadiness@3-17` | KEEP · 5 | P0 · faible | 3 / 0 / 2 | — |
| `F2de022782e` | `A/sponsor-media-readiness.ts` | module `assertSponsorMediaReadiness@4-44` | KEEP · 5 | P0 · faible | 3 / 0 / 2 | — |
| `Fbe19392e98` | `C/admin-system.ts` | module `AdminSetupStatusResponse@14-69` | KEEP · 5 | P1 · faible | 1 / 0 / 0 | — |
| `F5d35128d4d` | `T/admin-preparation-readiness.test.mjs` | test Node `test@69-101` | KEEP · 5 | P1 · faible | 0 / 3 / 0 | — |
| `F8baf5e9db9` | `T/integration/admin-preparation-readiness.integration.mjs` | intégration `test@69-270` | KEEP · 5 | P1 · faible | 0 / 5 / 0 | — |
| `Fdbc790944f` | `T/integration/database-runtime-security.integration.mjs` | intégration `test@13-171` | KEEP · 5 | P0 · moyenne | 0 / 5 / 0 | — |
| `F95cbff6bc6` | `T/integration/operations-alerts.integration.mjs` | intégration `test@16-90` | KEEP · 5 | P1 · moyenne | 0 / 3 / 0 | — |
| `F7465c42fba` | `T/integration/support/operational-assurance-alerts.mjs` | support test `assureAlertEpisodes@12-191` | KEEP · 5 | P1 · moyenne | 1 / 1 / 0 | — |
| `F34b37c0da8` | `T/playwright/operations-alerts-acceptance.spec.ts` | Playwright `test@23-189` | KEEP · 5 | P1 · faible | 0 / 3 / 0 | — |
| `F824694ee89` | `T/preparation-assistance-readiness.test.mjs` | test Node `test@6-23` | KEEP · 5 | P1 · moyenne | 0 / 1 / 0 | — |
| `F7027e30cfb` | `T/services-readiness.test.mjs` | test Node `test@110-167` | KEEP · 5 | P1 · faible | 0 / 3 / 0 | — |
| `Fa53d16fc66` | `T/sponsor-media-readiness.test.mjs` | test Node `test@5-21` | KEEP · 5 | P0 · moyenne | 0 / 1 / 0 | — |

### P18 · Aide & documentation (4)

Relier guide et support depuis profil et pied de page. Support public, guide sous session.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `Fa083b26ca6` | `W/pages/support-page/support-page.component.css` | CSS | KEEP · 6 | P2 · moyenne | 1 / 0 / 0 | — |
| `F3d77e884fd` | `W/pages/support-page/support-page.component.html` | HTML | KEEP · 6 | P2 · moyenne | 1 / 0 / 0 | — |
| `F4507503278` | `W/pages/support-page/support-page.component.ts` | page `SupportPageComponent@29-292` | KEEP · 6 | P2 · forte | 3 / 10 / 1 | — |
| `Ff304c3549d` | `T/playwright/support-page.spec.ts` | Playwright `test@34-90` | KEEP · 6 | P2 · faible | 0 / 2 / 0 | — |

### P20 · À propos d’OpenG7 (6)

Relier mission du Fonds et écosystème. Public.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `Fab608f6b8e` | `W/pages/ecosystem-page/ecosystem-page.component.css` | CSS | KEEP · 6 | P2 · moyenne | 1 / 0 / 0 | — |
| `F6dadf0adf3` | `W/pages/ecosystem-page/ecosystem-page.component.html` | HTML | KEEP · 6 | P2 · moyenne | 1 / 0 / 0 | — |
| `Fca95c611ac` | `W/pages/ecosystem-page/ecosystem-page.component.ts` | page `EcosystemPageComponent@46-370` | REVIEW · 6 | P2 · forte | 2 / 6 / 1 | — |
| `Ff3665f2367` | `W/pages/funding-about-page/funding-about-page.component.css` | CSS | KEEP · 6 | P2 · moyenne | 1 / 0 / 0 | — |
| `Fb177647560` | `W/pages/funding-about-page/funding-about-page.component.ts` | page `FundingAboutPageComponent@24-305` | REVIEW · 6 | P2 · forte | 1 / 5 / 0 | — |
| `Ffca70f1511` | `T/playwright/funding-about.spec.ts` | Playwright `test@108-168` | KEEP · 6 | P2 · faible | 0 / 1 / 0 | — |

### P21 · Transparence financière (50)

Préserver la projection publique. Public filtré.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `F8721c47442` | `apps/funding-api/migrations/001_create_fund_transparency_tables.sql` | SQL `fund_transactions@1` | KEEP · 3 | P0 · faible | 1 / 0 / 1 | — |
| `F5996f6b02e` | `A/fund-transparency-presence.repository.ts` | repository `getTablePresence@10-35` | KEEP · 3 | P0 · faible | 2 / 0 / 0 | — |
| `F8b4bae412b` | `A/fund-transparency-projection.ts` | module `centsToAmount@1-2` | KEEP · 3 | P0 · faible | 3 / 0 / 0 | — |
| `F6d10384d78` | `A/fund-transparency-registry.repository.ts` | repository `insertFundTransaction@83-168` | KEEP · 3 | P0 · faible | 1 / 0 / 0 | — |
| `F4649c096b2` | `A/fund-transparency-summary.repository.ts` | repository `getContributionTransparencySummary@323-481` | KEEP · 3 | P0 · faible | 1 / 7 / 0 | J14 |
| `F775218e8dc` | `A/fund-transparency.repository.ts` | repository `insertFundTransaction@16-19` | KEEP · 3 | P0 · faible | 25 / 3 / 18 | — |
| `Fd64308115c` | `A/public-funding.http.ts` | HTTP `createPublicFundingHttpHandler@44-194` | KEEP · 3 | P0 · faible | 4 / 5 / 2 | J14 |
| `F019f959f66` | `A/public-projection-events.ts` | module `publicProjectionEvents@14-106` | KEEP · 3 | P0 · forte | 2 / 2 / 1 | — |
| `Ff9800eb5ad` | `A/public-transparency-cache.ts` | module `createPublicTransparencyCache@4-32` | KEEP · 3 | P0 · faible | 2 / 1 / 1 | — |
| `F1c8a37eaa4` | `A/stripe-backfill/payouts.ts` | module `backfillPayouts@29-88` | KEEP · 3 | P0 · faible | 1 / 5 / 0 | — |
| `Fa64499c81f` | `A/stripe-transparency.service.ts` | service `getStripePublicTransparencySummary@8-17` | KEEP · 3 | P0 · faible | 4 / 4 / 3 | — |
| `Fa9d96510dd` | `A/stripe-transparency/collection.ts` | module `collectStripeTransparencyFacts@83-142` | KEEP · 3 | P0 · faible | 1 / 3 / 0 | — |
| `F185877b7b5` | `A/stripe-transparency/contracts.ts` | contrat `StripeContribution@5-13` | KEEP · 3 | P0 · faible | 3 / 0 / 0 | — |
| `Ffaeb38a7c9` | `A/stripe-transparency/projection.ts` | module `projectStripeTransparency@91-147` | KEEP · 3 | P0 · faible | 2 / 2 / 1 | J14 |
| `Fc6549a23ab` | `W/components/funding-transparency-allocations/funding-transparency-allocations.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F91fd883fcb` | `W/components/funding-transparency-allocations/funding-transparency-allocations.component.html` | HTML | KEEP · 3 | P0 · moyenne | 2 / 0 / 1 | — |
| `F5695a8de39` | `W/components/funding-transparency-allocations/funding-transparency-allocations.component.ts` | Component `FundingTransparencyAllocationsComponent@13-39` | KEEP · 3 | P0 · faible | 1 / 4 / 0 | — |
| `F8919b6844e` | `W/components/funding-transparency-registry/funding-transparency-registry.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fb44bc3b892` | `W/components/funding-transparency-registry/funding-transparency-registry.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Ff4990c2e8d` | `W/components/funding-transparency-registry/funding-transparency-registry.component.ts` | Component `FundingTransparencyRegistryComponent@22-77` | KEEP · 3 | P0 · faible | 3 / 4 / 1 | — |
| `F17997f5e5c` | `W/components/funding-transparency-reports/funding-transparency-reports.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fd09e388db0` | `W/components/funding-transparency-reports/funding-transparency-reports.component.html` | HTML | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `F88d4c30a50` | `W/components/funding-transparency-reports/funding-transparency-reports.component.ts` | Component `FundingTransparencyReportsComponent@12-29` | KEEP · 3 | P0 · faible | 2 / 2 / 1 | — |
| `Fa7e9ae6edf` | `W/models/funding-transparency.utils.ts` | contrat `isTransparencyReport@23-75` | KEEP · 3 | P0 · faible | 4 / 1 / 1 | — |
| `F589b5010cd` | `W/pages/funding-transparency-page/funding-transparency-page.component.css` | CSS | KEEP · 3 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fce3dd15c50` | `W/pages/funding-transparency-page/funding-transparency-page.component.ts` | page `FundingTransparencyPageComponent@28-429` | KEEP · 3 | P0 · forte | 1 / 12 / 0 | J14 |
| `F980ab69348` | `W/services/fund-transparency.service.ts` | Injectable `FundTransparencyService@10-32` | KEEP · 3 | P0 · faible | 7 / 3 / 1 | J14 |
| `Fa12bef78d9` | `W/services/funding-transparency-controller.ts` | module `FundingTransparencyController@40-386` | KEEP · 3 | P0 · faible | 2 / 7 / 1 | — |
| `F0568c0128a` | `C/public-funding.ts` | module `FundTransparencyPublicResponse@72-89` | KEEP · 3 | P0 · faible | 2 / 2 / 0 | J14 |
| `F780410473a` | `T/funding-transparency-allocations.test.mjs` | test Node `render@128-187` | KEEP · 3 | P0 · faible | 0 / 2 / 0 | — |
| `Fa85cebf476` | `T/funding-transparency-calculation.test.mjs` | test Node `stripeProjectScopeCases@157-260` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fe6deda0fb0` | `T/funding-transparency-controller.test.mjs` | test Node `test@455-505` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F1fc20076f5` | `T/funding-transparency-exports.test.mjs` | test Node `test@73-96` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `Ffaf422d7e7` | `T/funding-transparency-registry.test.mjs` | test Node `test@67-113` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F5c6519d843` | `T/funding-transparency-reports.test.mjs` | test Node `test@148-171` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F7ebb15e108` | `T/integration/allocation-transparency.integration.mjs` | intégration `test@24-244` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `F722aeb058d` | `T/integration/backup-restore.integration.mjs` | intégration `test@6-33` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F2252f50ffe` | `T/integration/funding-transparency.integration.mjs` | intégration `test@7-298` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | J14 |
| `F3f1647011c` | `T/integration/payout-transparency.integration.mjs` | intégration `test@30-266` | KEEP · 3 | P0 · faible | 0 / 6 / 0 | J14 |
| `Fe4f9814e4c` | `T/integration/public-builders.integration.mjs` | intégration `test@10-114` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `F94773b8295` | `T/integration/transparency-persistence-boundaries.integration.mjs` | intégration `test@26-182` | KEEP · 3 | P0 · moyenne | 0 / 2 / 0 | — |
| `F290c1ca522` | `T/integration/transparency-read-boundaries.integration.mjs` | intégration `test@12-280` | KEEP · 3 | P0 · moyenne | 0 / 3 / 0 | — |
| `F2d229ed7cd` | `T/playwright-transparency-ui.config.mjs` | support test | KEEP · 3 | P0 · faible | 0 / 1 / 0 | — |
| `Ffb86d79cc5` | `T/playwright/allocation-transparency-acceptance.spec.ts` | Playwright `test@37-340` | KEEP · 3 | P0 · faible | 0 / 4 / 0 | — |
| `F829c7bc9fd` | `T/playwright/funding-transparency-public.spec.ts` | Playwright `test@142-239` | KEEP · 3 | P0 · faible | 0 / 1 / 0 | J14 |
| `Fa2a9a9a523` | `T/playwright/payout-transparency-acceptance.spec.ts` | Playwright `test@33-443` | KEEP · 3 | P0 · faible | 0 / 7 / 0 | — |
| `F224ac7f249` | `T/public-funding-http.test.mjs` | test Node `test@274-391` | KEEP · 3 | P0 · faible | 0 / 4 / 0 | — |
| `F378aa951f1` | `T/public-transparency-cache.test.mjs` | test Node `test@5-35` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F44c472ccaa` | `T/transparency-persistence-boundaries.test.mjs` | test Node `test@74-131` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |
| `F42ffac88bb` | `T/transparency-read-boundaries.test.mjs` | test Node `test@168-219` | KEEP · 3 | P0 · moyenne | 0 / 1 / 0 | — |

### P22 · Conditions d’utilisation (5)

Conserver la politique combinée et son historique. Public, validation éditoriale.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `Fe515cf58f9` | `W/pages/usage-refund-policy-page/usage-refund-policy-page.component.css` | CSS | KEEP · 6 | P0 · moyenne | 1 / 0 / 0 | — |
| `F73b02d0c02` | `W/pages/usage-refund-policy-page/usage-refund-policy-page.component.html` | HTML | KEEP · 6 | P0 · moyenne | 1 / 0 / 0 | — |
| `F0c5f0cc12e` | `W/pages/usage-refund-policy-page/usage-refund-policy-page.component.ts` | page `UsageRefundPolicyPageComponent@29-187` | REVIEW · 6 | P0 · forte | 2 / 8 / 1 | — |
| `F40142496db` | `W/pages/usage-refund-policy-page/usage-refund-policy-page.metadata.ts` | module `USAGE_REFUND_POLICY_REVISION@2` | KEEP · 6 | P0 · faible | 2 / 0 / 1 | — |
| `F5cd8bcc326` | `T/playwright/refund-policy.spec.ts` | Playwright `test@45-130` | KEEP · 6 | P0 · faible | 0 / 3 / 0 | — |

### core · Session et transport (89)

Isoler transport, gardes et erreurs. API souveraine.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `Fc1ede84279` | `apps/funding-api/migrations/030_create_database_backups.sql` | SQL `database_backup_worker@2` | KEEP · 2 | P0 · faible | 1 / 0 / 1 | — |
| `F97b804dc63` | `A/api-background-workers.ts` | worker `createApiBackgroundWorkers@56-292` | KEEP · 2 | P0 · forte | 2 / 6 / 1 | J11 |
| `F658da3e7ce` | `A/api-runtime-config.ts` | module `loadApiRuntimeConfig@100-219` | KEEP · 2 | P1 · faible | 5 / 15 / 3 | — |
| `F80c182c7ce` | `A/business-helpers/http-errors.ts` | module `createHttpErrorHelpers@10-115` | KEEP · 2 | P1 · faible | 4 / 1 / 2 | — |
| `F31e60b4987` | `A/business-helpers/request-validation.ts` | module `isValidOptionalHttpsUrl@66-80` | KEEP · 2 | P1 · faible | 53 / 3 / 2 | — |
| `Fb6f970829d` | `A/database-runtime-security.ts` | module `assertProductionDatabasePrivileges@12-100` | KEEP · 2 | P0 · faible | 14 / 0 / 12 | — |
| `Fee2bec30d9` | `A/database.ts` | module `dbPool@5-10` | KEEP · 2 | P1 · faible | 1 / 0 / 0 | — |
| `Ffc5019eac8` | `A/environment-values.ts` | module `parseBooleanEnv@2-19` | KEEP · 2 | P1 · faible | 4 / 0 / 1 | — |
| `Fe79c186b75` | `A/fund-admin.persistence.ts` | module `getAdminBackofficePresence@12-35` | KEEP · 2 | P1 · faible | 7 / 0 / 0 | — |
| `Fa28e34f399` | `A/fund-admin.repository.ts` | repository | KEEP · 2 | P1 · faible | 55 / 8 / 21 | — |
| `F833ec72fcc` | `A/http-composition/admin-handlers.ts` | module `createAdminHttpHandlers@162-665` | KEEP · 2 | P1 · forte | 2 / 62 / 1 | — |
| `F9c83a6d515` | `A/http-composition/contracts.ts` | contrat `AdminHttpCompositionContext@137-202` | KEEP · 2 | P1 · faible | 10 / 30 / 0 | — |
| `F61892e9590` | `A/http-composition/dispatcher.ts` | module `createHttpDispatcher@6-172` | KEEP · 2 | P1 · forte | 4 / 2 / 2 | — |
| `F39ee1313f1` | `A/http-composition/public-handlers.ts` | module `createPublicHttpHandlers@89-361` | KEEP · 2 | P1 · faible | 2 / 32 / 1 | — |
| `F67709f58f8` | `A/http-composition/request-listener.ts` | module `createApiRequestListener@8-26` | KEEP · 2 | P1 · faible | 3 / 1 / 2 | — |
| `Fd3968202c9` | `A/http-multipart.ts` | module `parseMultipartFormData@81-121` | KEEP · 2 | P1 · faible | 5 / 1 / 1 | — |
| `F7a7c1a3828` | `A/http-rate-limit.ts` | module `createRequestRateLimit@37-249` | KEEP · 2 | P1 · faible | 2 / 3 / 1 | — |
| `F2090a52618` | `A/http-routing.ts` | module `createRouteMatcher@11-43` | KEEP · 2 | P1 · faible | 60 / 0 / 4 | — |
| `Fb33902d1ca` | `A/http-transport.ts` | module `createHttpTransport@18-178` | KEEP · 2 | P1 · faible | 103 / 1 / 44 | — |
| `F9eaf0f8c8e` | `A/main.ts` | module `adminHandlers@474-524` | KEEP · 2 | P1 · forte | 1 / 60 / 0 | — |
| `F76a88593ce` | `A/postgres-transaction.ts` | module `withPostgresTransaction@23-79` | KEEP · 2 | P1 · faible | 115 / 0 / 38 | — |
| `Ff857172c52` | `A/private-data-backfill.cli.ts` | module `run@8-69` | KEEP · 2 | P1 · faible | 0 / 1 / 0 | — |
| `Fea8f7a5e2c` | `A/private-data-backfill.ts` | module `protectHistoricalPrivateData@37-200` | KEEP · 2 | P1 · faible | 3 / 2 / 2 | — |
| `F307a47708f` | `A/private-data-protection.ts` | module `protectEmailMetadata@115-140` | KEEP · 2 | P1 · faible | 8 / 0 / 2 | — |
| `F5726650486` | `A/request-client-ip.ts` | module `requestClientIp@14-25` | KEEP · 2 | P1 · faible | 3 / 0 / 1 | — |
| `Fe5922991e5` | `R/app.component.ts` | Component `AppComponent@6-15` | KEEP · 2 | P1 · faible | 2 / 1 / 0 | — |
| `F5246daf703` | `R/app.config.server.ts` | module `serverConfig@7-9` | KEEP · 2 | P1 · faible | 1 / 2 / 0 | — |
| `F14565ad16a` | `R/app.config.ts` | module `appConfig@17-33` | KEEP · 2 | P1 · faible | 2 / 2 / 0 | — |
| `F0ece975174` | `R/app.routes.server.ts` | module `serverRoutes@3-107` | KEEP · 2 | P0 · forte | 5 / 0 / 2 | — |
| `F7913ba1fff` | `W/config/funding-project-config.token.ts` | module `provideFundingProjectConfig@8-13` | KEEP · 2 | P1 · faible | 6 / 1 / 1 | — |
| `Fe50b3748f7` | `W/config/openg7-funding.config.ts` | module `OPENG7_FUNDING_CONFIG@3-31` | KEEP · 2 | P1 · faible | 8 / 1 / 1 | — |
| `Fc6b11712f6` | `W/services/admin-live-read.ts` | module `adminLiveRead@9-52` | KEEP · 2 | P1 · faible | 5 / 3 / 0 | — |
| `F4d4d83a0f8` | `W/services/funding-admin-response.ts` | module `errorDetailsFromResponse@7-28` | KEEP · 2 | P1 · faible | 12 / 0 / 0 | — |
| `Fb7cda5c061` | `W/services/funding-admin-session.ts` | module `FundingAdminSession@70-458` | KEEP · 2 | P0 · forte | 128 / 3 / 37 | — |
| `F1b1c008929` | `W/services/funding-admin.service.ts` | Injectable `FundingAdminService@164-1291` | EXTRACT · 2 | P0 · forte | 136 / 85 / 8 | J03 |
| `F51cef2f749` | `V/main.server.ts` | module `bootstrap@9-10` | KEEP · 2 | P1 · faible | 0 / 2 / 0 | — |
| `F54c1d00354` | `V/main.ts` | module | KEEP · 2 | P1 · forte | 0 / 3 / 0 | — |
| `F9601a8f6c7` | `eslint.config.mjs` | module | KEEP · 2 | P1 · faible | 0 / 0 / 0 | — |
| `Ff679bf1e58` | `playwright.config.ts` | module `baseURL@9-11` | KEEP · 2 | P1 · faible | 0 / 5 / 0 | — |
| `Fc78ea346fe` | `T/admin-orchestration-transactions.test.mjs` | test Node `scenarios@89-165` | KEEP · 2 | P1 · faible | 0 / 3 / 0 | — |
| `F90325b1f9b` | `T/administration-persistence-boundaries.test.mjs` | test Node `expenseTransaction@95-169` | KEEP · 2 | P1 · faible | 0 / 3 / 0 | — |
| `F275f264384` | `T/api-background-workers.test.mjs` | test Node `fixture@30-102` | KEEP · 2 | P0 · faible | 0 / 1 / 0 | — |
| `Faca0041615` | `T/api-business-followup-helpers.test.mjs` | test Node `test@267-317` | KEEP · 2 | P0 · faible | 0 / 3 / 0 | — |
| `F2fe0f2872e` | `T/api-business-setup-helpers.test.mjs` | test Node `setupFixture@21-78` | KEEP · 2 | P1 · faible | 0 / 4 / 0 | — |
| `Fd2dc162f53` | `T/api-container-secrets.test.mjs` | test Node `test@6-83` | KEEP · 2 | P1 · faible | 0 / 0 / 0 | — |
| `Ff6160a4772` | `T/api-public-http-composition.test.mjs` | test Node `fixture@34-140` | KEEP · 2 | P1 · faible | 0 / 6 / 0 | — |
| `F92e562a87a` | `T/api-request-listener.test.mjs` | test Node `fixture@7-53` | KEEP · 2 | P1 · faible | 0 / 1 / 0 | — |
| `Fb2db9ba6a9` | `T/api-runtime-config.test.mjs` | test Node `test@135-206` | KEEP · 2 | P1 · faible | 0 / 1 / 0 | — |
| `Ff7554a5c75` | `T/database-migrations.test.mjs` | test Node `test@120-187` | KEEP · 2 | P0 · faible | 0 / 6 / 0 | — |
| `F84cd576d1c` | `T/database-runtime-role.test.mjs` | test Node `test@16-43` | KEEP · 2 | P0 · faible | 0 / 2 / 0 | — |
| `F4108fe5f35` | `T/database-runtime-security.test.mjs` | test Node `test@14-37` | KEEP · 2 | P0 · faible | 0 / 1 / 0 | — |
| `Fd2f147570e` | `T/environment-values.test.mjs` | test Node `test@23-42` | KEEP · 2 | P1 · faible | 0 / 1 / 0 | — |
| `F94239f9ff8` | `T/funding-api-base-url.test.mjs` | test Node `consumers@46-109` | KEEP · 2 | P1 · faible | 0 / 6 / 0 | — |
| `F4e70be7b8b` | `T/funding-config.test.mjs` | test Node `test@2781-2970` | KEEP · 2 | P1 · faible | 0 / 101 / 0 | — |
| `Fd12c7cd64f` | `T/http-continue-probe.test.mjs` | test Node `test@40-57` | KEEP · 2 | P1 · faible | 0 / 1 / 0 | — |
| `Ff32f888321` | `T/http-rate-limit.test.mjs` | test Node `test@90-120` | KEEP · 2 | P1 · faible | 0 / 1 / 0 | — |
| `F00c99e05fd` | `T/http-transport.test.mjs` | test Node `test@70-169` | KEEP · 2 | P1 · faible | 0 / 1 / 0 | — |
| `Faa7e7aef1b` | `T/integration/administration-persistence-boundaries.integration.mjs` | intégration `test@10-68` | KEEP · 2 | P1 · faible | 0 / 2 / 0 | — |
| `Fa22932bee4` | `T/integration/database-migration-cli.integration.mjs` | intégration `test@20-264` | KEEP · 2 | P0 · faible | 0 / 4 / 0 | — |
| `Fd416fefb01` | `T/integration/database-migrations.integration.mjs` | intégration `test@89-178` | KEEP · 2 | P0 · faible | 0 / 2 / 0 | — |
| `F99ae17be4e` | `T/integration/private-data-protection.integration.mjs` | intégration `test@13-356` | KEEP · 2 | P1 · faible | 0 / 7 / 0 | — |
| `Fb6f7f308fd` | `T/integration/support/disposable-postgres.mjs` | support test `startDisposablePostgres@47-245` | KEEP · 2 | P1 · faible | 148 / 0 / 0 | — |
| `F9ce76c83c6` | `T/playwright-about-ui.config.mjs` | support test | KEEP · 2 | P1 · faible | 0 / 1 / 0 | — |
| `F016b2df872` | `T/playwright-admin-ui.config.d.mts` | support test `config@2` | KEEP · 2 | P1 · faible | 0 / 0 / 0 | — |
| `Ffb6b32fb37` | `T/playwright-admin-ui.config.mjs` | support test | KEEP · 2 | P1 · faible | 1 / 1 / 0 | — |
| `F2c956d45b9` | `T/playwright-dev-tools-ui.config.mjs` | support test | KEEP · 2 | P1 · faible | 1 / 1 / 0 | — |
| `F83e68038b7` | `T/playwright-docker-config.test.mjs` | test Node `test@7-52` | KEEP · 2 | P1 · faible | 0 / 1 / 0 | — |
| `Fcd5e8a32a0` | `T/playwright-followup-ui.config.d.mts` | support test `config@2` | KEEP · 2 | P0 · faible | 0 / 0 / 0 | — |
| `Fd1e01e54b6` | `T/playwright-followup-ui.config.mjs` | support test | KEEP · 2 | P0 · faible | 1 / 1 / 0 | — |
| `F600b39a379` | `T/playwright-identity.config.mjs` | support test | KEEP · 2 | P0 · faible | 0 / 0 / 0 | — |
| `F78ba2862c0` | `T/playwright-platform-accessibility.config.d.mts` | support test `config@2` | KEEP · 2 | P1 · faible | 0 / 0 / 0 | — |
| `Fbdf3ea1394` | `T/playwright-platform-accessibility.config.mjs` | support test | KEEP · 2 | P1 · faible | 1 / 1 / 0 | — |
| `F629d8bd051` | `T/playwright-public-journeys.config.d.mts` | support test `config@2` | KEEP · 2 | P1 · faible | 0 / 0 / 0 | — |
| `F849b7c31cd` | `T/playwright-public-journeys.config.mjs` | support test | KEEP · 2 | P1 · faible | 1 / 1 / 0 | — |
| `F9a0791b854` | `T/playwright-recovery.config.mjs` | support test | KEEP · 2 | P1 · faible | 0 / 0 / 0 | — |
| `F126e69c9d4` | `T/playwright-sandbox.config.d.mts` | support test `config@2` | KEEP · 2 | P1 · faible | 0 / 0 / 0 | — |
| `F04900ca289` | `T/playwright-sandbox.config.mjs` | support test | KEEP · 2 | P1 · faible | 1 / 0 / 0 | — |
| `F50ec855640` | `T/playwright/home-trust.config.ts` | support test | KEEP · 2 | P1 · faible | 0 / 0 / 0 | — |
| `Fe6fd62cd92` | `T/playwright/server-routing.spec.ts` | Playwright `test@3-33` | KEEP · 2 | P1 · faible | 0 / 0 / 0 | — |
| `F67d88710a6` | `T/playwright/support/acceptance-database.ts` | support test `acceptanceSql@22-48` | KEEP · 2 | P1 · faible | 20 / 0 / 0 | — |
| `F6606841004` | `T/playwright/support/sandbox-database.ts` | support test `sandboxRead@8-84` | KEEP · 2 | P1 · faible | 3 / 0 / 0 | — |
| `F5886f70ef6` | `T/postgres-read-snapshot.test.mjs` | test Node `test@72-128` | KEEP · 2 | P1 · faible | 0 / 3 / 0 | — |
| `F04af72dc51` | `T/postgres-transaction.test.mjs` | test Node `test@259-309` | KEEP · 2 | P1 · faible | 0 / 2 / 0 | — |
| `F14cf887d3d` | `T/private-data-protection.test.mjs` | test Node `test@261-339` | KEEP · 2 | P1 · faible | 0 / 5 / 0 | — |
| `Fd4c03b8cde` | `T/production-launch-config.test.mjs` | test Node `test@22-51` | KEEP · 2 | P1 · faible | 0 / 1 / 0 | — |
| `Fc2a988810e` | `T/sandbox-session.test.mjs` | test Node `fixture@48-74` | KEEP · 2 | P0 · faible | 0 / 3 / 0 | — |
| `Facf73e0438` | `T/support/funding-api-source.mjs` | support test `readFundingApiSource@5-70` | KEEP · 2 | P1 · faible | 4 / 0 / 0 | — |
| `F1e26b05a37` | `T/support/http-continue-probe.mjs` | support test `probeHttpWithContinue@4-52` | KEEP · 2 | P1 · faible | 2 / 0 / 0 | — |
| `Ffcff99b5d9` | `T/ui/playwright-fixtures.config.mjs` | support test `defineBuiltWebSuite@5-26` | KEEP · 2 | P1 · faible | 17 / 0 / 0 | — |

### shared · Primitives et utilitaires (27)

Partager uniquement les éléments neutres. Aucun droit autonome.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `F97cc53d926` | `A/business-helpers/assistant-audit.ts` | module `createAssistantAuditRecorder@16-43` | KEEP · 2 | P0 · faible | 2 / 2 / 1 | — |
| `F7b766443ff` | `A/business-helpers/contracts.ts` | contrat `WriteJson@3-8` | KEEP · 2 | P2 · faible | 5 / 0 / 0 | — |
| `F943579ae06` | `A/business-helpers/development-results.ts` | module `createDevelopmentRefundResult@19-30` | KEEP · 2 | P2 · faible | 3 / 1 / 1 | — |
| `F76846d033b` | `A/elapsed-days.ts` | module `elapsedDaysSince@4-12` | KEEP · 2 | P2 · faible | 4 / 0 / 0 | — |
| `Fc440a36ede` | `A/public-directory-pagination.ts` | module `parsePublicDirectoryPagination@6-22` | KEEP · 2 | P2 · faible | 4 / 0 / 1 | — |
| `F830f2e8010` | `W/models/public-directory-pagination.ts` | contrat `isPublicDirectoryPage@4-30` | KEEP · 2 | P2 · faible | 2 / 1 / 0 | — |
| `F195691cddb` | `W/models/public-progress.utils.ts` | contrat `publicAllocationReference@54-80` | KEEP · 2 | P2 · faible | 3 / 2 / 1 | — |
| `Fe3d07e5b63` | `W/services/admin-sponsors-quality-i18n.service.ts` | Injectable `AdminSponsorsQualityI18nService@9-27` | KEEP · 2 | P0 · moyenne | 4 / 3 / 0 | — |
| `F47cb48f5e0` | `W/services/blob-preview-resource.ts` | module `BlobPreviewResource@4-37` | KEEP · 2 | P2 · faible | 12 / 0 / 1 | — |
| `F21c006f685` | `W/services/funding-i18n.service.ts` | Injectable `FundingI18nService@45-227` | KEEP · 2 | P2 · moyenne | 179 / 2 / 7 | — |
| `F2b323c72c4` | `W/services/funding-translate.loader.ts` | Injectable `FundingTranslateLoader@18-23` | KEEP · 2 | P2 · moyenne | 2 / 2 / 0 | — |
| `F7f96669206` | `V/assets/i18n/admin-base.en.json` | i18n | KEEP · 2 | P2 · faible | 1 / 0 / 0 | — |
| `F014a89b833` | `V/assets/i18n/admin-base.fr-CA.json` | i18n | KEEP · 2 | P2 · faible | 1 / 0 / 0 | — |
| `F91aed336b2` | `V/assets/i18n/admin-history.en.json` | i18n | KEEP · 2 | P2 · faible | 1 / 0 / 0 | — |
| `F00440682c0` | `V/assets/i18n/admin-history.fr-CA.json` | i18n | KEEP · 2 | P2 · faible | 1 / 0 / 0 | — |
| `F88e3516908` | `V/assets/i18n/en.json` | i18n | KEEP · 2 | P2 · faible | 3 / 0 / 1 | — |
| `Fd0519494df` | `V/assets/i18n/fr-CA.json` | i18n | KEEP · 2 | P2 · faible | 3 / 0 / 1 | — |
| `F81fc6633f0` | `C/admin-pagination.ts` | module `AdminPagination@1-8` | KEEP · 2 | P2 · faible | 4 / 0 / 0 | — |
| `Fc56c576aff` | `C/index.ts` | module | KEEP · 2 | P2 · moyenne | 1145 / 87 / 218 | — |
| `Ff0cdba6304` | `packages/funding-i18n/src/index.ts` | module `FUNDING_TRANSLATION_KEYS@3-7` | KEEP · 2 | P2 · moyenne | 2 / 0 / 1 | — |
| `Fac3c80175a` | `packages/funding-models/src/index.ts` | contrat `FundingProjectConfig@19-34` | KEEP · 2 | P2 · moyenne | 12 / 0 / 1 | — |
| `F855197cc15` | `T/blob-preview-resource.test.mjs` | test Node `test@124-150` | KEEP · 2 | P2 · faible | 0 / 1 / 0 | — |
| `F12ee812387` | `T/playwright/i18n-navigation.spec.ts` | Playwright `test@9-55` | KEEP · 2 | P2 · faible | 0 / 1 / 0 | — |
| `F5a610610cb` | `T/sponsorship-elapsed-days.test.mjs` | test Node `test@90-123` | KEEP · 2 | P0 · faible | 0 / 3 / 0 | — |
| `Ff429dc292f` | `T/support/funding-base-translations.mjs` | support test `fundingBaseTranslations@4-18` | KEEP · 2 | P2 · faible | 23 / 0 / 0 | — |
| `Fe64998d2c9` | `T/support/funding-core-source.mjs` | support test `readFundingCoreSource@4-9` | KEEP · 2 | P2 · faible | 2 / 0 / 0 | — |
| `F7f4e1ba307` | `T/support/translated-ui-source.mjs` | support test `translatedUiSource@11-30` | KEEP · 2 | P2 · faible | 4 / 1 / 0 | — |

### design-system · Système visuel (36)

Rassembler tokens, apparence et composants neutres. Présentation uniquement.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `Fd4db3ae653` | `W/components/admin-pilotage/pilot-appearance.component.css` | CSS | KEEP · 2 | P2 · moyenne | 1 / 0 / 0 | — |
| `Ff0a0f42226` | `W/components/admin-pilotage/pilot-appearance.component.ts` | Component `PilotAppearanceComponent@15-112` | KEEP · 2 | P2 · moyenne | 1 / 2 / 0 | — |
| `F323adec205` | `W/components/admin-ui/admin-badge.component.css` | CSS | KEEP · 2 | P2 · moyenne | 1 / 0 / 0 | — |
| `F8bb7ab8eb2` | `W/components/admin-ui/admin-badge.component.ts` | Component `AdminBadgeComponent@5-16` | MOVE · 2 | P2 · moyenne | 9 / 2 / 0 | — |
| `F3b91938698` | `W/components/admin-ui/admin-controls.css` | CSS | KEEP · 2 | P2 · moyenne | 146 / 0 / 0 | — |
| `F7f4d975051` | `W/components/admin-ui/admin-drawer.component.css` | CSS | KEEP · 2 | P2 · moyenne | 1 / 0 / 0 | — |
| `Fa6183493f9` | `W/components/admin-ui/admin-drawer.component.ts` | Component `AdminDrawerComponent@20-201` | MOVE · 2 | P2 · moyenne | 27 / 4 / 0 | — |
| `F855f45edbc` | `W/components/admin-ui/admin-forms.css` | CSS | KEEP · 2 | P2 · moyenne | 72 / 0 / 0 | — |
| `F989330af26` | `W/components/admin-ui/admin-history.css` | CSS | KEEP · 2 | P2 · moyenne | 4 / 0 / 0 | — |
| `F8f61c23d39` | `W/components/admin-ui/admin-icon.component.ts` | Component `AdminIconComponent@71-108` | MOVE · 2 | P2 · moyenne | 87 / 0 / 0 | — |
| `Fd0f13d5cfb` | `W/components/admin-ui/admin-metric-card.component.css` | CSS | KEEP · 2 | P2 · moyenne | 1 / 0 / 0 | — |
| `F6cd86ff01d` | `W/components/admin-ui/admin-metric-card.component.ts` | Component `AdminMetricCardComponent@9-41` | MOVE · 2 | P2 · moyenne | 1 / 3 / 0 | — |
| `Fb032ca9ba7` | `W/components/admin-ui/admin-status-light.component.css` | CSS | KEEP · 2 | P2 · moyenne | 1 / 0 / 0 | — |
| `F80f0f4a4b9` | `W/components/admin-ui/admin-status-light.component.ts` | Component `AdminStatusLightComponent@14-30` | MOVE · 2 | P2 · moyenne | 13 / 1 / 0 | — |
| `F4f1362e10e` | `W/components/admin-ui/admin-theme.css` | CSS | KEEP · 2 | P2 · moyenne | 88 / 0 / 0 | — |
| `Ff5cc8f1e25` | `W/components/admin-ui/engine-motor.component.css` | CSS | KEEP · 2 | P2 · moyenne | 1 / 0 / 0 | — |
| `F44ffcd79be` | `W/components/admin-ui/engine-motor.component.html` | HTML | KEEP · 2 | P2 · moyenne | 1 / 0 / 0 | — |
| `F4e0fff031f` | `W/components/admin-ui/engine-motor.component.ts` | Component `EngineMotorComponent@24-82` | REVIEW · 2 | P2 · moyenne | 7 / 3 / 0 | — |
| `Fd287cdf79c` | `W/models/funding-visual.utils.ts` | contrat `computeGlowIntensity@4-7` | REVIEW · 2 | P2 · faible | 1 / 0 / 1 | — |
| `Fdfdbad2cb5` | `W/services/pilot-appearance.service.ts` | Injectable `PilotAppearanceService@19-103` | KEEP · 2 | P2 · forte | 3 / 0 / 0 | — |
| `Fc156a05451` | `V/assets/admin-appearance.js` | module | KEEP · 2 | P2 · moyenne | 0 / 0 / 0 | — |
| `F4f89d07715` | `V/styles.css` | CSS | KEEP · 2 | P2 · moyenne | 2 / 2 / 1 | — |
| `F45a71e1a5d` | `V/styles/admin-appearance.css` | CSS | KEEP · 2 | P2 · moyenne | 1 / 0 / 0 | — |
| `Fb5e24bf099` | `V/styles/admin-fonts.css` | CSS | KEEP · 2 | P2 · moyenne | 4 / 0 / 0 | — |
| `F101386998c` | `V/styles/admin-type-tokens.css` | CSS | KEEP · 2 | P2 · moyenne | 2 / 0 / 0 | — |
| `Fb6d6990192` | `V/styles/admin-typography.css` | CSS | KEEP · 2 | P2 · moyenne | 1 / 0 / 0 | — |
| `F0be67a1792` | `V/styles/tailwind.css` | CSS | KEEP · 2 | P2 · moyenne | 0 / 0 / 0 | — |
| `F58fb311e1c` | `packages/funding-ui/src/index.ts` | module `fundingDesignTokens@1-8` | REVIEW · 2 | P2 · moyenne | 0 / 0 / 0 | — |
| `Fc67748fabf` | `T/funding-visuals.test.mjs` | test Node `test@19-31` | KEEP · 2 | P2 · faible | 0 / 5 / 0 | — |
| `F11b2535499` | `T/playwright/admin-premium-light.spec.ts` | Playwright `test@25-282` | KEEP · 2 | P2 · moyenne | 0 / 4 / 0 | — |
| `F094d8a545c` | `T/playwright/admin-style-primitives.spec.ts` | Playwright `fixtures@78-198` | KEEP · 2 | P2 · faible | 0 / 3 / 0 | — |
| `Fb84dcc8c40` | `T/playwright/admin-typography.spec.ts` | Playwright `test@175-331` | KEEP · 2 | P2 · moyenne | 0 / 2 / 0 | — |
| `F794d6aa861` | `T/playwright/funding-tailwind.spec.ts` | Playwright `test@58-139` | KEEP · 2 | P2 · faible | 0 / 1 / 0 | — |
| `F96d75fbf29` | `T/playwright/platform-accessibility.spec.ts` | Playwright `test@337-501` | KEEP · 2 | P2 · faible | 0 / 3 / 0 | — |
| `F43839479dc` | `T/playwright/support/admin-design-review.ts` | support test `captureAdminDesign@24-37` | KEEP · 2 | P2 · faible | 22 / 2 / 0 | — |
| `F9356902fed` | `T/playwright/support/admin-fonts.ts` | support test `expectAdminFontsReady@9-35` | KEEP · 2 | P2 · faible | 7 / 1 / 0 | — |

### shell · Cadre de navigation (122)

Composer navigation, guide et raccourcis. Visibilité selon capacités, validation API.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `F272a2b105f` | `A/admin-contribution-activity.http.ts` | HTTP `createAdminContributionActivityHttpHandler@29-106` | KEEP · 1 | P1 · forte | 3 / 3 / 1 | — |
| `F545c38d41c` | `A/admin-search.service.ts` | service `searchAdmin@74-189` | KEEP · 1 | P1 · faible | 4 / 2 / 3 | — |
| `Fe2436691bd` | `A/contribution-activity.repository.ts` | repository `recordContributionActivity@18-46` | KEEP · 1 | P1 · faible | 2 / 0 / 0 | — |
| `Fc12742f47e` | `A/contribution-activity.service.ts` | service `ContributionActivityService@101-413` | KEEP · 1 | P1 · faible | 7 / 5 / 3 | — |
| `F795fba8e55` | `R/admin.routes.ts` | Injectable `adminRoutes@79-301` | KEEP · 1 | P0 · forte | 8 / 32 / 5 | — |
| `F6bdab28a0b` | `R/app.routes.ts` | module `publicRoutes@12-119` | KEEP · 1 | P0 · forte | 7 / 21 / 2 | — |
| `F4d959b47a5` | `W/components/admin-assistant/admin-assistant-context-controller.ts` | module `AdminAssistantContextController@80-604` | KEEP · 1 | P1 · faible | 3 / 3 / 1 | — |
| `F420eba441a` | `W/components/admin-context-controller/bottom-command-deck.component.css` | CSS | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `F96dac479aa` | `W/components/admin-context-controller/bottom-command-deck.component.html` | HTML | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fe7fc7566a1` | `W/components/admin-context-controller/bottom-command-deck.component.ts` | Component `BottomCommandDeckComponent@4-18` | KEEP · 1 | P0 · faible | 1 / 2 / 0 | — |
| `F97c2893b89` | `W/components/admin-context-controller/context-controller-action.component.css` | CSS | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `F3044cf81bf` | `W/components/admin-context-controller/context-controller-action.component.html` | HTML | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `F04a510deb7` | `W/components/admin-context-controller/context-controller-action.component.ts` | Component `ContextControllerActionComponent@17-96` | KEEP · 1 | P1 · faible | 3 / 4 / 0 | — |
| `Fbb0bfefe5f` | `W/components/admin-context-controller/context-controller.component.css` | CSS | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `Ffc48b8fc42` | `W/components/admin-context-controller/context-controller.component.html` | HTML | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `F8540d2a963` | `W/components/admin-context-controller/context-controller.component.ts` | Component `ContextControllerComponent@19-70` | KEEP · 1 | P1 · faible | 3 / 4 / 0 | — |
| `F97338b31e1` | `W/components/admin-context-controller/controller-focus.ts` | module `moveControllerFocus@42-68` | KEEP · 1 | P1 · faible | 1 / 0 / 0 | — |
| `F13b721715a` | `W/components/admin-controller/admin-controller-editor.component.css` | CSS | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `F4419bb6d8b` | `W/components/admin-controller/admin-controller-editor.component.html` | HTML | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `F5af4403576` | `W/components/admin-controller/admin-controller-editor.component.ts` | Component `AdminControllerEditorComponent@35-275` | KEEP · 1 | P1 · faible | 1 / 4 / 0 | — |
| `Fe1741753d7` | `W/components/admin-controller/admin-controller-navigation.ts` | module `moveControllerFocus@121-179` | KEEP · 1 | P1 · faible | 9 / 2 / 0 | — |
| `F271e05b3fa` | `W/components/admin-controller/admin-controller.component.css` | CSS | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `Ffa865da67e` | `W/components/admin-controller/admin-controller.component.html` | HTML | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `F74fa07fdef` | `W/components/admin-controller/admin-controller.component.ts` | Component `AdminControllerComponent@36-398` | KEEP · 1 | P1 · faible | 1 / 16 / 0 | — |
| `F48fb6f7ef7` | `W/components/admin-controller/virtual-controller-state.ts` | module `VirtualControllerState@4-115` | KEEP · 1 | P1 · faible | 2 / 1 / 1 | — |
| `F5c0b78a61c` | `W/components/admin-controller/virtual-controller.component.css` | CSS | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `F59af09ba32` | `W/components/admin-controller/virtual-controller.component.html` | HTML | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `F6128d0bcca` | `W/components/admin-controller/virtual-controller.component.ts` | Component `VirtualControllerComponent@28-269` | KEEP · 1 | P1 · faible | 1 / 4 / 0 | — |
| `F875409cb79` | `W/components/admin-guidance/admin-guidance-highlight.ts` | module `highlightGuidanceRegions@14-68` | KEEP · 1 | P1 · faible | 3 / 0 / 0 | — |
| `Fd7d4e03982` | `W/components/admin-guidance/admin-guidance-pages.ts` | module `ADMIN_GUIDANCE_PAGES@37-133` | KEEP · 1 | P1 · faible | 7 / 0 / 3 | — |
| `F97bd8f6d97` | `W/components/admin-guidance/admin-guidance-retry.ts` | module `localChunk@15-34` | KEEP · 1 | P1 · faible | 2 / 0 / 1 | — |
| `Fb5b680cc72` | `W/components/admin-guidance/admin-guidance-scroll.ts` | module `guidanceSpace@21-90` | KEEP · 1 | P1 · faible | 4 / 0 / 0 | — |
| `F4a0d91df90` | `W/components/admin-guidance/admin-guidance.component.css` | CSS | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fccc286186e` | `W/components/admin-guidance/admin-guidance.component.html` | HTML | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fac32e47420` | `W/components/admin-guidance/admin-guidance.component.ts` | Component `AdminGuidanceComponent@44-712` | KEEP · 1 | P1 · faible | 1 / 23 / 0 | — |
| `F0160f5659f` | `W/components/admin-guidance/admin-payment-journey.component.css` | CSS | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `F776c4d77cf` | `W/components/admin-guidance/admin-payment-journey.component.html` | HTML | KEEP · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `F879d648422` | `W/components/admin-guidance/admin-payment-journey.component.ts` | Component `AdminPaymentJourneyComponent@15-83` | KEEP · 1 | P0 · faible | 1 / 8 / 0 | — |
| `Fd7d1510714` | `W/components/admin-guidance/admin-payment-journey.service.ts` | Injectable `AdminPaymentJourneyService@35-209` | KEEP · 1 | P0 · faible | 2 / 5 / 0 | — |
| `F4542b82ab2` | `W/components/admin-guidance/admin-workflow-guide.catalog.ts` | module `ADMIN_WORKFLOW_GUIDE_JOURNEYS@14-92` | KEEP · 1 | P1 · faible | 4 / 0 / 1 | — |
| `F48cc9e1cbd` | `W/components/admin-guidance/admin-workflow-guide.component.css` | CSS | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `F7925da9afa` | `W/components/admin-guidance/admin-workflow-guide.component.html` | HTML | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `F7eb53cb667` | `W/components/admin-guidance/admin-workflow-guide.component.ts` | Component `AdminWorkflowGuideComponent@31-244` | KEEP · 1 | P1 · faible | 2 / 12 / 0 | — |
| `F23702452d9` | `W/components/admin-guide/admin-guide.component.css` | CSS | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `F2e9755641f` | `W/components/admin-guide/admin-guide.component.html` | HTML | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `F45ed7e4c7a` | `W/components/admin-guide/admin-guide.component.ts` | Component `AdminGuideComponent@26-415` | KEEP · 1 | P1 · faible | 3 / 3 / 0 | — |
| `Fb5b898da0f` | `W/components/admin-inspector/admin-inspection-controller.ts` | module `AdminInspectionController@39-215` | KEEP · 1 | P1 · faible | 2 / 5 / 1 | — |
| `F3d631c91f5` | `W/components/admin-inspector/admin-inspector.component.css` | CSS | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `Ff09f0b9ef2` | `W/components/admin-inspector/admin-inspector.component.html` | HTML | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `F366e748b28` | `W/components/admin-inspector/admin-inspector.component.ts` | Component `AdminInspectorComponent@25-108` | KEEP · 1 | P1 · faible | 1 / 10 / 0 | — |
| `Ffa6d8cc452` | `W/components/admin-layout/admin-content-scope.ts` | module `adminContentRegions@2-12` | KEEP · 1 | P1 · faible | 5 / 0 / 0 | — |
| `Fec719c4392` | `W/components/admin-layout/admin-layout.component.css` | CSS | REFACTOR · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fb9aa068b06` | `W/components/admin-layout/admin-layout.component.ts` | Component `AdminLayoutComponent@38-395` | REFACTOR · 1 | P1 · forte | 21 / 20 / 0 | — |
| `F554ff7343e` | `W/components/admin-nav/admin-nav.component.css` | CSS | REFACTOR · 1 | P0 · moyenne | 1 / 0 / 0 | — |
| `F8e760632d6` | `W/components/admin-nav/admin-nav.component.ts` | Component `AdminNavComponent@41-404` | REFACTOR · 1 | P0 · forte | 6 / 13 / 3 | — |
| `Fcec79103df` | `W/components/admin-search/admin-global-search-controller.ts` | module `AdminGlobalSearchController@14-108` | KEEP · 1 | P1 · faible | 2 / 3 / 1 | — |
| `F94c0254d65` | `W/components/admin-search/admin-global-search.component.css` | CSS | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fecd7886b2e` | `W/components/admin-search/admin-global-search.component.html` | HTML | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `F38df1f83a1` | `W/components/admin-search/admin-global-search.component.ts` | Component `AdminGlobalSearchComponent@23-165` | KEEP · 1 | P1 · faible | 2 / 9 / 0 | — |
| `Faff34d0d9c` | `W/components/admin-ui/admin-confirmation.component.css` | CSS | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `F95f028fdfc` | `W/components/admin-ui/admin-confirmation.component.ts` | Component `AdminConfirmationComponent@14-144` | EXTRACT · 2 | P1 · forte | 1 / 6 / 0 | — |
| `F3b104a3767` | `W/components/app-update/app-update.bootstrap.ts` | module `mountAppUpdate@6-14` | KEEP · 1 | P1 · faible | 1 / 1 / 0 | — |
| `Fedab2813c3` | `W/components/app-update/app-update.component.css` | CSS | KEEP · 1 | P1 · moyenne | 1 / 0 / 0 | — |
| `Ffc0f153c5d` | `W/components/app-update/app-update.component.ts` | Component `AppUpdateComponent@18-145` | KEEP · 1 | P1 · faible | 1 / 5 / 0 | — |
| `F1a6bb4b44b` | `W/config/admin-guide-features.ts` | module `SERVICE_DELIVERY_TOUR_ENABLED@2` | KEEP · 1 | P1 · faible | 3 / 0 / 1 | — |
| `F2958507bcf` | `W/models/admin-history-actor.ts` | contrat `adminHistoryActor@2-29` | KEEP · 1 | P1 · faible | 2 / 0 / 0 | — |
| `F08c0ca55df` | `W/models/admin-sponsorship-publication-navigation.ts` | contrat `publicationJourneySelection@17-43` | REVIEW · 1 | P0 · faible | 2 / 1 / 2 | — |
| `F50dd16c9b2` | `W/models/context-controller.models.ts` | contrat `ControllerAction@14-30` | KEEP · 1 | P1 · faible | 7 / 1 / 0 | — |
| `F0d7fab39eb` | `W/services/admin-confirmation.service.ts` | Injectable `AdminConfirmationService@33-75` | KEEP · 1 | P1 · faible | 35 / 1 / 1 | — |
| `F63af82bc66` | `W/services/admin-guidance-state.ts` | module `AdminGuidanceState@129-219` | KEEP · 1 | P1 · faible | 3 / 2 / 2 | — |
| `F0d1b52135d` | `W/services/admin-guidance.service.ts` | Injectable `AdminGuidanceService@37-316` | KEEP · 1 | P1 · faible | 12 / 4 / 1 | — |
| `Fa70e64c1ea` | `W/services/admin-guide-navigation.service.ts` | Injectable `AdminGuideNavigationService@25-102` | KEEP · 1 | P1 · forte | 3 / 2 / 1 | — |
| `F87f8621842` | `W/services/admin-inspection.service.ts` | Injectable `AdminInspectionService@28-134` | KEEP · 1 | P1 · faible | 11 / 1 / 0 | — |
| `F23349db8d0` | `W/services/admin-publication-navigation.service.ts` | Injectable `AdminPublicationNavigationService@17-102` | KEEP · 1 | P0 · forte | 4 / 3 / 1 | — |
| `Fbb92bf832c` | `W/services/app-update.service.ts` | Injectable `AppUpdateService@14-133` | KEEP · 1 | P1 · faible | 1 / 0 / 0 | — |
| `Fbb5bb64056` | `W/services/funding-admin-activity.client.ts` | client `FundingAdminActivityClient@10-53` | KEEP · 1 | P1 · faible | 1 / 3 / 0 | — |
| `F8f9f8c037d` | `V/assets/i18n/admin-controller.en.json` | i18n | KEEP · 1 | P1 · faible | 1 / 0 / 0 | — |
| `F3e2852288f` | `V/assets/i18n/admin-controller.fr-CA.json` | i18n | KEEP · 1 | P1 · faible | 1 / 0 / 0 | — |
| `Ff6ee19e0cb` | `V/assets/i18n/admin-workflow-guide.en.json` | i18n | KEEP · 1 | P1 · faible | 1 / 0 / 0 | — |
| `Fdee29df0cd` | `V/assets/i18n/admin-workflow-guide.fr-CA.json` | i18n | KEEP · 1 | P1 · faible | 1 / 0 / 0 | — |
| `F98fa1adbdc` | `V/assets/i18n/app-update.en.json` | i18n | KEEP · 1 | P1 · faible | 1 / 0 / 0 | — |
| `Fbeed45dd59` | `V/assets/i18n/app-update.fr-CA.json` | i18n | KEEP · 1 | P1 · faible | 1 / 0 / 0 | — |
| `Fca519eebbd` | `C/admin-search.ts` | module `AdminSearchGroup@8-21` | KEEP · 1 | P1 · faible | 1 / 0 / 0 | — |
| `F703e7885b0` | `C/contribution-activity.ts` | module `prepareContributionWebsite@43-103` | KEEP · 1 | P1 · faible | 5 / 1 / 2 | — |
| `Fb3b9c49801` | `T/admin-assistant-context-controller.test.mjs` | test Node `fixture@94-159` | KEEP · 1 | P1 · moyenne | 0 / 2 / 0 | — |
| `F5da03944bc` | `T/admin-contribution-activity-http.test.mjs` | test Node `fixture@8-65` | KEEP · 1 | P1 · moyenne | 0 / 2 / 0 | — |
| `F0245075587` | `T/admin-e2e-coverage.test.mjs` | test Node `test@127-219` | KEEP · 1 | P1 · moyenne | 0 / 3 / 0 | — |
| `F701abc92cd` | `T/admin-global-search-controller.test.mjs` | test Node `test@68-105` | KEEP · 1 | P1 · moyenne | 0 / 2 / 0 | — |
| `F1b0058b67e` | `T/admin-guidance-retry.test.mjs` | test Node `test@31-49` | KEEP · 1 | P1 · moyenne | 0 / 1 / 0 | — |
| `F476a840426` | `T/admin-guidance-state.test.mjs` | test Node `invalidSnapshots@117-169` | KEEP · 1 | P1 · moyenne | 0 / 3 / 0 | — |
| `Fe29ce9b336` | `T/admin-guide-navigation.test.mjs` | test Node `test@202-226` | KEEP · 1 | P1 · moyenne | 0 / 3 / 0 | — |
| `Ff6eaab955c` | `T/admin-inspection-controller.test.mjs` | test Node `fixture@61-108` | KEEP · 1 | P1 · moyenne | 0 / 2 / 0 | — |
| `Fbaf4dd2503` | `T/admin-search.test.mjs` | test Node `test@10-35` | KEEP · 1 | P1 · moyenne | 0 / 1 / 0 | — |
| `F7683009853` | `T/admin-sponsors-quality-navigation.test.mjs` | test Node `test@22-43` | KEEP · 1 | P0 · moyenne | 0 / 2 / 0 | — |
| `F253ca254aa` | `T/admin-sponsorship-publication-navigation.test.mjs` | test Node `test@135-179` | KEEP · 1 | P0 · faible | 0 / 2 / 0 | — |
| `Fd366bfc5bd` | `T/contribution-activity.test.mjs` | test Node `test@59-100` | KEEP · 1 | P1 · faible | 0 / 5 / 0 | — |
| `Fce82c61e07` | `T/funding-admin-backoffice-coverage.test.mjs` | test Node `test@28-1070` | KEEP · 1 | P1 · faible | 0 / 46 / 0 | — |
| `Fbf20620f73` | `T/identity/admin-search-journey.spec.ts` | Playwright `test@10-407` | KEEP · 1 | P0 · faible | 0 / 1 / 0 | — |
| `F9a2bbe0033` | `T/identity/support/admin-browser.ts` | support test `expectExpiredProgrammeCommand@33-85` | KEEP · 1 | P0 · faible | 17 / 1 / 0 | — |
| `F3208db672f` | `T/integration/admin-search.integration.mjs` | intégration `test@9-220` | KEEP · 1 | P1 · faible | 0 / 3 / 0 | — |
| `F30c6217215` | `T/integration/contribution-activity.integration.mjs` | intégration `test@134-360` | KEEP · 1 | P1 · faible | 0 / 3 / 0 | — |
| `F000f7b59ff` | `T/menu.test.mjs` | test Node `test@75-120` | KEEP · 1 | P1 · faible | 0 / 3 / 0 | — |
| `F1b37e3d182` | `T/playwright/admin-controller-journeys.spec.ts` | Playwright `test@388-522` | KEEP · 1 | P1 · faible | 0 / 5 / 0 | — |
| `Fd0165a6d20` | `T/playwright/admin-decision-focus.spec.ts` | Playwright `fixtures@12-164` | KEEP · 1 | P1 · faible | 0 / 4 / 0 | — |
| `Fd52785e27e` | `T/playwright/admin-global-search.spec.ts` | Playwright `fixtures@51-174` | KEEP · 1 | P1 · faible | 0 / 2 / 0 | — |
| `Fe2b378921b` | `T/playwright/admin-guidance.spec.ts` | Playwright `test@172-307` | KEEP · 1 | P1 · moyenne | 0 / 7 / 0 | — |
| `Fddb3d7971b` | `T/playwright/admin-inspection.spec.ts` | Playwright `fixtures@51-279` | KEEP · 1 | P1 · faible | 0 / 2 / 0 | — |
| `F6f53d17c6b` | `T/playwright/admin-readonly-pages.spec.ts` | Playwright `test@33-63` | KEEP · 1 | P1 · faible | 0 / 2 / 0 | — |
| `Fd4c0b95196` | `T/playwright/admin-shell-layers.ui.spec.ts` | Playwright `test@150-213` | KEEP · 1 | P1 · faible | 0 / 2 / 0 | — |
| `Fc8ecee6dfc` | `T/playwright/admin-virtual-controller.spec.ts` | Playwright `test@542-622` | KEEP · 1 | P1 · faible | 0 / 6 / 0 | — |
| `Fbb2992faef` | `T/playwright/admin-workflow-guide.spec.ts` | Playwright `fixtures@44-212` | KEEP · 1 | P1 · faible | 0 / 6 / 0 | — |
| `F00f44cb868` | `T/playwright/app-update.spec.ts` | Playwright `test@140-197` | KEEP · 1 | P1 · faible | 0 / 1 / 0 | — |
| `F1777a51404` | `T/playwright/contribution-activity-overlays.ui.ts` | support test `registerContributionActivityOverlayTests@8-235` | KEEP · 1 | P1 · faible | 1 / 3 / 0 | — |
| `F73421bd94d` | `T/playwright/publication-navigation.ui.ts` | support test `registerPublicationNavigationTests@35-115` | KEEP · 1 | P0 · faible | 2 / 3 / 0 | — |
| `F4c39b00de6` | `T/playwright/support/admin-controller.ts` | support test `adminController@54-288` | KEEP · 1 | P1 · faible | 19 / 1 / 0 | — |
| `Fd88b86e2bc` | `T/playwright/support/admin-guidance-bookmarks.ts` | support test `restoreLegacyGuideMode@4-34` | KEEP · 1 | P1 · faible | 8 / 0 / 0 | — |
| `F0ee3c3ff19` | `T/playwright/support/contribution-activity.ts` | support test `openContributionActivity@4-15` | KEEP · 1 | P1 · faible | 2 / 0 / 0 | — |
| `F3cec383f19` | `T/playwright/support/virtual-controller.ts` | support test `virtualController@13-118` | KEEP · 1 | P1 · faible | 2 / 1 / 0 | — |
| `F39f7a83590` | `T/recovery-admin-navigation.test.mjs` | test Node `fixture@39-86` | KEEP · 1 | P0 · faible | 0 / 1 / 0 | — |
| `F109d510866` | `T/support/admin-surface-source.mjs` | support test `readAdminSurfaceSource@6-19` | KEEP · 1 | P1 · faible | 2 / 0 / 0 | — |
| `Fbe7ba67b55` | `T/support/recovery-admin-navigation.mjs` | support test `navigateRecoveryAdminAfterNetworkChange@35-121` | KEEP · 1 | P0 · faible | 2 / 0 / 0 | — |
| `F9c4e81d5c0` | `T/virtual-controller-state.test.mjs` | test Node `test@72-90` | KEEP · 1 | P1 · faible | 0 / 2 / 0 | — |

### public · Parcours publics hors cible (332)

Préserver contribution, reconnaissance et suivi. Public ou suivi privé selon ressource.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `F6da2ef0f1c` | `A/business-helpers/sponsorship-followup.ts` | module `createSponsorshipFollowupHelpers@55-160` | KEEP · 0 | P0 · faible | 7 / 6 / 2 | — |
| `F404407f49b` | `A/contribution-public-reference.ts` | module | KEEP · 0 | P1 · faible | 8 / 1 / 1 | — |
| `Fff667f4b40` | `A/legacy-sponsorship-details.http.ts` | HTTP `createLegacySponsorshipDetailsHttpHandler@12-40` | DEPRECATE · 8 | P0 · forte | 2 / 2 / 1 | — |
| `Fad1e3a00af` | `A/moderation/public-http.ts` | module `createPublicModerationHttpHandler@29-150` | KEEP · 0 | P0 · forte | 2 / 8 / 1 | — |
| `F8f90de998f` | `A/public-builders.repository.ts` | repository `getPublicBuilderPage@25-90` | KEEP · 0 | P1 · faible | 2 / 5 / 0 | — |
| `F85a7937ff9` | `A/public-payments.http.ts` | HTTP `createPublicPaymentsHttpHandler@101-605` | KEEP · 0 | P0 · forte | 5 / 9 / 3 | J01 J02 |
| `F7d603cf136` | `A/public-references.http.ts` | HTTP `createPublicReferencesHttpHandlers@45-200` | KEEP · 0 | P1 · forte | 3 / 6 / 2 | J01 |
| `F5960e869f8` | `A/public-sponsor-media.http.ts` | HTTP `createPublicSponsorMediaHttpHandler@43-139` | KEEP · 0 | P0 · forte | 6 / 4 / 4 | — |
| `F4a070f04da` | `A/public-sponsorship-pagination.ts` | module | KEEP · 0 | P0 · faible | 3 / 1 / 1 | — |
| `Fc730b4ede4` | `A/public-sponsorships.repository.ts` | repository `listPublicSponsorships@90-223` | KEEP · 0 | P0 · faible | 6 / 6 / 5 | — |
| `F1cd14d0286` | `A/sponsor-organizations/http.ts` | module `createOrganizationHandler@29-160` | KEEP · 0 | P0 · forte | 2 / 9 / 1 | — |
| `F6fff12e582` | `A/sponsorship-followup-links.ts` | module `sponsorshipFollowupLocaleFromUrl@3-14` | KEEP · 0 | P0 · faible | 6 / 0 / 1 | — |
| `F0bf3a02eb0` | `A/sponsorship-followup-media-upload.http.ts` | HTTP `createSponsorshipFollowupMediaUploadHttpHandler@46-445` | KEEP · 0 | P0 · forte | 1 / 10 / 0 | J06 |
| `F92e0b691b7` | `A/sponsorship-followup-media.contracts.ts` | contrat `SponsorshipFollowupMediaHttpDependencies@30-101` | KEEP · 0 | P0 · faible | 3 / 8 / 0 | — |
| `Fadf03028b6` | `A/sponsorship-followup-media.http.ts` | HTTP `createSponsorshipFollowupMediaHttpHandler@18-305` | KEEP · 0 | P0 · forte | 2 / 5 / 1 | — |
| `Fc70169f459` | `A/sponsorship-followup.http.ts` | HTTP `createSponsorshipFollowupHttpHandler@84-502` | KEEP · 0 | P0 · forte | 4 / 6 / 2 | J06 |
| `Ff4bf60d85f` | `A/sponsorship-followup.repository.ts` | repository `getSponsorshipFollowupByTokenHash@72-167` | KEEP · 0 | P0 · faible | 4 / 7 / 2 | — |
| `Ffc1c5cd3e6` | `W/components/boutique-product-card/boutique-product-card.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F1e2c5ad910` | `W/components/boutique-product-card/boutique-product-card.component.ts` | Component `BoutiqueProductCardComponent@14-164` | KEEP · 0 | P1 · faible | 1 / 2 / 0 | — |
| `Ffa9a1679cf` | `W/components/contribution-activity/contribution-activity.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F5d306db665` | `W/components/contribution-activity/contribution-activity.component.html` | HTML | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fbb0b0ae53c` | `W/components/contribution-activity/contribution-activity.component.ts` | Component `ContributionActivityComponent@17-60` | KEEP · 0 | P1 · faible | 1 / 7 / 0 | — |
| `F1ada8aa22a` | `W/components/dev-tools/dev-tools-browser.ts` | module `openDevToolsUrl@1-5` | KEEP · 0 | P1 · faible | 3 / 0 / 0 | — |
| `Ffa0af09727` | `W/components/dev-tools/dev-tools-command.ts` | module `DevToolsCommand@1-4` | KEEP · 0 | P0 · faible | 4 / 0 / 0 | — |
| `F628efa8e95` | `W/components/dev-tools/dev-tools-status.ts` | module `DEV_TOOLS_FALLBACK_STATUS@3-18` | KEEP · 0 | P1 · faible | 3 / 1 / 0 | — |
| `Ffcda0ba168` | `W/components/funding-checkout-notice/funding-checkout-notice.component.css` | CSS | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fcfec4201d5` | `W/components/funding-checkout-notice/funding-checkout-notice.component.html` | HTML | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fa505f46d0f` | `W/components/funding-checkout-notice/funding-checkout-notice.component.ts` | Component `FundingCheckoutNoticeComponent@17-56` | KEEP · 0 | P0 · faible | 1 / 4 / 0 | — |
| `F992c6c0185` | `W/components/funding-contribution-form/funding-contribution-form.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F53ca6f0d5e` | `W/components/funding-contribution-form/funding-contribution-form.component.html` | HTML | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F7cd157ef77` | `W/components/funding-contribution-form/funding-contribution-form.component.ts` | Component `FundingContributionFormComponent@47-462` | KEEP · 0 | P1 · faible | 3 / 11 / 1 | — |
| `Fb2d8695080` | `W/components/funding-finance-summary/funding-finance-summary.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F9ed1d1195a` | `W/components/funding-finance-summary/funding-finance-summary.component.html` | HTML | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F0c85f4ea3b` | `W/components/funding-finance-summary/funding-finance-summary.component.ts` | Component `FundingFinanceSummaryComponent@15-33` | KEEP · 0 | P1 · faible | 1 / 3 / 0 | — |
| `F5cef0a21fe` | `W/components/funding-header/funding-header.component.ts` | Component `FundingHeaderComponent@20-441` | KEEP · 0 | P1 · faible | 14 / 3 / 1 | — |
| `Fffef3899bf` | `W/components/language-toggle/language-toggle.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fbf9df59e74` | `W/components/language-toggle/language-toggle.component.ts` | Component `LanguageToggleComponent@14-81` | KEEP · 0 | P1 · faible | 1 / 2 / 0 | — |
| `F5572b44109` | `W/components/site-music/site-music.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F4c12426330` | `W/components/site-music/site-music.component.ts` | Component `SiteMusicComponent@12-41` | KEEP · 0 | P1 · faible | 2 / 2 / 0 | — |
| `F96edd55e7a` | `W/components/sponsorship-followup/sponsorship-access-recovery.component.ts` | Component `SponsorshipAccessRecoveryComponent@17-123` | KEEP · 0 | P0 · faible | 2 / 5 / 0 | — |
| `F1bdcb8027c` | `W/components/sponsorship-followup/sponsorship-followup-form.component.html` | HTML | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fcfc15a1b97` | `W/components/sponsorship-followup/sponsorship-followup-form.component.ts` | Component `SponsorshipFollowupFormComponent@65-416` | KEEP · 0 | P0 · faible | 1 / 9 / 0 | — |
| `F94c4b9553e` | `W/components/sponsorship-followup/sponsorship-followup-library.component.html` | HTML | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F360b435fa3` | `W/components/sponsorship-followup/sponsorship-followup-library.component.ts` | Component `SponsorLibraryComponent@15-112` | KEEP · 0 | P0 · faible | 1 / 4 / 0 | — |
| `F383e40f6ca` | `W/components/sponsorship-followup/sponsorship-followup-media.component.css` | CSS | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `Faecb63fc62` | `W/components/sponsorship-followup/sponsorship-followup-media.component.html` | HTML | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F01cb21aa96` | `W/components/sponsorship-followup/sponsorship-followup-media.component.ts` | Component `SponsorshipFollowupMediaComponent@37-358` | KEEP · 0 | P0 · faible | 1 / 10 / 0 | — |
| `Fb2b3e1f1f9` | `W/components/sponsorship-followup/sponsorship-followup-organization.component.css` | CSS | KEEP · 0 | P0 · moyenne | 2 / 0 / 0 | — |
| `Fc0f9c39890` | `W/components/sponsorship-followup/sponsorship-followup-organization.component.html` | HTML | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F22a934c5aa` | `W/components/sponsorship-followup/sponsorship-followup-organization.component.ts` | Component `SponsorshipOrganizationComponent@23-138` | KEEP · 0 | P0 · faible | 1 / 6 / 0 | — |
| `Fc55b585ab5` | `W/components/sponsorship-followup/sponsorship-followup-status.component.css` | CSS | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fd03c6c0ea4` | `W/components/sponsorship-followup/sponsorship-followup-status.component.html` | HTML | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F7ea474fc83` | `W/components/sponsorship-followup/sponsorship-followup-status.component.ts` | Component `SponsorshipFollowupStatusComponent@21-148` | KEEP · 0 | P0 · faible | 1 / 7 / 0 | — |
| `F38a6182626` | `W/components/sponsorship-followup/sponsorship-followup.css` | CSS | KEEP · 0 | P0 · moyenne | 6 / 0 / 0 | — |
| `Fc9480a268a` | `W/components/sponsorship-followup/sponsorship-moderation-followup.component.html` | HTML | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fa36f84216f` | `W/components/sponsorship-followup/sponsorship-moderation-followup.component.ts` | Component `SponsorshipModerationFollowupComponent@25-157` | KEEP · 0 | P0 · faible | 1 / 6 / 0 | — |
| `Ff2df82a711` | `W/components/sponsorship-offer-summary/sponsorship-offer-summary.component.css` | CSS | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F3faa059a18` | `W/components/sponsorship-offer-summary/sponsorship-offer-summary.component.html` | HTML | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `Febd87d658a` | `W/components/sponsorship-offer-summary/sponsorship-offer-summary.component.ts` | Component `SponsorshipOfferSummaryComponent@15-60` | KEEP · 0 | P0 · faible | 3 / 4 / 0 | — |
| `F07ab987b86` | `W/components/support-form.css` | CSS | KEEP · 0 | P1 · faible | 2 / 0 / 0 | — |
| `F100c39acad` | `W/config/boutique-products.config.ts` | module `BOUTIQUE_FEATURED_PRODUCTS@14-45` | KEEP · 0 | P1 · faible | 3 / 1 / 2 | — |
| `F9d1f4612fd` | `W/models/boutique-product.model.ts` | contrat `BoutiqueProduct@4-20` | KEEP · 0 | P1 · faible | 3 / 0 / 0 | — |
| `Ffa8575f1f0` | `W/models/funding-home.utils.ts` | contrat `monthlyGoalProgress@30-41` | KEEP · 0 | P1 · faible | 5 / 1 / 1 | — |
| `Fe1acb94f42` | `W/models/public-builders.utils.ts` | contrat `isPublicBuildersResponse@5-51` | KEEP · 0 | P1 · faible | 2 / 2 / 1 | — |
| `Fb8144b7e1c` | `W/models/public-sponsors.utils.ts` | contrat `isPublicSponsorshipsResponse@27-109` | KEEP · 0 | P0 · faible | 4 / 2 / 1 | — |
| `Ffac651734a` | `W/models/sponsorship-followup-ui.ts` | contrat `sponsorshipDetailsFromFollowup@33-43` | KEEP · 0 | P0 · faible | 12 / 1 / 5 | — |
| `Fb97858d33a` | `W/pages/api-keys-page/api-key-cards.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fe21706b6e2` | `W/pages/api-keys-page/api-key-cards.component.html` | HTML | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F2249a085cb` | `W/pages/api-keys-page/api-key-cards.component.ts` | Component `ApiKeyCardsComponent@12-23` | KEEP · 0 | P1 · faible | 1 / 4 / 0 | — |
| `F4e6236d6c7` | `W/pages/api-keys-page/api-key-commands.component.css` | CSS | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fcfb5964494` | `W/pages/api-keys-page/api-key-commands.component.html` | HTML | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fdcd497cb90` | `W/pages/api-keys-page/api-key-commands.component.ts` | Component `ApiKeyCommandsComponent@12-23` | KEEP · 0 | P0 · faible | 1 / 4 / 0 | — |
| `F53d13c626d` | `W/pages/api-keys-page/api-key-permissions.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Faec12aeb7b` | `W/pages/api-keys-page/api-key-permissions.component.html` | HTML | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F255f3fc86c` | `W/pages/api-keys-page/api-key-permissions.component.ts` | Component `ApiKeyPermissionsComponent@7-17` | KEEP · 0 | P1 · faible | 1 / 4 / 0 | — |
| `Fae7aecf940` | `W/pages/api-keys-page/api-key-rotation.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fe54d2679bc` | `W/pages/api-keys-page/api-key-rotation.component.html` | HTML | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F5a620d0bb6` | `W/pages/api-keys-page/api-key-rotation.component.ts` | Component `ApiKeyRotationComponent@7-17` | KEEP · 0 | P1 · faible | 1 / 4 / 0 | — |
| `Fed0f3a2639` | `W/pages/api-keys-page/api-keys-catalog.ts` | module `projectApiKeyCards@117-164` | KEEP · 0 | P1 · faible | 6 / 2 / 1 | — |
| `F69431e2546` | `W/pages/api-keys-page/api-keys-panel.css` | CSS | KEEP · 0 | P1 · faible | 5 / 0 / 0 | — |
| `F8b3b400cff` | `W/pages/boutique-page/boutique-page.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F059e53e01d` | `W/pages/boutique-page/boutique-page.component.ts` | page `BoutiquePageComponent@34-366` | KEEP · 0 | P1 · forte | 1 / 8 / 0 | — |
| `Fa33403b7e7` | `W/pages/builders-page/builders-page.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F618c8b82b2` | `W/pages/builders-page/builders-page.component.html` | HTML | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fa57bcd24e9` | `W/pages/builders-page/builders-page.component.ts` | page `BuildersPageComponent@27-181` | KEEP · 0 | P1 · forte | 1 / 10 / 0 | — |
| `Ff526c7acb5` | `W/pages/funding-page/funding-page.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F40dfb7639e` | `W/pages/funding-page/funding-page.component.html` | HTML | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fe551f6c343` | `W/pages/funding-page/funding-page.component.ts` | page `FundingPageComponent@44-399` | KEEP · 0 | P1 · forte | 1 / 18 / 0 | J01 J02 |
| `F4213908bec` | `W/pages/funding-progress-page/funding-progress-page.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fff88104c37` | `W/pages/funding-progress-page/funding-progress-page.component.html` | HTML | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F606117e66c` | `W/pages/funding-progress-page/funding-progress-page.component.ts` | page `FundingProgressPageComponent@30-143` | KEEP · 0 | P1 · forte | 1 / 8 / 0 | — |
| `F33302e86d5` | `W/pages/music-page/music-page.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F7c986c3fee` | `W/pages/music-page/music-page.component.ts` | page `MusicPageComponent@21-159` | KEEP · 0 | P1 · forte | 1 / 5 / 0 | — |
| `Fa875da6e4a` | `W/pages/not-found-page/not-found-page.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F97ab2a4410` | `W/pages/not-found-page/not-found-page.component.ts` | page `NotFoundPageComponent@16-79` | KEEP · 0 | P1 · forte | 3 / 4 / 0 | — |
| `F0dff2dc9ed` | `W/pages/public-directory.css` | CSS | KEEP · 0 | P1 · moyenne | 2 / 0 / 0 | — |
| `F939624d4fb` | `W/pages/public-editorial.css` | CSS | KEEP · 0 | P1 · faible | 10 / 0 / 0 | — |
| `F78aae4980d` | `W/pages/sponsors-page/sponsors-page.component.css` | CSS | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F0a653341ba` | `W/pages/sponsors-page/sponsors-page.component.html` | HTML | KEEP · 0 | P0 · moyenne | 2 / 0 / 1 | — |
| `F1acfbb001a` | `W/pages/sponsors-page/sponsors-page.component.ts` | page `SponsorsPageComponent@35-226` | KEEP · 0 | P0 · forte | 2 / 12 / 1 | — |
| `Fd0f668925d` | `W/pages/sponsorship-followup-page/sponsorship-followup-page.component.css` | CSS | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F7f2d1b64ce` | `W/pages/sponsorship-followup-page/sponsorship-followup-page.component.html` | HTML | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F78e95c5a38` | `W/pages/sponsorship-followup-page/sponsorship-followup-page.component.ts` | page `SponsorshipFollowupPageComponent@33-141` | KEEP · 0 | P0 · forte | 1 / 16 / 0 | J06 |
| `Fc779fb44b5` | `W/pages/sponsorship-followup-page/sponsorship-followup-translations.ts` | module `registerSponsorshipFollowupJourneyTranslations@8-18` | KEEP · 0 | P0 · faible | 1 / 3 / 0 | — |
| `F8e88aa67d1` | `W/pages/stripe-setup-page/stripe-setup-account-panels.component.css` | CSS | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fb042ed1e26` | `W/pages/stripe-setup-page/stripe-setup-account-panels.component.html` | HTML | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F0ad4201caf` | `W/pages/stripe-setup-page/stripe-setup-account-panels.component.ts` | Component `StripeSetupAccountPanelsComponent@14-31` | KEEP · 0 | P0 · faible | 1 / 4 / 0 | — |
| `Fdd59e3d650` | `W/pages/stripe-setup-page/stripe-setup-controls.css` | CSS | KEEP · 0 | P0 · faible | 5 / 0 / 0 | — |
| `F935a6d9827` | `W/pages/stripe-setup-page/stripe-setup-diagnostic-panels.component.css` | CSS | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fca3b769690` | `W/pages/stripe-setup-page/stripe-setup-diagnostic-panels.component.html` | HTML | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F34bc11a6d1` | `W/pages/stripe-setup-page/stripe-setup-diagnostic-panels.component.ts` | Component `StripeSetupDiagnosticPanelsComponent@15-33` | KEEP · 0 | P0 · faible | 1 / 4 / 0 | — |
| `Fb86fe2e167` | `W/pages/stripe-setup-page/stripe-setup-progress.component.css` | CSS | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F72d4e86d4b` | `W/pages/stripe-setup-page/stripe-setup-progress.component.html` | HTML | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fe8c91cd7c1` | `W/pages/stripe-setup-page/stripe-setup-progress.component.ts` | Component `StripeSetupProgressComponent@6-19` | KEEP · 0 | P0 · faible | 1 / 4 / 0 | — |
| `F1d1efc2557` | `W/pages/stripe-setup-page/stripe-setup-projections.ts` | module `stripeSetupSteps@158-375` | KEEP · 0 | P0 · faible | 6 / 2 / 1 | — |
| `F36b5eb92f6` | `W/pages/stripe-setup-page/stripe-setup-steps.component.css` | CSS | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F1d99dd5d4e` | `W/pages/stripe-setup-page/stripe-setup-steps.component.html` | HTML | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F903b00135e` | `W/pages/stripe-setup-page/stripe-setup-steps.component.ts` | Component `StripeSetupStepsComponent@11-32` | KEEP · 0 | P0 · faible | 1 / 4 / 0 | — |
| `F63562cfc48` | `W/pages/webhooks-page/webhooks-commands-panel.component.css` | CSS | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F0794f05863` | `W/pages/webhooks-page/webhooks-commands-panel.component.html` | HTML | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fb1e9561bec` | `W/pages/webhooks-page/webhooks-commands-panel.component.ts` | Component `WebhooksCommandsPanelComponent@11-22` | KEEP · 0 | P0 · faible | 1 / 4 / 0 | — |
| `F912c74350b` | `W/pages/webhooks-page/webhooks-diagnostics-panel.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fefb1ffa975` | `W/pages/webhooks-page/webhooks-diagnostics-panel.component.html` | HTML | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F44178586f5` | `W/pages/webhooks-page/webhooks-diagnostics-panel.component.ts` | Component `WebhooksDiagnosticsPanelComponent@11-25` | KEEP · 0 | P1 · faible | 1 / 4 / 0 | — |
| `F558f421042` | `W/pages/webhooks-page/webhooks-endpoint-panel.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fc12f9ac552` | `W/pages/webhooks-page/webhooks-endpoint-panel.component.html` | HTML | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F0f01a0e491` | `W/pages/webhooks-page/webhooks-endpoint-panel.component.ts` | Component `WebhooksEndpointPanelComponent@10-22` | KEEP · 0 | P1 · faible | 1 / 4 / 0 | — |
| `Fce6bb398b1` | `W/pages/webhooks-page/webhooks-event-catalog.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Ff0e8e42e35` | `W/pages/webhooks-page/webhooks-event-catalog.component.html` | HTML | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fd458acd75a` | `W/pages/webhooks-page/webhooks-event-catalog.component.ts` | Component `WebhooksEventCatalogComponent@6-16` | KEEP · 0 | P1 · faible | 1 / 4 / 0 | — |
| `Fb97b4943ea` | `W/pages/webhooks-page/webhooks-panel.css` | CSS | KEEP · 0 | P1 · faible | 6 / 0 / 0 | — |
| `Fd6e747c4cb` | `W/pages/webhooks-page/webhooks-presentation.ts` | module `WEBHOOK_EVENTS@19-85` | KEEP · 0 | P1 · faible | 5 / 2 / 1 | — |
| `F334bd73b1b` | `W/pages/webhooks-page/webhooks-status.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F9c34415e6c` | `W/pages/webhooks-page/webhooks-status.component.html` | HTML | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F298893a0fe` | `W/pages/webhooks-page/webhooks-status.component.ts` | Component `WebhooksStatusComponent@12-24` | KEEP · 0 | P1 · faible | 1 / 5 / 0 | — |
| `F0e2f9bf843` | `W/services/checkout-attempt-cache.ts` | module `CheckoutAttemptCache@17-156` | KEEP · 0 | P0 · faible | 1 / 1 / 0 | — |
| `F6fa97252b0` | `W/services/checkout-attempt-coordination.ts` | module `coordinateCheckoutRecovery@80-207` | KEEP · 0 | P0 · faible | 3 / 3 / 2 | — |
| `F019c0fc7d5` | `W/services/checkout-attempts.ts` | module `CheckoutAttempts@44-379` | KEEP · 0 | P0 · faible | 3 / 9 / 2 | — |
| `F4059825a9d` | `W/services/checkout-error.ts` | module `CheckoutReconciliationRequiredError@2-9` | KEEP · 0 | P0 · faible | 10 / 0 / 4 | — |
| `F520f1ef039` | `W/services/checkout-intent.ts` | module `checkoutIntentPayload@6-31` | KEEP · 0 | P0 · faible | 2 / 1 / 1 | — |
| `Fc15f09dd7e` | `W/services/checkout-offer-recovery.ts` | module `CheckoutOfferRecovery@42-291` | KEEP · 0 | P0 · faible | 2 / 4 / 0 | — |
| `Fab66d5ba94` | `W/services/checkout-recovery-storage.ts` | module `CheckoutAttemptStorage@1-4` | KEEP · 0 | P0 · faible | 6 / 0 / 0 | — |
| `Fe25f67f4c7` | `W/services/checkout-recovery-store.ts` | module `createIndexedCheckoutRecoveryStore@67-138` | KEEP · 0 | P0 · faible | 2 / 1 / 1 | — |
| `F0aa3308644` | `W/services/checkout-status-monitor.service.ts` | Injectable `CheckoutStatusMonitor@9-123` | KEEP · 0 | P0 · faible | 3 / 1 / 0 | J01 J03 |
| `F589bef023c` | `W/services/contribution-activity.service.ts` | Injectable `ContributionActivityService@15-228` | KEEP · 0 | P1 · faible | 3 / 3 / 0 | — |
| `F66eeeb17da` | `W/services/funding-api-base-url.ts` | module `resolveFundingApiBaseUrl@2-13` | KEEP · 0 | P1 · faible | 7 / 0 / 1 | — |
| `Fbf5d786972` | `W/services/funding-home-controller.ts` | module `FundingHomeController@55-381` | KEEP · 0 | P1 · faible | 3 / 10 / 2 | — |
| `Ff5f601989c` | `W/services/funding-moderation.service.ts` | Injectable `FundingModerationService@22-65` | KEEP · 0 | P0 · faible | 17 / 2 / 2 | — |
| `F40297f825b` | `W/services/funding-public.client.ts` | client `FundingPublicClient@29-320` | KEEP · 0 | P1 · forte | 9 / 5 / 3 | J01 J02 J14 |
| `Fdb2f68e123` | `W/services/funding-seo.service.ts` | Injectable `FundingSeoService@17-127` | KEEP · 0 | P1 · faible | 11 / 1 / 0 | — |
| `Fd4bbf17eec` | `W/services/funding-sponsorship-followup.client.ts` | client `FundingSponsorshipFollowupClient@19-337` | KEEP · 0 | P0 · faible | 4 / 17 / 3 | J06 |
| `F07c4ee8c27` | `W/services/funding.service.ts` | Injectable `FundingService@38-332` | KEEP · 0 | P1 · faible | 28 / 24 / 4 | — |
| `Fab63b0ce80` | `W/services/public-funding-events.ts` | module `observePublicFunding@2-74` | KEEP · 0 | P1 · faible | 3 / 0 / 1 | — |
| `F3c817b8bec` | `W/services/site-music.service.ts` | Injectable `SiteMusicService@7-174` | KEEP · 0 | P1 · faible | 2 / 1 / 1 | — |
| `F3c7e5e6fd8` | `W/services/sponsorship-charter.service.ts` | Injectable `SponsorshipCharterService@14-45` | KEEP · 0 | P0 · faible | 2 / 3 / 0 | — |
| `F23a0b3735a` | `W/services/sponsorship-draft.service.ts` | Injectable `SponsorshipDraftService@21-148` | KEEP · 0 | P0 · faible | 2 / 3 / 0 | — |
| `F5b2a9e215e` | `W/services/sponsorship-followup-browser.ts` | module `SponsorshipFollowupBrowser@12-59` | KEEP · 0 | P0 · faible | 3 / 0 / 1 | — |
| `F892d4e5f15` | `W/services/sponsorship-followup-controller.ts` | module `SponsorshipFollowupController@35-267` | KEEP · 0 | P0 · faible | 3 / 6 / 2 | — |
| `F15f3310dac` | `W/services/sponsorship-followup-media-controller.ts` | module `SponsorshipFollowupMediaController@64-684` | KEEP · 0 | P0 · faible | 2 / 5 / 1 | — |
| `Fcf6ae7c575` | `W/services/sponsorship-media-usage-controller.ts` | module `SponsorshipMediaUsageController@50-261` | KEEP · 0 | P0 · faible | 2 / 6 / 1 | — |
| `Fbee5f00c02` | `W/services/sponsorship-offer-controller.ts` | module `SponsorshipOfferController@20-113` | KEEP · 0 | P0 · faible | 2 / 2 / 1 | — |
| `Ff3252a68b5` | `W/services/sponsorships.service.ts` | Injectable `SponsorshipsService@7-27` | KEEP · 0 | P0 · faible | 3 / 3 / 2 | — |
| `F3b3b559d16` | `W/services/stripe-setup-dev.service.ts` | Injectable `StripeSetupDevService@21-39` | KEEP · 0 | P0 · faible | 12 / 1 / 3 | — |
| `F3579e1a72d` | `V/assets/Le Gardien des Lumières.mp3` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F8dfede99db` | `V/assets/activity-hub-resource-atlas.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F087542b047` | `V/assets/admin-guide-panorama.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F356cafd31e` | `V/assets/admin-guide-princess-lion.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fe93cb61d07` | `V/assets/avatars/admin.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F523517f434` | `V/assets/avatars/operator.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F52aac6a7f7` | `V/assets/avatars/owner.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F7043a697ce` | `V/assets/avatars/viewer.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F804c286782` | `V/assets/boutique/.gitkeep` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F82dc2c73c2` | `V/assets/boutique/dragons/.gitkeep` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F38676580bf` | `V/assets/boutique/princesses/.gitkeep` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F0240c102e9` | `V/assets/boutique/unicorns/.gitkeep` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F61a28f21ee` | `V/assets/brands/SOURCES.txt` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fc274fbc836` | `V/assets/brands/facebook-logo.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F1ea06a8e18` | `V/assets/brands/linkedin-logo.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F708d44dfc3` | `V/assets/commandite-batisseurs.webp` | ressource | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `F3d6cf16a2c` | `V/assets/engine-room-hall.svg` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fbe0812ecb3` | `V/assets/fonds-des-batisseurs-canada-coffre-lumineux-1920.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F1911c7d517` | `V/assets/fonds-des-batisseurs-canada-coffre-lumineux-960.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Feadf051be2` | `V/assets/fonds-des-batisseurs-canada-coffre-lumineux.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fea50f0a8c0` | `V/assets/fonds-des-batisseurs-dragon-coffre-fort-1920.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F339fce2c23` | `V/assets/fonds-des-batisseurs-dragon-coffre-fort-960.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F470c6d0de4` | `V/assets/fonds-des-batisseurs-dragon-coffre-fort.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fec98622de0` | `V/assets/fonds-des-batisseurs-dragon-coffre-lumineux-1672.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fec8de574ad` | `V/assets/fonds-des-batisseurs-dragon-coffre-lumineux-960.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fbdf1cd589e` | `V/assets/fonds-des-batisseurs-dragon-coffre-lumineux.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F4e50b1b8aa` | `V/assets/fonds-des-batisseurs-feuille-erable-lumineuse-1920.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F7b58c8bd4f` | `V/assets/fonds-des-batisseurs-feuille-erable-lumineuse-960.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F3b4decc2f6` | `V/assets/fonds-des-batisseurs-feuille-erable-lumineuse.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F7c02bc331d` | `V/assets/gardien-fonds-batisseurs-openg7.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F475713d54f` | `V/assets/guardian-placeholder.svg` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F2eec2163d8` | `V/assets/i18n/funding-followup-journey.en.json` | i18n | KEEP · 0 | P0 · faible | 1 / 0 / 0 | — |
| `F573fbb10eb` | `V/assets/i18n/funding-followup-journey.fr-CA.json` | i18n | KEEP · 0 | P0 · faible | 1 / 0 / 0 | — |
| `F93e900858d` | `V/assets/openg7-aurora-1536.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F649790af5e` | `V/assets/openg7-aurora-768.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F01ef7960c6` | `V/assets/openg7-background-dragon-forteresse-or.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F3b43a73c23` | `V/assets/openg7-beacon-1536.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fb2a8c3297d` | `V/assets/openg7-beacon-768.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fe71b54de49` | `V/assets/openg7-boutique-northdragon-background.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F6bdea72c23` | `V/assets/openg7-bridge-1536.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F9f42667868` | `V/assets/openg7-bridge-768.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F1777a5cb8d` | `V/assets/openg7-ca-election-day-ops-results-audit-miniature-480.webp` | ressource | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `Fa42a4c6b10` | `V/assets/openg7-ca-election-day-ops-results-audit-miniature-960.webp` | ressource | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `F1e1c0554e1` | `V/assets/openg7-ca-election-day-ops-results-audit-miniature.png` | ressource | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `Fcff3eac25c` | `V/assets/openg7-ca-election-day-ops-results-audit.png` | ressource | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `F0a5b9489b0` | `V/assets/openg7-ca-voter-register-official-docs-miniature-480.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F928afd4b69` | `V/assets/openg7-ca-voter-register-official-docs-miniature-960.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F26825a8182` | `V/assets/openg7-ca-voter-register-official-docs-miniature.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fc56e96152e` | `V/assets/openg7-ca-voter-register-official-docs.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F1b59508b2d` | `V/assets/openg7-canadian-vehicle-registry-miniature-480.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fcc3bb699d1` | `V/assets/openg7-canadian-vehicle-registry-miniature-960.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F2dfa9da9aa` | `V/assets/openg7-canadian-vehicle-registry-miniature.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fc5b31c8ffa` | `V/assets/openg7-canadian-vehicle-registry.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F15d9c752dc` | `V/assets/openg7-clinical-workforce-exchange-canada-miniature-480.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fdf7a0ef9b1` | `V/assets/openg7-clinical-workforce-exchange-canada-miniature-960.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F64cf4837b9` | `V/assets/openg7-clinical-workforce-exchange-canada-miniature.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fde308fb580` | `V/assets/openg7-clinical-workforce-exchange-canada.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fcbf4316d9d` | `V/assets/openg7-coffre-fort-ferme-dragon-1920.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fbc0c3497c9` | `V/assets/openg7-coffre-fort-ferme-dragon-960.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Ff0f3defc97` | `V/assets/openg7-coffre-fort-ferme-dragon.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fdfc7c96f28` | `V/assets/openg7-community-1536.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F205baa28c2` | `V/assets/openg7-community-768.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fb557718c9f` | `V/assets/openg7-dragon-dime-coffre-fort-1920.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F69609d88a7` | `V/assets/openg7-dragon-dime-coffre-fort-960.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fac5cc033c0` | `V/assets/openg7-dragon-dime-coffre-fort.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F562aa90afe` | `V/assets/openg7-firewall-cybersecurite-canada-miniature-480.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F5d12f964c2` | `V/assets/openg7-firewall-cybersecurite-canada-miniature-960.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F8485c55898` | `V/assets/openg7-firewall-cybersecurite-canada-miniature.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F572ad4abb7` | `V/assets/openg7-firewall-cybersecurite-canada.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F33ee8f3765` | `V/assets/openg7-funding-platform-dragon-coffre-miniature-480.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F1d186e1e75` | `V/assets/openg7-funding-platform-dragon-coffre-miniature-960.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fa219aa4144` | `V/assets/openg7-funding-platform-dragon-coffre-miniature.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F00777d2f7a` | `V/assets/openg7-funding-platform-dragon-coffre.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F3706d10b4f` | `V/assets/openg7-govgraph-gouvernance-canada-miniature-480.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Ff361948604` | `V/assets/openg7-govgraph-gouvernance-canada-miniature-960.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F2fb5f637d1` | `V/assets/openg7-govgraph-gouvernance-canada-miniature.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F900fcf7ec0` | `V/assets/openg7-govgraph-gouvernance-canada.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F31612210dd` | `V/assets/openg7-health-supply-corridors-canada-miniature-480.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F87b6670243` | `V/assets/openg7-health-supply-corridors-canada-miniature-960.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fd5fc0180a9` | `V/assets/openg7-health-supply-corridors-canada-miniature.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F9eb5d891ec` | `V/assets/openg7-health-supply-corridors-canada.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F070974b811` | `V/assets/openg7-maple-1536.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F475962aecf` | `V/assets/openg7-maple-768.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F4d288f9e81` | `V/assets/openg7-medical-referral-router-canada-miniature-480.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F15cf89b7d3` | `V/assets/openg7-medical-referral-router-canada-miniature-960.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fbd48633011` | `V/assets/openg7-medical-referral-router-canada-miniature.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Faedecdebfc` | `V/assets/openg7-medical-referral-router-canada.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F8227ccecc2` | `V/assets/openg7-migration-flow-engine-canada-miniature-480.webp` | ressource | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `F3af6d031ac` | `V/assets/openg7-migration-flow-engine-canada-miniature-960.webp` | ressource | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `Fe7381a68c5` | `V/assets/openg7-migration-flow-engine-canada-miniature.png` | ressource | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `F51ba2e689c` | `V/assets/openg7-migration-flow-engine-canada.png` | ressource | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `F6f5a4ae6f6` | `V/assets/openg7-nexus-carte-canada-connecte-miniature-480.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F65a974f06a` | `V/assets/openg7-nexus-carte-canada-connecte-miniature-960.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F64534c2aaf` | `V/assets/openg7-nexus-carte-canada-connecte-miniature.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F204c360824` | `V/assets/openg7-nexus-carte-canada-connecte.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fc00105e614` | `V/assets/openg7-northdragon-1536.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fbbc2837350` | `V/assets/openg7-northdragon-768.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F7c784c6d05` | `V/assets/openg7-patient-navigation-canada-miniature-480.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fee526439b0` | `V/assets/openg7-patient-navigation-canada-miniature-960.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fc571b260af` | `V/assets/openg7-patient-navigation-canada-miniature.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F347bec64af` | `V/assets/openg7-patient-navigation-canada.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F962062542c` | `V/assets/openg7-social-communautes-connectees-canada-1920.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fc768f8a587` | `V/assets/openg7-social-communautes-connectees-canada-960.webp` | ressource | KEEP · 0 | P1 · faible | 3 / 0 / 0 | — |
| `Fe7b3788150` | `V/assets/openg7-social-communautes-connectees-canada-miniature-480.webp` | ressource | KEEP · 0 | P1 · faible | 1 / 0 / 0 | — |
| `F60117cae00` | `V/assets/openg7-social-communautes-connectees-canada-miniature-960.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F6101d8e79f` | `V/assets/openg7-social-communautes-connectees-canada-miniature.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F812c2e04b2` | `V/assets/openg7-social-communautes-connectees-canada.png` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F455618e945` | `V/assets/openg7-stripe-setup-dragon-banner.png` | ressource | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `Fe2a297d5a3` | `V/assets/openg7-valley-1536.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fe5a668edb6` | `V/assets/openg7-valley-768.webp` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F4a030265f8` | `V/index.html` | HTML | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F47d1d69ae5` | `C/public-reference.ts` | module `PublicReferenceLookupFoundResponse@27-40` | KEEP · 0 | P1 · faible | 2 / 2 / 0 | — |
| `Fda3405fb9b` | `C/sponsorship-followup.ts` | module `SponsorshipFollowupResponse@67-93` | KEEP · 0 | P0 · faible | 2 / 5 / 0 | J06 |
| `F9a596ee487` | `T/boutique-products.test.mjs` | test Node `test@59-80` | KEEP · 0 | P1 · moyenne | 0 / 2 / 0 | — |
| `F08b3687f42` | `T/browser/public-sponsor-logo-cache.mjs` | support test `test@14-117` | KEEP · 0 | P0 · faible | 0 / 3 / 0 | — |
| `F5342951103` | `T/checkout-attempts.test.mjs` | test Node `test@362-450` | KEEP · 0 | P0 · moyenne | 0 / 4 / 0 | J01 |
| `Ff0abc746bf` | `T/contribution-public-reference.test.mjs` | test Node `test@24-47` | KEEP · 0 | P1 · moyenne | 0 / 2 / 0 | — |
| `Ff5696083be` | `T/fixtures/public-sponsors.d.mts` | support test `sponsorsResponse@10-16` | KEEP · 0 | P0 · faible | 0 / 1 / 0 | — |
| `F94f872e60a` | `T/fixtures/public-sponsors.mjs` | support test `sponsorProfile@1-30` | KEEP · 0 | P0 · faible | 3 / 0 / 0 | — |
| `F9aef8ec63f` | `T/funding-checkout-verification-form.test.mjs` | test Node `test@129-187` | KEEP · 0 | P0 · moyenne | 0 / 3 / 0 | — |
| `F4e85f06049` | `T/funding-home-controller.test.mjs` | test Node `test@643-715` | KEEP · 0 | P1 · moyenne | 0 / 3 / 0 | — |
| `Fc16c386e48` | `T/funding-home.test.mjs` | test Node `test@11-35` | KEEP · 0 | P1 · moyenne | 0 / 1 / 0 | — |
| `F05bcdaf32a` | `T/funding-public-transport.test.mjs` | test Node `requests@179-326` | KEEP · 0 | P1 · moyenne | 0 / 3 / 0 | — |
| `Fef7c41e752` | `T/funding-service-transports.test.mjs` | test Node `test@120-215` | KEEP · 0 | P1 · moyenne | 0 / 7 / 0 | — |
| `Fb99a76e13f` | `T/funding-sponsorship-followup-transport.test.mjs` | test Node `test@250-329` | KEEP · 0 | P0 · faible | 0 / 4 / 0 | — |
| `F93bbce39db` | `T/integration/public-sponsors.integration.mjs` | intégration `test@11-397` | KEEP · 0 | P0 · faible | 0 / 4 / 0 | — |
| `Fc4a2759b58` | `T/legacy-sponsorship-details-http.test.mjs` | test Node `test@16-38` | KEEP · 0 | P0 · moyenne | 0 / 1 / 0 | — |
| `F077aea97ad` | `T/playwright-boutique-ui.config.mjs` | support test | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `Fa5030a8af3` | `T/playwright/admin-platform-tailwind.spec.ts` | Playwright `test@274-394` | KEEP · 0 | P1 · moyenne | 0 / 3 / 0 | — |
| `Ff13df95ae7` | `T/playwright/boutique.spec.ts` | Playwright `test@17-145` | KEEP · 0 | P1 · moyenne | 0 / 2 / 0 | — |
| `F696492c575` | `T/playwright/builders-directory.spec.ts` | Playwright `test@49-66` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `Fb0280d0742` | `T/playwright/builders-public.spec.ts` | Playwright `test@156-183` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `Fdfe36ee20c` | `T/playwright/dev-tools-pages.spec.ts` | Playwright `test@191-246` | KEEP · 0 | P1 · moyenne | 0 / 2 / 0 | — |
| `F8a818574e9` | `T/playwright/docker-public-smoke.spec.ts` | Playwright `test@84-134` | KEEP · 0 | P1 · faible | 0 / 3 / 0 | — |
| `F058a80795e` | `T/playwright/funding-home-trust.spec.ts` | Playwright `test@406-551` | KEEP · 0 | P1 · faible | 0 / 2 / 0 | — |
| `Ffbf0dc0ad8` | `T/playwright/mobile-public-responsive.spec.ts` | Playwright `test@52-88` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `Fdcea8fdf9f` | `T/playwright/personal-donation-navigation.spec.ts` | Playwright `test@9-46` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `F01dee84579` | `T/playwright/public-journeys.spec.ts` | Playwright `test@164-287` | KEEP · 0 | P1 · faible | 0 / 2 / 0 | — |
| `Fd234a378f4` | `T/playwright/public-progress.spec.ts` | Playwright `test@140-244` | KEEP · 0 | P1 · faible | 0 / 2 / 0 | — |
| `Ff1f8a659be` | `T/playwright/public-static-pages.spec.ts` | Playwright `test@107-208` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `F319b078d6b` | `T/playwright/reference-recovery-acceptance.spec.ts` | Playwright `test@28-493` | KEEP · 0 | P1 · faible | 0 / 7 / 0 | — |
| `Fb749f13c3a` | `T/playwright/sponsorship-followup.spec.ts` | Playwright `test@108-246` | KEEP · 0 | P0 · faible | 0 / 7 / 0 | J06 |
| `F94248edb50` | `T/playwright/sponsorship-offer.ui.ts` | support test `registerSponsorshipOfferTests@892-1923` | KEEP · 0 | P0 · moyenne | 3 / 5 / 0 | — |
| `F301e261017` | `T/playwright/support/sponsorship-followup.ts` | support test `mock@38-115` | KEEP · 0 | P0 · faible | 5 / 2 / 0 | — |
| `F215317f5e2` | `T/public-builders.test.mjs` | test Node `test@49-95` | KEEP · 0 | P1 · moyenne | 0 / 2 / 0 | — |
| `F8b68754006` | `T/public-navigation.test.mjs` | test Node `fixture@27-69` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `Fd761800a54` | `T/public-payments-http.test.mjs` | test Node `fixture@34-146` | KEEP · 0 | P0 · faible | 0 / 5 / 0 | — |
| `F9a1694d465` | `T/public-progress.test.mjs` | test Node `test@86-118` | KEEP · 0 | P1 · faible | 0 / 2 / 0 | — |
| `Ff6092d3971` | `T/public-references-http.test.mjs` | test Node `fixture@10-72` | KEEP · 0 | P1 · moyenne | 0 / 2 / 0 | — |
| `Ffeae57a203` | `T/public-sponsor-media-http.test.mjs` | test Node `fixture@15-100` | KEEP · 0 | P0 · moyenne | 0 / 1 / 0 | — |
| `F94a40a018e` | `T/public-sponsors.test.mjs` | test Node `test@35-83` | KEEP · 0 | P0 · moyenne | 0 / 3 / 0 | — |
| `F5773838983` | `T/smoke-public.test.mjs` | test Node `startStubServer@17-48` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `F3227c1beba` | `T/sponsor-organization-http.test.mjs` | test Node `test@5-80` | KEEP · 0 | P0 · moyenne | 0 / 1 / 0 | — |
| `F9a53b2dab3` | `T/sponsorship-followup-browser.test.mjs` | test Node `test@21-48` | KEEP · 0 | P0 · moyenne | 0 / 2 / 0 | — |
| `F8de5351a0d` | `T/sponsorship-followup-controller.test.mjs` | test Node `fixture@45-119` | KEEP · 0 | P0 · moyenne | 0 / 2 / 0 | — |
| `F359eede2ae` | `T/sponsorship-followup-http.test.mjs` | test Node `fixture@68-164` | KEEP · 0 | P0 · faible | 0 / 4 / 0 | J06 |
| `Fbf4655b5df` | `T/sponsorship-followup-links.test.mjs` | test Node `test@9-39` | KEEP · 0 | P0 · moyenne | 0 / 1 / 0 | — |
| `Fa5c50a6c17` | `T/sponsorship-followup-media-controller.test.mjs` | test Node `fixture@74-166` | KEEP · 0 | P0 · moyenne | 0 / 3 / 0 | — |
| `F3f63c33da3` | `T/sponsorship-followup-media-http.test.mjs` | test Node `fixture@90-286` | KEEP · 0 | P0 · faible | 0 / 6 / 0 | J06 |
| `F5f1f2423f0` | `T/sponsorship-followup.test.mjs` | test Node `test@31-60` | KEEP · 0 | P0 · moyenne | 0 / 2 / 0 | — |
| `Fa3fc1893c8` | `T/sponsorship-media-usage-controller.test.mjs` | test Node `fixture@48-92` | KEEP · 0 | P0 · moyenne | 0 / 4 / 0 | — |
| `F4a3772dec8` | `T/sponsorship-offer-controller.test.mjs` | test Node `test@186-214` | KEEP · 0 | P0 · moyenne | 0 / 1 / 0 | — |
| `F9183c1e3a9` | `T/support/funding-home-source.mjs` | support test `readFundingHomeSource@5-25` | KEEP · 0 | P1 · faible | 2 / 0 / 0 | — |
| `F0ddf9d4d6f` | `T/support/public-navigation.d.mts` | support test `navigatePublicPageAfterNetworkChange@3-8` | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F7cce992c92` | `T/support/public-navigation.mjs` | support test `navigatePublicPageAfterNetworkChange@3-76` | KEEP · 0 | P1 · faible | 3 / 0 / 0 | — |
| `F29959a90cd` | `T/support/sponsorship-followup-source.mjs` | support test `readSponsorshipFollowupSource@6-31` | KEEP · 0 | P0 · faible | 2 / 1 / 0 | — |
| `F09d1ec8c0b` | `T/web-dev-tools-api-keys.test.mjs` | test Node `test@25-61` | KEEP · 0 | P1 · moyenne | 0 / 1 / 0 | — |
| `Fa90e82924c` | `T/web-dev-tools-stripe-setup.test.mjs` | test Node `test@104-156` | KEEP · 0 | P0 · moyenne | 0 / 1 / 0 | — |
| `F8ad8478ecd` | `T/web-dev-tools-webhooks.test.mjs` | test Node `test@6-10` | KEEP · 0 | P1 · moyenne | 0 / 1 / 0 | — |

### demo · Démonstrations (90)

Isoler les parcours illustratifs. Démonstration.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `Fde7cc986aa` | `W/activity-hub/activity-hub-activity.ts` | module `HUB_ACTIVITIES@93-227` | KEEP · 0 | P2 · moyenne | 5 / 0 / 1 | — |
| `Fcc9852b9dd` | `W/activity-hub/activity-hub-briefing.component.css` | CSS | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `Fabb44d0e45` | `W/activity-hub/activity-hub-briefing.component.html` | HTML | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F236125271e` | `W/activity-hub/activity-hub-briefing.component.ts` | Component `ActivityHubBriefingComponent@22-106` | KEEP · 0 | P2 · moyenne | 1 / 7 / 0 | — |
| `F31fdf0a0fc` | `W/activity-hub/activity-hub-dashboard.component.css` | CSS | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `Fe7ae3fbdbe` | `W/activity-hub/activity-hub-dashboard.component.html` | HTML | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F48e71f4226` | `W/activity-hub/activity-hub-dashboard.component.ts` | Component `ActivityHubDashboardComponent@36-132` | KEEP · 0 | P2 · moyenne | 1 / 9 / 0 | — |
| `F7659f1252f` | `W/activity-hub/activity-hub-embedded.component.ts` | Component `ActivityHubEmbeddedComponent@11-26` | KEEP · 0 | P2 · moyenne | 1 / 1 / 0 | — |
| `Fbd51eed42f` | `W/activity-hub/activity-hub-entry.component.css` | CSS | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F820ce60ee7` | `W/activity-hub/activity-hub-entry.component.html` | HTML | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `Fc4ecc0f843` | `W/activity-hub/activity-hub-entry.component.ts` | Component `ActivityHubEntryComponent@14-30` | KEEP · 0 | P2 · moyenne | 1 / 4 / 0 | — |
| `F800c7a5950` | `W/activity-hub/activity-hub-experience.ts` | module `HUB_DATA_SCENARIOS@3-9` | KEEP · 0 | P2 · moyenne | 3 / 1 / 0 | — |
| `F6b3a4bd817` | `W/activity-hub/activity-hub-fixtures.ts` | module `HUB_ENTRIES@39-175` | KEEP · 0 | P2 · moyenne | 4 / 0 / 0 | — |
| `F5495412c34` | `W/activity-hub/activity-hub-journal.component.css` | CSS | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `Faff75fee2e` | `W/activity-hub/activity-hub-journal.component.html` | HTML | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `Fe04671d3ba` | `W/activity-hub/activity-hub-journal.component.ts` | Component `ActivityHubJournalComponent@33-177` | KEEP · 0 | P2 · moyenne | 1 / 8 / 0 | — |
| `F0ba83acfeb` | `W/activity-hub/activity-hub-page.component.ts` | page `ActivityHubPageComponent@6-13` | KEEP · 0 | P2 · forte | 1 / 1 / 0 | — |
| `F76c746670a` | `W/activity-hub/activity-hub-workspace.component.css` | CSS | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F2bf3dd7013` | `W/activity-hub/activity-hub-workspace.component.html` | HTML | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F24a1e88054` | `W/activity-hub/activity-hub-workspace.component.ts` | Component `ActivityHubWorkspaceComponent@62-417` | KEEP · 0 | P2 · moyenne | 2 / 20 / 0 | — |
| `F83f389b910` | `W/activity-hub/i18n/activity-hub-briefing.en.json` | i18n | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F4ad5a21e34` | `W/activity-hub/i18n/activity-hub-briefing.fr-CA.json` | i18n | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F29ce676184` | `W/activity-hub/i18n/activity-hub-experience.en.json` | i18n | KEEP · 0 | P2 · moyenne | 2 / 0 / 0 | — |
| `F3cec4f511b` | `W/activity-hub/i18n/activity-hub-experience.fr-CA.json` | i18n | KEEP · 0 | P2 · moyenne | 2 / 0 / 0 | — |
| `F66183e591c` | `W/activity-hub/i18n/activity-hub-journal.en.json` | i18n | KEEP · 0 | P2 · moyenne | 2 / 0 / 0 | — |
| `Fe622a6dc6e` | `W/activity-hub/i18n/activity-hub-journal.fr-CA.json` | i18n | KEEP · 0 | P2 · moyenne | 2 / 0 / 0 | — |
| `Fff67be4dc0` | `W/activity-hub/i18n/activity-hub.en.json` | i18n | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F45a473f5c3` | `W/activity-hub/i18n/activity-hub.fr-CA.json` | i18n | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `Fe11d12e725` | `W/activity-hub/index.ts` | module | KEEP · 0 | P2 · moyenne | 3 / 2 / 0 | — |
| `Fde984ff576` | `W/service-delivery/dossier-media-preview.component.css` | CSS | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F505b55daaa` | `W/service-delivery/dossier-media-preview.component.html` | HTML | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F5d08e52141` | `W/service-delivery/dossier-media-preview.component.ts` | Component `DossierMediaPreviewComponent@17-50` | KEEP · 0 | P0 · moyenne | 2 / 3 / 1 | — |
| `F88f207aafc` | `W/service-delivery/i18n/service-demo-detail.en.json` | i18n | KEEP · 0 | P2 · moyenne | 2 / 0 / 0 | — |
| `F5ab220ca00` | `W/service-delivery/i18n/service-demo-detail.fr-CA.json` | i18n | KEEP · 0 | P2 · moyenne | 2 / 0 / 0 | — |
| `F117f1e8225` | `W/service-delivery/i18n/service-demo-editor.en.json` | i18n | KEEP · 0 | P2 · moyenne | 3 / 0 / 0 | — |
| `F3a7f3f7e23` | `W/service-delivery/i18n/service-demo-editor.fr-CA.json` | i18n | KEEP · 0 | P2 · moyenne | 3 / 0 / 0 | — |
| `F10e21f774b` | `W/service-delivery/i18n/service-demo-help.en.json` | i18n | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `Fdf4bafba72` | `W/service-delivery/i18n/service-demo-help.fr-CA.json` | i18n | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F3a0332e6ef` | `W/service-delivery/i18n/service-demo-list.en.json` | i18n | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F0a3281a89b` | `W/service-delivery/i18n/service-demo-list.fr-CA.json` | i18n | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `Ff6ad80b708` | `W/service-delivery/i18n/service-demo-navigation.en.json` | i18n | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F6cc3ff12f8` | `W/service-delivery/i18n/service-demo-navigation.fr-CA.json` | i18n | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `Fb03b641dd2` | `W/service-delivery/i18n/service-demo-preview.en.json` | i18n | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F72b071c2ad` | `W/service-delivery/i18n/service-demo-preview.fr-CA.json` | i18n | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F18923d2dac` | `W/service-delivery/i18n/service-demo.en.json` | i18n | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F7113a3be44` | `W/service-delivery/i18n/service-demo.fr-CA.json` | i18n | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `Fdac810c839` | `W/service-delivery/index.ts` | module | KEEP · 0 | P2 · moyenne | 3 / 2 / 0 | — |
| `F0a4caf9ff3` | `W/service-delivery/service-delivery-embedded.component.ts` | Component `ServiceDeliveryEmbeddedComponent@59-282` | KEEP · 0 | P2 · moyenne | 1 / 5 / 0 | — |
| `Fc0bcaa7d3a` | `W/service-delivery/service-delivery.routes.ts` | Component `ServiceDemoMissingComponent@28-42` | KEEP · 0 | P0 · forte | 1 / 10 / 0 | — |
| `F096f10145a` | `W/service-delivery/service-demo-actions.directive.ts` | Directive `ServiceDemoActionsDirective@12-25` | KEEP · 0 | P2 · moyenne | 4 / 1 / 0 | — |
| `Faf95e7ca87` | `W/service-delivery/service-demo-detail.component.html` | HTML | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `Fe5d0b9463f` | `W/service-delivery/service-demo-detail.component.ts` | Component `ServiceDemoDetailComponent@27-378` | KEEP · 0 | P2 · forte | 3 / 11 / 0 | — |
| `F17451a949f` | `W/service-delivery/service-demo-editor.component.html` | HTML | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F0cd748bc72` | `W/service-delivery/service-demo-editor.component.ts` | Component `ServiceDemoEditorComponent@23-259` | KEEP · 0 | P2 · forte | 2 / 12 / 0 | — |
| `Fb4ea3f1d2d` | `W/service-delivery/service-demo-embedded.css` | CSS | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F552284e5d8` | `W/service-delivery/service-demo-fixtures.ts` | module `DEMO_DOSSIERS@1-23` | KEEP · 0 | P2 · moyenne | 2 / 0 / 0 | — |
| `Facc4d2111b` | `W/service-delivery/service-demo-help.component.css` | CSS | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F95297a882b` | `W/service-delivery/service-demo-help.component.html` | HTML | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F0f361f8bf9` | `W/service-delivery/service-demo-help.component.ts` | Component `ServiceDemoHelpComponent@23-45` | KEEP · 0 | P2 · moyenne | 1 / 5 / 0 | — |
| `F9aeb64ceec` | `W/service-delivery/service-demo-history.component.html` | HTML | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F40bd9aa395` | `W/service-delivery/service-demo-history.component.ts` | Component `ServiceDemoHistoryComponent@80-227` | KEEP · 0 | P2 · forte | 2 / 11 / 0 | — |
| `F1e42309a6c` | `W/service-delivery/service-demo-link.directive.ts` | Directive `ServiceDemoLinkDirective@12-58` | KEEP · 0 | P2 · moyenne | 9 / 1 / 0 | — |
| `F0a39b8b3ba` | `W/service-delivery/service-demo-list.component.css` | CSS | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `Fe6a8358133` | `W/service-delivery/service-demo-list.component.html` | HTML | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F273ff90f2d` | `W/service-delivery/service-demo-list.component.ts` | Component `ServiceDemoListComponent@31-115` | KEEP · 0 | P2 · forte | 2 / 11 / 0 | — |
| `F9348cfd185` | `W/service-delivery/service-demo-motion.css` | CSS | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F027e1279d2` | `W/service-delivery/service-demo-navigation.css` | CSS | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F0dc49c2759` | `W/service-delivery/service-demo-navigation.ts` | Injectable `ServiceDemoNavigation@35-178` | KEEP · 0 | P2 · moyenne | 10 / 1 / 1 | — |
| `F206828f37a` | `W/service-delivery/service-demo-pages.ts` | module `DEMO_DETAIL_PAGES@4-154` | KEEP · 0 | P2 · moyenne | 4 / 1 / 0 | — |
| `F7c46835332` | `W/service-delivery/service-demo-preview.component.css` | CSS | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F3f20ea7067` | `W/service-delivery/service-demo-preview.component.ts` | Component `ServiceDemoPreviewComponent@17-212` | KEEP · 0 | P2 · moyenne | 3 / 7 / 0 | — |
| `F6f76b72fed` | `W/service-delivery/service-demo-shell.component.html` | HTML | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `Fd7e38ed3d9` | `W/service-delivery/service-demo-shell.component.ts` | Component `ServiceDemoShellComponent@63-357` | KEEP · 0 | P2 · moyenne | 2 / 20 / 0 | — |
| `Ff118a82152` | `W/service-delivery/service-demo-state.ts` | Injectable `ServiceDemoState@57-291` | KEEP · 0 | P2 · moyenne | 11 / 10 / 0 | — |
| `F1b86317876` | `W/service-delivery/service-demo-tabs.directive.ts` | Directive `ServiceDemoTabsDirective@22-137` | KEEP · 0 | P2 · moyenne | 5 / 0 / 0 | — |
| `F61ac1b9c09` | `W/service-delivery/service-demo-transition.directive.ts` | Directive `ServiceDemoTransitionDirective@13-58` | KEEP · 0 | P2 · moyenne | 6 / 0 / 0 | — |
| `F11ce668f04` | `W/service-delivery/service-demo-workspace.component.html` | HTML | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `F85b8ac1dbe` | `W/service-delivery/service-demo-workspace.component.ts` | Component `ServiceDemoWorkspaceComponent@17-50` | KEEP · 0 | P2 · forte | 2 / 7 / 0 | — |
| `Fc147a40f53` | `W/service-delivery/service-demo.css` | CSS | KEEP · 0 | P2 · moyenne | 1 / 0 / 0 | — |
| `Febb1bd17d5` | `T/activity-hub-activity.test.mjs` | test Node `test@88-113` | KEEP · 0 | P2 · moyenne | 0 / 1 / 0 | — |
| `F69adc5db19` | `T/dossier-media-preview.test.mjs` | test Node `test@101-115` | KEEP · 0 | P0 · moyenne | 0 / 1 / 0 | — |
| `Fee81f6157b` | `T/playwright-activity-hub-embedded.config.mjs` | support test | KEEP · 0 | P2 · faible | 0 / 1 / 0 | — |
| `F99862704bf` | `T/playwright-activity-hub.config.mjs` | support test | KEEP · 0 | P2 · faible | 0 / 1 / 0 | — |
| `F4a510afe68` | `T/playwright-service-demo.config.mjs` | support test | KEEP · 0 | P2 · faible | 0 / 1 / 0 | — |
| `Fbecabd1e38` | `T/playwright/activity-hub-embedded.ui.spec.ts` | Playwright `fixtures@21-106` | KEEP · 0 | P2 · faible | 0 / 5 / 0 | — |
| `Fcaece2d353` | `T/playwright/activity-hub-journal.ui.spec.ts` | Playwright `test@253-326` | KEEP · 0 | P2 · faible | 0 / 1 / 0 | — |
| `F9fc9234f0a` | `T/playwright/activity-hub.ui.spec.ts` | Playwright `test@75-146` | KEEP · 0 | P2 · faible | 0 / 1 / 0 | — |
| `F313568d6e4` | `T/playwright/service-demo.ui.spec.ts` | Playwright `test@667-785` | KEEP · 0 | P2 · faible | 0 / 1 / 0 | — |
| `F154bf4ec39` | `T/service-demo-navigation.test.mjs` | test Node `test@53-117` | KEEP · 0 | P2 · moyenne | 0 / 1 / 0 | — |
| `Fd32c8ac742` | `T/service-demo-routing.test.mjs` | test Node `test@187-273` | KEEP · 0 | P2 · faible | 0 / 1 / 0 | — |

### dev · Outils locaux (37)

Isoler le diagnostic de développement. Selon environnement.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `F495f08d3a4` | `A/sandbox-events.ts` | module `createSandboxEvents@27-207` | KEEP · 0 | P1 · forte | 2 / 2 / 1 | — |
| `F7206578d0d` | `A/sandbox-fixture-images.ts` | module `sandboxFixtureImage@4-22` | KEEP · 0 | P1 · faible | 3 / 0 / 1 | — |
| `Fd7687af526` | `A/sandbox-fixture-media.ts` | module `sandboxFixtureMediaDefaults@10-45` | KEEP · 0 | P0 · faible | 1 / 3 / 0 | — |
| `Fde1aa1021d` | `A/sandbox-fixture.http.ts` | HTTP `createSandboxFixtureHttpHandler@22-135` | KEEP · 0 | P1 · forte | 2 / 4 / 1 | — |
| `F19904fb9ac` | `A/sandbox-fixture.service.ts` | service `SandboxFixtureService@64-318` | KEEP · 0 | P1 · faible | 3 / 7 / 1 | — |
| `Fcfa84249e5` | `W/components/admin-controller/admin-sandbox-scenarios.component.ts` | Component `AdminSandboxScenariosComponent@14-163` | KEEP · 0 | P1 · faible | 1 / 5 / 0 | — |
| `Fb99680d046` | `W/components/engine-supervision/engine-sandbox-fixture.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fae9653f65d` | `W/components/engine-supervision/engine-sandbox-fixture.component.html` | HTML | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Ff4c145a13f` | `W/components/engine-supervision/engine-sandbox-fixture.component.ts` | Component `EngineSandboxFixtureComponent@37-249` | KEEP · 0 | P1 · faible | 1 / 10 / 0 | — |
| `F826ab43566` | `W/models/sandbox-order.ts` | contrat `sandboxDeliveries@132-194` | KEEP · 0 | P1 · faible | 4 / 2 / 0 | — |
| `F5671b43954` | `W/pages/api-keys-page/api-keys-page.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F4496cdb710` | `W/pages/api-keys-page/api-keys-page.component.html` | HTML | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Ff1b0f9f102` | `W/pages/api-keys-page/api-keys-page.component.ts` | page `ApiKeysPageComponent@30-73` | KEEP · 0 | P1 · forte | 1 / 11 / 0 | — |
| `F602bedf527` | `W/pages/stripe-setup-page/stripe-setup-page.component.css` | CSS | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fd2375e9f74` | `W/pages/stripe-setup-page/stripe-setup-page.component.html` | HTML | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F8c7dd9ff39` | `W/pages/stripe-setup-page/stripe-setup-page.component.ts` | page `StripeSetupPageComponent@36-135` | KEEP · 0 | P0 · forte | 1 / 11 / 0 | — |
| `Fbeb613477d` | `W/pages/webhooks-page/webhooks-page.component.css` | CSS | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fa0c30dec0d` | `W/pages/webhooks-page/webhooks-page.component.html` | HTML | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fcab0c51cec` | `W/pages/webhooks-page/webhooks-page.component.ts` | page `WebhooksPageComponent@30-74` | KEEP · 0 | P1 · forte | 1 / 12 / 0 | — |
| `Fd2c04ffc16` | `W/services/admin-sandbox-flow.service.ts` | Injectable `AdminSandboxFlowService@75-801` | KEEP · 0 | P1 · faible | 5 / 4 / 1 | — |
| `Fe54017d82e` | `W/services/admin-sandbox.service.ts` | Injectable `AdminSandboxService@51-525` | KEEP · 0 | P1 · faible | 13 / 7 / 2 | — |
| `F378eee2f92` | `W/services/sandbox-events.ts` | module `watchSandbox@6-90` | KEEP · 0 | P1 · faible | 4 / 1 / 1 | — |
| `Ff5d8eb503d` | `C/sandbox-fixture.ts` | module `SandboxFixtureReceipt@8-18` | KEEP · 0 | P1 · faible | 1 / 0 / 0 | — |
| `F7ca644f867` | `T/admin-sandbox-events.test.mjs` | test Node `test@16-120` | KEEP · 0 | P1 · faible | 0 / 7 / 0 | — |
| `Fcb032062c1` | `T/admin-sandbox-flow-service.test.mjs` | test Node `fixture@40-238` | KEEP · 0 | P1 · moyenne | 0 / 3 / 0 | — |
| `Fed35142ec5` | `T/admin-sandbox-payment-service.test.mjs` | test Node `test@48-211` | KEEP · 0 | P0 · faible | 0 / 6 / 0 | — |
| `F68b51de29a` | `T/admin-sandbox.test.mjs` | test Node `test@296-376` | KEEP · 0 | P1 · faible | 0 / 14 / 0 | — |
| `F7398a64608` | `T/dev-web-docker.test.mjs` | test Node `test@23-79` | KEEP · 0 | P1 · faible | 0 / 3 / 0 | — |
| `Fcb386fa933` | `T/dev-web-gateway-control.test.mjs` | test Node `test@48-79` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `F52c04b349c` | `T/playwright/admin-sandbox-acceptance.spec.ts` | Playwright `test@19-516` | KEEP · 0 | P1 · faible | 0 / 6 / 0 | — |
| `Fb3b175f061` | `T/playwright/admin-sandbox-fixture.spec.ts` | Playwright `test@14-235` | KEEP · 0 | P1 · faible | 0 / 3 / 0 | — |
| `F585cbad19b` | `T/playwright/admin-sandbox-full-flow.spec.ts` | Playwright `test@12-284` | KEEP · 0 | P1 · faible | 0 / 4 / 0 | — |
| `Fb1a795ab90` | `T/sandbox-fixture.test.mjs` | test Node `test@182-256` | KEEP · 0 | P1 · faible | 0 / 3 / 0 | — |
| `Fc2f3d6326f` | `T/sandbox-recovery.test.mjs` | test Node `fixture@19-82` | KEEP · 0 | P1 · faible | 0 / 5 / 0 | — |
| `Fe41286726b` | `T/sandbox-workspace.test.mjs` | test Node `test@17-50` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `Fc9e6f0fc6d` | `T/support/sandbox-environment.mjs` | support test `environment@1-21` | KEEP · 0 | P1 · faible | 2 / 0 / 0 | — |
| `Fc11dce8150` | `T/web-dev-tools-ui.test.mjs` | test Node `test@7-22` | KEEP · 0 | P1 · faible | 0 / 2 / 0 | — |

### ops · Exploitation et infrastructure (331)

Conserver les contrats opérationnels. Selon environnement et mandat.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `F35a4b937fb` | `.github/actions/cache-angular/action.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F6e518d87e7` | `.github/actions/prepare-ubuntu-apt/action.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F041ce8ace6` | `.github/workflows/admin-acceptance.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F4edd91745c` | `.github/workflows/agent-docs.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Fc4d8c57e6d` | `.github/workflows/agent-standards.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F28802fbf11` | `.github/workflows/deploy.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F78a486ae9c` | `.github/workflows/operational-assurance.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Fd54e62c797` | `.github/workflows/structure.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F88fbe28c41` | `.yarnrc.yml` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F01b8691575` | `apps/funding-api/AGENTS.md` | document | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F9e86e7b606` | `apps/funding-api/Dockerfile` | ressource | KEEP · 0 | P1 · faible | 5 / 0 / 0 | — |
| `F6073907e70` | `apps/funding-api/Dockerfile.backup` | ressource | KEEP · 0 | P0 · faible | 1 / 0 / 0 | — |
| `F89d8bf9b3e` | `apps/funding-api/assets/sandbox-publication.png` | ressource | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `Fee7a9c6490` | `apps/funding-api/migrations/002_create_fundraiser_mvp_tables.sql` | SQL `stripe_events@3` | KEEP · 0 | P0 · moyenne | 2 / 0 / 1 | — |
| `F34f8a6f720` | `apps/funding-api/migrations/018_add_fund_achievement_tracking.sql` | SQL `idx_fund_allocations_progress_status@15` | KEEP · 0 | P0 · moyenne | 2 / 0 / 2 | — |
| `Fff43deedfc` | `apps/funding-api/migrations/021_create_operations_alerts.sql` | SQL `operations_alerts@1` | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `F0ed7b31827` | `apps/funding-api/migrations/024_create_admin_command_receipts.sql` | SQL `admin_command_receipts@1` | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `F602f882e15` | `apps/funding-api/migrations/040_allow_versioned_draft_restrictions_during_delivery.sql` | SQL | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `Fbefdc6cba6` | `apps/funding-api/migrations/048_qualified_derived_media_snapshot.sql` | SQL | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `F7d714e47dc` | `apps/funding-api/migrations/055_admin_automatic_responsibility_runs.sql` | SQL `admin_automatic_runs@3` | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `F7d2ba15ae2` | `apps/funding-api/migrations/063_create_expense_creation_receipts.sql` | SQL `expense_creation_receipts@1` | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `F86d739064f` | `apps/funding-api/package.json` | ressource | KEEP · 0 | P1 · faible | 1 / 0 / 0 | — |
| `F62527084e0` | `apps/funding-web/.postcssrc.json` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fa855c1cedd` | `apps/funding-web/AGENTS.md` | document | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fcc49883190` | `apps/funding-web/Dockerfile` | ressource | KEEP · 0 | P1 · faible | 3 / 0 / 0 | — |
| `F1acce6f6bb` | `apps/funding-web/nginx.conf` | ressource | KEEP · 0 | P1 · faible | 8 / 0 / 0 | — |
| `Fbb1c8ecaf4` | `apps/funding-web/package.json` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Feefabfea08` | `apps/funding-web/proxy.conf.json` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fbf68950fc3` | `apps/funding-web/proxy.docker.conf.json` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fa5c92e3fb3` | `W/activity-hub/README.md` | document | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F8cb2f97d86` | `W/activity-hub/resource-illustrations.prompt.txt` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F50f71099f3` | `W/components/admin-preflight-examination/preflight-service-preview.en.json` | ressource | KEEP · 0 | P0 · faible | 1 / 0 / 0 | — |
| `Ffe82da54d2` | `W/components/admin-preflight-examination/preflight-service-preview.fr-CA.json` | ressource | KEEP · 0 | P0 · faible | 1 / 0 / 0 | — |
| `F77aa2814f5` | `W/service-delivery/README.md` | document | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F27d2dfad97` | `V/robots.txt` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F54c353235f` | `V/sitemap.xml` | ressource | KEEP · 0 | P1 · faible | 5 / 0 / 0 | — |
| `Fd3f3bd6b73` | `V/styles/fonts/OFL-Inter.txt` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F2ea7a1f141` | `V/styles/fonts/OFL-Sora.txt` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F16f7faca87` | `V/styles/fonts/SOURCES.txt` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F368eb89044` | `V/styles/fonts/inter-latin-variable.woff2` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fe0127e2c8b` | `V/styles/fonts/sora-latin-variable.woff2` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F22c396a4f6` | `apps/funding-web/tools/bundle-report.mjs` | module `statsFile@6-8` | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Fb21fe981c9` | `apps/funding-web/tools/css-inventory.mjs` | module `componentStyles@195-300` | KEEP · 0 | P1 · moyenne | 1 / 0 / 1 | — |
| `Fcc6512fbad` | `apps/funding-web/tools/css-inventory.test.mjs` | test Node `test@21-75` | KEEP · 0 | P1 · moyenne | 0 / 1 / 0 | — |
| `Fe68d8894c4` | `apps/funding-web/tsconfig.app.json` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F45a7dd82c5` | `apps/production-launch-agent/Dockerfile` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Fa48368993d` | `apps/production-launch-agent/README.md` | document | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F8c9b275cd4` | `apps/production-launch-agent/checklists/maintenance.yaml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F830f7544a5` | `apps/production-launch-agent/checklists/production-launch-checklist.yaml` | ressource | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F2f0c793d0d` | `apps/production-launch-agent/checklists/rollback-checklist.yaml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F69f2907566` | `apps/production-launch-agent/database/.gitkeep` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F7513a0048c` | `apps/production-launch-agent/database/schema.sql` | SQL `deployments@1` | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Fae70093340` | `apps/production-launch-agent/docker-compose.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F714443d613` | `apps/production-launch-agent/logs/.gitkeep` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Faee473889e` | `apps/production-launch-agent/package.json` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F56de17281f` | `apps/production-launch-agent/src/agent/production-launch-agent.ts` | module `ProductionLaunchAgent@31-77` | KEEP · 0 | P1 · moyenne | 1 / 2 / 0 | — |
| `F197b9b5502` | `apps/production-launch-agent/src/agent/prompts.ts` | module `productionLaunchSystemPrompt@1-22` | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F5427d5d950` | `apps/production-launch-agent/src/commands/command-executor.ts` | module `CommandExecutor@6-27` | KEEP · 0 | P0 · moyenne | 1 / 3 / 0 | — |
| `F2b44f461cb` | `apps/production-launch-agent/src/commands/command-registry.ts` | module `CommandRegistry@24-183` | KEEP · 0 | P0 · moyenne | 3 / 1 / 0 | — |
| `F6590134de7` | `apps/production-launch-agent/src/config.ts` | module `loadConfig@57-98` | KEEP · 0 | P1 · moyenne | 2 / 1 / 0 | — |
| `Fc6b7be7e4c` | `apps/production-launch-agent/src/index.ts` | module `main@47-83` | KEEP · 0 | P1 · moyenne | 0 / 11 / 0 | — |
| `F06fe273805` | `apps/production-launch-agent/src/memory/sqlite-memory.ts` | module `SqliteMemoryStore@7-132` | KEEP · 0 | P1 · moyenne | 2 / 1 / 0 | — |
| `Fd9cc6dc760` | `apps/production-launch-agent/src/reporting/reporter.ts` | module `FileReporter@12-56` | KEEP · 0 | P1 · moyenne | 1 / 1 / 0 | — |
| `Fc03886d510` | `apps/production-launch-agent/src/ssh/ssh-service.ts` | module `SshService@11-92` | KEEP · 0 | P1 · moyenne | 3 / 1 / 0 | — |
| `Fb54a112e36` | `apps/production-launch-agent/src/tools/tool-registry.ts` | module `ToolRegistry@256-333` | KEEP · 0 | P1 · moyenne | 4 / 1 / 0 | — |
| `Ff8e410f0fd` | `apps/production-launch-agent/src/types/index.ts` | module `MemoryStore@113-136` | KEEP · 0 | P1 · moyenne | 11 / 0 / 0 | — |
| `F603de61957` | `apps/production-launch-agent/src/workflows/checklist-loader.ts` | module `parseStep@41-58` | KEEP · 0 | P1 · moyenne | 1 / 1 / 0 | — |
| `F70e1770bee` | `apps/production-launch-agent/src/workflows/workflow-engine.ts` | module `WorkflowEngine@4-87` | KEEP · 0 | P1 · moyenne | 2 / 2 / 0 | — |
| `F5c29af6fe6` | `apps/production-launch-agent/tsconfig.json` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F4024b3ac41` | `docker-compose.acceptance-preflight.yml` | ressource | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `Fde602d4a03` | `docker-compose.acceptance.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Fcdf3208128` | `docker-compose.backup.yml` | ressource | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `F29d8d8c569` | `docker-compose.e2e.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Fd6958ae9b2` | `docker-compose.identity.local.yml` | ressource | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `F0e28ad7556` | `docker-compose.identity.yml` | ressource | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `Fedf212a92b` | `docker-compose.local-tls.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F791a0fdf11` | `docker-compose.operations.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F1660ea435c` | `docker-compose.preflight-connector.identity.local.yml` | ressource | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `Faa3daa886a` | `docker-compose.preflight-inbox.yml` | ressource | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `F80ebdbe43c` | `docker-compose.preflight-rehearsal.yml` | ressource | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `Faea3a96fbe` | `docker-compose.preflight-runtime.yml` | ressource | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `Ff9284a243f` | `docker-compose.preflight-workshop.yml` | ressource | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `F35fb3656fe` | `docker-compose.preflight.yml` | ressource | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `F22ea3c3911` | `docker-compose.sandbox-preflight-cohere.yml` | ressource | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `F022cf3fa79` | `docker-compose.sandbox-preflight-storage.yml` | ressource | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `F581c3b57bf` | `docker-compose.sandbox-preflight.yml` | ressource | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `Fee8c0f99f3` | `docker-compose.sandbox-storage.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Ff535a54118` | `docker-compose.sandbox.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Fe45e45baed` | `docker-compose.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Ff4514b6ed1` | `docker/keycloak/Dockerfile` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F12741359ea` | `docker/keycloak/healthcheck.sh` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F8b204bc6f5` | `docker/keycloak/openg7-realm.json` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F7a7b243a9a` | `infrastructure/repair/Dockerfile` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F246620e136` | `infrastructure/repair/entrypoint.mjs` | module `run@38-61` | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F7ae45ad102` | `package.json` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F0c2589e647` | `packages/AGENTS.md` | document | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F32660aa972` | `packages/funding-core/package.json` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F86e147adab` | `packages/funding-i18n/package.json` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F8407c01dc9` | `packages/funding-models/package.json` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fca0e1da3ad` | `packages/funding-ui/package.json` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fcb91064dc5` | `scripts/AGENTS.md` | document | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F24ac329aa6` | `scripts/add-vps-alias.sh` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Fc5292eac0c` | `scripts/admin-acceptance.mjs` | module `run@144-169` | KEEP · 0 | P1 · moyenne | 0 / 1 / 0 | — |
| `F56c176c3a9` | `scripts/admin-sandbox.mjs` | module `main@180-709` | KEEP · 0 | P1 · moyenne | 8 / 6 / 0 | — |
| `F5018781952` | `scripts/backup-artifacts.mjs` | module `validateArchive@22-54` | KEEP · 0 | P0 · moyenne | 2 / 1 / 0 | — |
| `F2481baed52` | `scripts/backup.sh` | ressource | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `F97f169ce1c` | `scripts/benchmark-admin-load.mjs` | module `root@8` | KEEP · 0 | P1 · moyenne | 0 / 2 / 0 | — |
| `F204b2f336b` | `scripts/build-publication-review-gallery.mjs` | module `main@143-338` | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `Fba52d6e996` | `scripts/check-agent-docs.mjs` | module `inspectInstructions@158-184` | KEEP · 0 | P1 · moyenne | 0 / 1 / 0 | — |
| `Fa9a6eb7394` | `scripts/check-e2e-selection.mjs` | module `workflow@22-27` | KEEP · 0 | P1 · moyenne | 0 / 2 / 0 | — |
| `F5d98eaf847` | `scripts/check-project-standards.mjs` | module `checkProject@42-177` | KEEP · 0 | P1 · moyenne | 0 / 1 / 0 | — |
| `F663ab158b5` | `scripts/check.sh` | ressource | KEEP · 0 | P1 · moyenne | 4 / 0 / 0 | — |
| `Fda6cdee029` | `scripts/copy-env.sh` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F6b9773df17` | `scripts/db-migrate.mjs` | module `result@118-137` | KEEP · 0 | P1 · moyenne | 6 / 3 / 0 | — |
| `F525f1254f9` | `scripts/db-migrate.sh` | ressource | KEEP · 0 | P1 · moyenne | 7 / 0 / 0 | — |
| `F1cf941ae5d` | `scripts/db-psql.sh` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F055b567115` | `scripts/db-runtime-role.mjs` | module `usage@11-17` | KEEP · 0 | P0 · moyenne | 2 / 2 / 0 | — |
| `F37cb4e5e5a` | `scripts/deploy.sh` | ressource | KEEP · 0 | P1 · moyenne | 2 / 0 / 0 | — |
| `Ffa219e17bf` | `scripts/deployment-compose.sh` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F3b6c37ac9a` | `scripts/deployment-image-revision.sh` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F6e1b729f90` | `scripts/dev-web-docker.mjs` | module `main@221-500` | KEEP · 0 | P1 · moyenne | 1 / 5 / 0 | — |
| `F21e0f45fc1` | `scripts/docker-ready.mjs` | module `startDockerDesktop@47-88` | KEEP · 0 | P1 · moyenne | 4 / 0 / 0 | — |
| `F49c13b7510` | `scripts/docker-rebuild-prepared.mjs` | module `root@14` | KEEP · 0 | P1 · moyenne | 2 / 3 / 0 | — |
| `F24b94c2c2d` | `scripts/docker-recreate.mjs` | module `help@21-30` | KEEP · 0 | P1 · moyenne | 3 / 5 / 0 | — |
| `Ffc6c5c1bf3` | `scripts/docker-up.mjs` | module `help@38-75` | KEEP · 0 | P1 · moyenne | 10 / 7 / 0 | — |
| `F53868a6a1c` | `scripts/docker-update.mjs` | module `help@25-47` | KEEP · 0 | P1 · moyenne | 3 / 6 / 0 | — |
| `F191351a96b` | `scripts/e2e-seed.mjs` | module `result@48-70` | KEEP · 0 | P1 · moyenne | 6 / 5 / 0 | — |
| `Fc6d00aa1e5` | `scripts/email-dns.mjs` | module `usage@4-12` | KEEP · 0 | P0 · moyenne | 1 / 1 / 0 | — |
| `F364b42873c` | `scripts/install-vps.sh` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Fc81a198d84` | `scripts/keycloak-config.mjs` | module | KEEP · 0 | P1 · moyenne | 3 / 2 / 0 | — |
| `Fda9a4b7f65` | `scripts/keycloak-provision-user.mjs` | module | KEEP · 0 | P1 · moyenne | 9 / 3 / 0 | — |
| `F9af0bad4b1` | `scripts/keycloak-reset-password.mjs` | module `help@14-24` | KEEP · 0 | P1 · moyenne | 1 / 2 / 0 | — |
| `F223fa5ca7f` | `scripts/keycloak-sso.mjs` | module `read@7-17` | KEEP · 0 | P1 · moyenne | 0 / 1 / 0 | — |
| `F2f5edced43` | `scripts/lib/admin-acceptance-readiness.mjs` | module `waitForModerationIdentity@20-55` | KEEP · 0 | P1 · moyenne | 2 / 0 / 0 | — |
| `F7fb6aefe96` | `scripts/lib/admin-acceptance.mjs` | module `acceptanceEnvironment@20-74` | KEEP · 0 | P1 · moyenne | 7 / 1 / 0 | — |
| `F2320e2fffb` | `scripts/lib/admin-e2e-coverage.mjs` | module `validateAdminCoverage@104-185` | KEEP · 0 | P1 · moyenne | 2 / 0 / 0 | — |
| `Fd926eb904a` | `scripts/lib/admin-load-profile.mjs` | module `parseAdminLoadOptions@4-60` | KEEP · 0 | P1 · moyenne | 5 / 0 / 0 | — |
| `F1a1d2f98a7` | `scripts/lib/admin-sandbox.mjs` | module `cleanupSandboxResources@487-582` | KEEP · 0 | P1 · moyenne | 8 / 1 / 0 | — |
| `F9f5b7d5e9f` | `scripts/lib/backup-encryption.mjs` | module `decryptBackupFile@6-35` | KEEP · 0 | P0 · moyenne | 3 / 0 / 0 | — |
| `F023b30fe55` | `scripts/lib/database-migrations.mjs` | module `buildMigrationSql@88-198` | KEEP · 0 | P0 · moyenne | 14 / 0 / 0 | — |
| `F75b7957bb4` | `scripts/lib/database-runtime-role.mjs` | module `buildRuntimeRoleSql@23-104` | KEEP · 0 | P0 · moyenne | 27 / 0 / 0 | — |
| `F153713ee7d` | `scripts/lib/dev-web-docker.mjs` | module `localDevWebConfiguration@24-52` | KEEP · 0 | P1 · moyenne | 2 / 0 / 0 | — |
| `F70cdc3b0a5` | `scripts/lib/dev-web-gateway-control.mjs` | module `requestGatewayStop@74-127` | KEEP · 0 | P1 · moyenne | 2 / 0 / 0 | — |
| `Fca9c7d6a20` | `scripts/lib/dev-web-stripe.mjs` | module `startDevWebStripe@9-158` | KEEP · 0 | P0 · moyenne | 2 / 1 / 0 | — |
| `Fdf0f5b5db4` | `scripts/lib/docker-config.mjs` | module `dockerComposeFileArgs@81-107` | KEEP · 0 | P1 · moyenne | 20 / 2 / 0 | — |
| `F90a895751e` | `scripts/lib/docker-environment.mjs` | module `readDockerConfiguration@42-153` | KEEP · 0 | P1 · moyenne | 23 / 0 / 0 | — |
| `F542c81a48f` | `scripts/lib/docker-up.mjs` | module `dockerUpPlan@167-337` | KEEP · 0 | P1 · moyenne | 15 / 5 / 0 | — |
| `F63e4828c54` | `scripts/lib/docker-update.mjs` | module `dockerUpdatePlan@161-236` | KEEP · 0 | P1 · moyenne | 8 / 2 / 0 | — |
| `Fe820b0e7d5` | `scripts/lib/e2e-seed/accounting.mjs` | module `buildAccountingSeedFragments@4-189` | KEEP · 0 | P0 · moyenne | 3 / 1 / 0 | — |
| `F9f23cf9690` | `scripts/lib/e2e-seed/agreements.mjs` | module `buildSyntheticAgreementSql@32-65` | KEEP · 0 | P1 · moyenne | 2 / 1 / 0 | — |
| `Ff802880fdb` | `scripts/lib/e2e-seed/plan.mjs` | module `buildE2eSeedSql@4-63` | KEEP · 0 | P1 · moyenne | 2 / 2 / 0 | — |
| `Ffb1e373fba` | `scripts/lib/e2e-seed/sponsorship.mjs` | module `buildSponsorshipSeedFragments@6-175` | KEEP · 0 | P0 · moyenne | 4 / 2 / 0 | — |
| `Fa23e7c8584` | `scripts/lib/e2e-seed/sql.mjs` | module `sha256Hex@5-6` | KEEP · 0 | P1 · moyenne | 3 / 0 / 0 | — |
| `F7aef5f4a20` | `scripts/lib/e2e-seed/stripe-stub.mjs` | module `seedStripeStub@3-127` | KEEP · 0 | P0 · moyenne | 3 / 0 / 0 | — |
| `F9d6346afc2` | `scripts/lib/e2e-selection.mjs` | module `staticCommands@11-124` | KEEP · 0 | P1 · moyenne | 2 / 1 / 0 | — |
| `F187dfecd37` | `scripts/lib/email-dns.mjs` | module `inspectSpf@51-155` | KEEP · 0 | P0 · moyenne | 2 / 0 / 0 | — |
| `F6eed1a4933` | `scripts/lib/image-derivatives.mjs` | module `generateWebpDerivative@11-20` | KEEP · 0 | P1 · moyenne | 3 / 0 / 0 | — |
| `Fd875df9322` | `scripts/lib/keycloak-config.mjs` | module `validateKeycloakConfig@131-196` | KEEP · 0 | P1 · moyenne | 18 / 1 / 0 | — |
| `F18a35cc1e9` | `scripts/lib/keycloak-initial-user.mjs` | module `prepareLocalInitialUser@220-338` | KEEP · 0 | P1 · moyenne | 12 / 4 / 0 | — |
| `Fbff82a31d4` | `scripts/lib/keycloak-local-mfa.mjs` | module `configureLocalKeycloakMfa@229-602` | KEEP · 0 | P1 · moyenne | 6 / 5 / 0 | — |
| `Fc957b914d3` | `scripts/lib/keycloak-password-reset.mjs` | module `executeKeycloakPasswordReset@318-434` | KEEP · 0 | P1 · moyenne | 7 / 2 / 0 | — |
| `F589d10be93` | `scripts/lib/keycloak-provision-user.mjs` | module `provisionKeycloakUser@273-533` | KEEP · 0 | P1 · moyenne | 14 / 3 / 0 | — |
| `Fd16637d122` | `scripts/lib/keycloak-sso.mjs` | module `reconcileKeycloakSso@37-394` | KEEP · 0 | P1 · moyenne | 2 / 1 / 0 | — |
| `Fe88046b202` | `scripts/lib/load-dotenv.mjs` | module `loadDotEnv@5-21` | KEEP · 0 | P1 · moyenne | 5 / 0 / 0 | — |
| `F9b97f4396b` | `scripts/lib/local-identity.mjs` | module `localTraefikConfiguration@77-114` | KEEP · 0 | P0 · moyenne | 25 / 1 / 0 | — |
| `Fb4497d021b` | `scripts/lib/local-password-policy.mjs` | module `validateLocalPasswordOnly@2-34` | KEEP · 0 | P1 · moyenne | 14 / 0 / 0 | — |
| `F4582af2f29` | `scripts/lib/markdown-document.mjs` | module `markdownAnchors@23-43` | KEEP · 0 | P1 · moyenne | 3 / 0 / 0 | — |
| `Fb29890ef0d` | `scripts/lib/menu-catalog.mjs` | module `commandDefinitions@17-288` | KEEP · 0 | P1 · moyenne | 3 / 0 / 0 | — |
| `F0470bd1c1b` | `scripts/lib/menu.mjs` | module `runMenu@276-434` | KEEP · 0 | P1 · moyenne | 2 / 1 / 0 | — |
| `Faedd117dbb` | `scripts/lib/operational-assurance.mjs` | module `observeAssuranceEpisodes@69-124` | KEEP · 0 | P1 · moyenne | 4 / 0 / 0 | — |
| `F42959a599a` | `scripts/lib/preflight-runtime-http.mjs` | module `createRuntimeAgentServer@9-87` | KEEP · 0 | P0 · moyenne | 2 / 0 / 0 | — |
| `F88f757996f` | `scripts/lib/preflight-runtime.mjs` | module `createPreflightRuntime@54-235` | KEEP · 0 | P0 · moyenne | 3 / 0 / 0 | — |
| `Fc6a89bc69c` | `scripts/lib/production-identity.mjs` | module `prepareProductionAcme@66-156` | KEEP · 0 | P0 · moyenne | 9 / 1 / 0 | — |
| `F89f3814007` | `scripts/lib/recovery-audit.mjs` | module `mediaReferences@4-99` | KEEP · 0 | P0 · moyenne | 2 / 1 / 0 | — |
| `F0bd83e1b20` | `scripts/lib/recovery-media-reader.mjs` | module `readLocalMedia@39-66` | KEEP · 0 | P0 · moyenne | 3 / 0 / 0 | — |
| `Fd9138ec4e2` | `scripts/lib/s3-backup.mjs` | module `restoreS3@274-373` | KEEP · 0 | P0 · moyenne | 7 / 1 / 0 | — |
| `Ff1035e0061` | `scripts/lib/sandbox-preflight-runtime.mjs` | module `startSandboxPreflightRuntime@64-226` | KEEP · 0 | P0 · moyenne | 2 / 4 / 0 | — |
| `F9050d24f76` | `scripts/lib/sandbox-recovery.mjs` | module `recoverStoppedSandboxes@176-278` | KEEP · 0 | P1 · moyenne | 2 / 2 / 0 | — |
| `F6365a0f2a2` | `scripts/lib/sandbox-session.mjs` | module `claimSandboxSession@133-325` | KEEP · 0 | P0 · moyenne | 3 / 1 / 0 | — |
| `Fc69aeeae8b` | `scripts/lib/sandbox-workspace.mjs` | module `workspaceSources@117-193` | KEEP · 0 | P1 · moyenne | 2 / 1 / 0 | — |
| `Fcf9ec15a4a` | `scripts/lib/services-check-context.mjs` | module `createServicesCheckContext@2-190` | KEEP · 0 | P1 · moyenne | 7 / 0 / 0 | — |
| `Fa99a5b6795` | `scripts/lib/services-check-identity.mjs` | module `checkAdminIdentity@3-174` | KEEP · 0 | P0 · moyenne | 6 / 1 / 0 | — |
| `F2f7a658b03` | `scripts/lib/services-check-providers.mjs` | module `checkSponsorMediaStorage@140-233` | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F2e64154daf` | `scripts/lib/services-check-report.mjs` | module `formatServicesReadinessReport@18-57` | KEEP · 0 | P1 · moyenne | 2 / 0 / 0 | — |
| `Fb906172fa0` | `scripts/lib/services-readiness.mjs` | module `evaluateServicesReadiness@15-124` | KEEP · 0 | P1 · moyenne | 2 / 3 / 0 | — |
| `Fd0658b8045` | `scripts/lib/stripe-cli.mjs` | module `resendStripeEvents@61-101` | KEEP · 0 | P0 · moyenne | 5 / 0 / 0 | — |
| `Fded323cf75` | `scripts/lib/stripe-listener.mjs` | module `runStripeListener@81-217` | KEEP · 0 | P0 · moyenne | 3 / 1 / 0 | — |
| `F691b2a276c` | `scripts/lib/structure/hooks.mjs` | module `configure@37-81` | KEEP · 0 | P1 · moyenne | 3 / 1 / 0 | — |
| `F8127e2e666` | `scripts/lib/structure/metrics.mjs` | module `measure@95-147` | KEEP · 0 | P1 · moyenne | 2 / 0 / 0 | — |
| `Fa19260adca` | `scripts/lib/structure/proposal.mjs` | module `codex@50-126` | KEEP · 0 | P1 · moyenne | 2 / 3 / 0 | — |
| `F1022abb634` | `scripts/lib/structure/repository.mjs` | module `analyze@141-195` | KEEP · 0 | P1 · moyenne | 5 / 1 / 0 | — |
| `F81dd7095cf` | `scripts/lib/structure/validation.mjs` | module `validate@34-67` | KEEP · 0 | P1 · moyenne | 2 / 1 / 0 | — |
| `Fd4230fb87d` | `scripts/lib/tar-stream.mjs` | module `withTarStream@6-60` | KEEP · 0 | P1 · moyenne | 2 / 0 / 0 | — |
| `F1e177e2b7b` | `scripts/load-env.sh` | ressource | KEEP · 0 | P1 · moyenne | 2 / 0 / 0 | — |
| `Ff5a698959e` | `scripts/menu.mjs` | module `ask@34-58` | KEEP · 0 | P1 · moyenne | 1 / 2 / 0 | — |
| `Ff14df61beb` | `scripts/operational-assurance.mjs` | module `root@13` | KEEP · 0 | P1 · moyenne | 1 / 2 / 0 | — |
| `F6d21b3beb6` | `scripts/operations-health.mjs` | module `startHeartbeat@6-20` | KEEP · 0 | P1 · moyenne | 5 / 0 / 0 | — |
| `F06e39b846e` | `scripts/operations-watch.mjs` | module `pool@18-22` | KEEP · 0 | P1 · moyenne | 2 / 2 / 0 | — |
| `F0832a4258f` | `scripts/optimize-funding-home-images.mjs` | module `images@24-36` | KEEP · 0 | P1 · moyenne | 0 / 1 / 0 | — |
| `F50c21d8692` | `scripts/optimize-sponsors-images.mjs` | module `stem@4` | KEEP · 0 | P0 · moyenne | 0 / 1 / 0 | — |
| `F476b06e5e1` | `scripts/optimize-support-images.mjs` | module `name@4` | KEEP · 0 | P1 · moyenne | 0 / 1 / 0 | — |
| `Fc4ab53d96d` | `scripts/playwright-docker-up.mjs` | module `localOnlyEnv@34-67` | KEEP · 0 | P1 · moyenne | 1 / 2 / 0 | — |
| `F228bac21fd` | `scripts/preflight-runtime-agent.mjs` | module `config@36-49` | KEEP · 0 | P0 · moyenne | 1 / 2 / 0 | — |
| `F381c9ca5a7` | `scripts/prepare-local-identity.mjs` | module | KEEP · 0 | P0 · moyenne | 1 / 3 / 0 | — |
| `F1bb2d96458` | `scripts/prepare-preflight-repair.mjs` | module `preparePreflightRepair@19-136` | KEEP · 0 | P0 · moyenne | 3 / 0 / 0 | — |
| `Ffbabdf951a` | `scripts/prepare-ubuntu-apt.mjs` | module `rewriteAptSource@25-105` | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F9b6f7ad80d` | `scripts/providers-verify.mjs` | module `verifyProviders@45-80` | KEEP · 0 | P1 · moyenne | 1 / 1 / 0 | — |
| `F47bd4d0759` | `scripts/qualify-destination-connections.mjs` | module `qualifyDestinationConnections@38-139` | KEEP · 0 | P1 · moyenne | 1 / 3 / 0 | — |
| `Fac57d7582a` | `scripts/recovery-audit.mjs` | module `cleanEnv@27-44` | KEEP · 0 | P0 · moyenne | 1 / 3 / 0 | — |
| `F3a8390daff` | `scripts/recovery-state.mjs` | module `keys@8-17` | KEEP · 0 | P1 · moyenne | 1 / 2 / 0 | — |
| `Ff55f31a2ab` | `scripts/renew-certs.sh` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Fb807a5200b` | `scripts/restore-from-backup.sh` | ressource | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `F082e80cefb` | `scripts/rollback.sh` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Fa720a213fc` | `scripts/security-check.sh` | ressource | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `F0ad3cc21e8` | `scripts/services-check.mjs` | module `parseArgs@46-84` | KEEP · 0 | P1 · moyenne | 1 / 2 / 0 | — |
| `F80b400bf7d` | `scripts/setup-local-tls.mjs` | module `getWinGetPackageCandidates@88-109` | KEEP · 0 | P1 · moyenne | 4 / 4 / 0 | — |
| `Ff5bb01a2cd` | `scripts/setup-vps.sh` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Fdbcd8d961c` | `scripts/smoke-public.mjs` | module `runSmokeChecks@197-430` | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F6cd1861598` | `scripts/sql/001_migration_registry.sql` | SQL | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `F5212bb469f` | `scripts/sql/recovery-audit.sql` | SQL | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `Fc7d2c07d1a` | `scripts/start-app.sh` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F25b457fc2e` | `scripts/storage-backup.mjs` | module `config@18` | KEEP · 0 | P0 · moyenne | 3 / 2 / 0 | — |
| `F6664cb72e5` | `scripts/storage/check-ovh-storage.sh` | ressource | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F244567fc2e` | `scripts/storage/lib/ovh-s3-common.sh` | ressource | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `F8d40412c6a` | `scripts/storage/provision-ovh-storage.sh` | ressource | KEEP · 0 | P1 · moyenne | 2 / 0 / 0 | — |
| `F59a4d61a37` | `scripts/storage/publish-sponsor-media.sh` | ressource | KEEP · 0 | P0 · moyenne | 2 / 0 / 0 | — |
| `F42756e2eab` | `scripts/storage/test-ovh-storage.sh` | ressource | KEEP · 0 | P1 · moyenne | 2 / 0 / 0 | — |
| `F78a4a1df65` | `scripts/storage/unpublish-sponsor-media.sh` | ressource | KEEP · 0 | P0 · moyenne | 1 / 0 / 0 | — |
| `Fc65e9fe0cb` | `scripts/stripe-backfill-docker.mjs` | module `run@9-24` | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `F78dfa24bf6` | `scripts/stripe-backfill.mjs` | module `readEnvFileValue@40-67` | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `Ff66be98ed7` | `scripts/stripe-resend-events.mjs` | module `usage@7-18` | KEEP · 0 | P0 · moyenne | 1 / 1 / 0 | — |
| `F1808571da5` | `scripts/stripe-webhook-listen.mjs` | module `parentDisconnected@16-21` | KEEP · 0 | P0 · moyenne | 2 / 2 / 0 | — |
| `F5f642fc9c4` | `scripts/structure.mjs` | module `run@30-66` | KEEP · 0 | P1 · moyenne | 1 / 3 / 0 | — |
| `F14b5537a6a` | `scripts/vps.mjs` | module `parseDotEnv@14-41` | KEEP · 0 | P1 · moyenne | 1 / 0 / 0 | — |
| `Fd765daef40` | `T/admin-acceptance-runner.test.mjs` | test Node `test@149-220` | KEEP · 0 | P1 · faible | 0 / 4 / 0 | — |
| `F55c16550f6` | `T/admin-controlled-load.test.mjs` | test Node `test@42-71` | KEEP · 0 | P1 · faible | 0 / 4 / 0 | — |
| `Fec9eb2aebf` | `T/admin-e2e-coverage.json` | support test | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F3623e50829` | `T/backup-artifacts.test.mjs` | test Node `test@183-263` | KEEP · 0 | P0 · faible | 0 / 2 / 0 | — |
| `F829fac8519` | `T/ci-ubuntu-apt.test.mjs` | test Node `test@51-93` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `Fbb371f4933` | `T/deployment-image-revision.test.mjs` | test Node `fixture@21-121` | KEEP · 0 | P1 · faible | 0 / 2 / 0 | — |
| `Fd016beace0` | `T/deployment-revision.test.mjs` | test Node `test@212-297` | KEEP · 0 | P1 · faible | 0 / 6 / 0 | — |
| `Fe52f009955` | `T/docker-authentication.test.mjs` | test Node `test@455-529` | KEEP · 0 | P1 · faible | 0 / 3 / 0 | — |
| `Fa7d003b9ed` | `T/docker-compose-selection.test.mjs` | test Node `test@61-112` | KEEP · 0 | P1 · faible | 0 / 3 / 0 | — |
| `F0b33912444` | `T/docker-environment.test.mjs` | test Node `test@431-548` | KEEP · 0 | P1 · faible | 0 / 2 / 0 | — |
| `F39f173c6ea` | `T/docker-local-tls.test.mjs` | test Node `cliFixture@320-410` | KEEP · 0 | P1 · faible | 0 / 20 / 0 | — |
| `F59e4f7389d` | `T/docker-production-authentication.test.mjs` | test Node `test@531-669` | KEEP · 0 | P1 · faible | 0 / 5 / 0 | — |
| `Fde343e9fe9` | `T/docker-production-tls.test.mjs` | test Node `execution@54-96` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `F51a8cbceb8` | `T/docker-recreate.test.mjs` | test Node `test@243-317` | KEEP · 0 | P1 · faible | 0 / 13 / 0 | — |
| `Fda8be0895d` | `T/docker-up.test.mjs` | test Node `test@38-96` | KEEP · 0 | P1 · faible | 0 / 5 / 0 | — |
| `F18fb4c159d` | `T/docker-update.test.mjs` | test Node `localIdentityCli@579-704` | KEEP · 0 | P1 · faible | 0 / 11 / 0 | — |
| `F681465f8d4` | `T/e2e-selection.test.mjs` | test Node `test@407-480` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `F70b788bb65` | `T/identity/assets/admin.webp` | support test | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `F179018e97a` | `T/identity/assets/generic.svg` | support test | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `F37ac741268` | `T/identity/assets/operator.webp` | support test | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `F39bfe200a5` | `T/identity/assets/owner.webp` | support test | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `Fe100b003d8` | `T/identity/assets/viewer.webp` | support test | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `F5d560d3dfa` | `T/integration/admin-controlled-load.integration.mjs` | intégration `test@18-52` | KEEP · 0 | P1 · faible | 0 / 2 / 0 | — |
| `F1b1f954485` | `T/integration/encrypted-full-backup.integration.mjs` | intégration `test@21-455` | KEEP · 0 | P0 · faible | 0 / 5 / 0 | — |
| `F2fd5667336` | `T/integration/operational-assurance.integration.mjs` | intégration `test@40-79` | KEEP · 0 | P1 · faible | 0 / 2 / 0 | — |
| `F1eb549872a` | `T/integration/playwright-fixture-cleanup.integration.mjs` | intégration `test@201-907` | KEEP · 0 | P1 · faible | 0 / 4 / 0 | — |
| `Fcf63cb65ff` | `T/integration/provider-rehearsal.integration.mjs` | intégration `test@25-190` | KEEP · 0 | P1 · faible | 0 / 4 / 0 | — |
| `F952c5f43ff` | `T/integration/s3-backup.integration.mjs` | intégration `test@31-414` | KEEP · 0 | P0 · faible | 0 / 16 / 0 | — |
| `Fac643b5840` | `T/integration/support/admin-controlled-load.mjs` | support test `runAdminLoadProfile@80-286` | KEEP · 0 | P1 · faible | 2 / 8 / 0 | — |
| `F158f2f2da1` | `T/integration/support/age-fixture.d.mts` | support test `createAgeFixture@3-9` | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F108be0da7c` | `T/integration/support/age-fixture.mjs` | support test `createAgeFixture@30-54` | KEEP · 0 | P1 · faible | 5 / 0 / 0 | — |
| `F6e126eb9a9` | `T/integration/support/disposable-provider.d.mts` | support test `startDisposableProvider@1-4` | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F7466aac144` | `T/integration/support/disposable-provider.mjs` | support test `startDisposableProvider@7-73` | KEEP · 0 | P1 · faible | 8 / 0 / 0 | — |
| `F7222a8109c` | `T/integration/support/operational-assurance.mjs` | support test `runOperationalAssuranceCycle@24-251` | KEEP · 0 | P1 · faible | 2 / 11 / 0 | — |
| `Ffac60a612e` | `T/integration/support/s3-recovery-proxy.mjs` | support test `createS3RecoveryProxy@6-45` | KEEP · 0 | P1 · faible | 2 / 0 / 0 | — |
| `F67b9883a31` | `T/local-tls-setup.test.mjs` | test Node `tlsCli@123-186` | KEEP · 0 | P1 · faible | 0 / 9 / 0 | — |
| `Fbc93af204e` | `T/markdown-document.test.mjs` | test Node `test@8-37` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `Fc2d3ad6ecf` | `T/operational-assurance.test.mjs` | test Node `test@82-118` | KEEP · 0 | P1 · faible | 0 / 2 / 0 | — |
| `F0df09b04c4` | `T/ovh-storage-scripts.test.mjs` | test Node `test@28-63` | KEEP · 0 | P1 · faible | 0 / 9 / 0 | — |
| `F39a7e26dc5` | `T/playwright-followup-selection.test.mjs` | test Node `test@7-58` | KEEP · 0 | P0 · faible | 0 / 1 / 0 | — |
| `Fe2ae70b67d` | `T/playwright-ui-selection.test.mjs` | test Node `test@60-102` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `F020178fe29` | `T/playwright/admin-acceptance.spec.ts` | Playwright `test@14-93` | KEEP · 0 | P1 · faible | 0 / 6 / 0 | — |
| `F1b59575634` | `T/playwright/fixtures/e2e-fixtures.d.mts` | support test `SPONSORSHIP_FIXTURES@4-269` | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F0bf9ef7dc5` | `T/playwright/fixtures/e2e-fixtures.mjs` | support test `SPONSORSHIP_FIXTURES@7-314` | KEEP · 0 | P1 · faible | 27 / 0 / 0 | — |
| `Fc382c0d328` | `T/playwright/fixtures/operations-watch-rehearsal.mjs` | support test `receiver@22-79` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `F6a8e9667c8` | `T/playwright/global-teardown.mjs` | support test `globalTeardown@3-17` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `Fae87f331bc` | `T/playwright/support/acceptance-agreement.ts` | support test `adjustAcceptanceObligationDestination@75-135` | KEEP · 0 | P1 · faible | 3 / 4 / 0 | — |
| `F8744c41b3b` | `T/playwright/support/acceptance-collective-partner.ts` | support test `createAcceptanceCollectivePartner@16-105` | KEEP · 0 | P1 · faible | 2 / 6 / 0 | — |
| `F8fe3df1a3a` | `T/playwright/support/acceptance-followup-presentation.ts` | support test `openFollowupPanel@9-25` | KEEP · 0 | P0 · faible | 24 / 1 / 0 | — |
| `F1dd40e484d` | `T/playwright/support/acceptance-offer.ts` | support test `acceptedSponsorshipOffer@20-33` | KEEP · 0 | P1 · faible | 18 / 2 / 0 | — |
| `F002606b4f5` | `T/playwright/support/acceptance-review-reminder.ts` | support test `runAcceptanceReviewReminder@8-49` | KEEP · 0 | P1 · faible | 1 / 1 / 0 | — |
| `F774f47fa19` | `T/playwright/support/admin-premium-fixtures.ts` | support test `premiumFixtures@10-72` | KEEP · 0 | P1 · faible | 2 / 3 / 0 | — |
| `F5cf28af3eb` | `T/playwright/support/controller-journeys.fixtures.ts` | support test `controllerJourneysFixtures@233-559` | KEEP · 0 | P1 · faible | 12 / 3 / 0 | — |
| `F52d8e3bbcb` | `T/playwright/support/setup-fixtures.ts` | support test `setupFixture@23-81` | KEEP · 0 | P1 · faible | 6 / 1 / 0 | — |
| `Fab05205ca6` | `T/production-acme-docker.test.mjs` | test Node `probeAsNonroot@331-403` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `F62839b2195` | `T/production-launch-command-registry.test.mjs` | test Node `test@53-94` | KEEP · 0 | P0 · faible | 0 / 1 / 0 | — |
| `Fc47e0a17e7` | `T/production-launch-memory.test.mjs` | test Node `test@10-58` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `F40b6ad77a7` | `T/production-launch-ssh-service.test.mjs` | test Node `test@297-337` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `F4f5c09ab05` | `T/production-launch-tool-registry.test.mjs` | test Node `test@36-60` | KEEP · 0 | P1 · faible | 0 / 2 / 0 | — |
| `F2e55f70390` | `T/production-launch-workflow-engine.test.mjs` | test Node `test@21-50` | KEEP · 0 | P1 · faible | 0 / 3 / 0 | — |
| `Ff91bfd85c1` | `T/providers-verify.test.mjs` | test Node `test@16-39` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `F0d98be920c` | `T/recovery-audit.test.mjs` | test Node `test@60-151` | KEEP · 0 | P0 · faible | 0 / 2 / 0 | — |
| `F3b885a5907` | `T/recovery-login-completion.test.mjs` | test Node `fixture@48-100` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `Fbbe3c9ab65` | `T/recovery-login-navigation.test.mjs` | test Node `fixture@25-51` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `Fa44592bd56` | `T/recovery-state.test.mjs` | test Node `test@8-51` | KEEP · 0 | P1 · faible | 0 / 1 / 0 | — |
| `F5634c04885` | `T/recovery/backup-restore.spec.mjs` | Playwright `recoveryScenario@50-1026` | KEEP · 0 | P0 · faible | 0 / 5 / 0 | — |
| `Ff956a6fc12` | `T/recovery/fixture.mjs` | support test `createRecoveryFixture@48-626` | KEEP · 0 | P1 · faible | 2 / 9 / 0 | — |
| `F7af1bb228a` | `T/recovery/operations-container.spec.mjs` | Playwright `test@6-192` | KEEP · 0 | P1 · faible | 0 / 5 / 0 | — |
| `F5a653b6767` | `T/s3-backup.test.mjs` | test Node `test@41-65` | KEEP · 0 | P0 · faible | 0 / 1 / 0 | — |
| `Fe92e74a58e` | `T/sandbox/001_stream.sql` | SQL | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F66a4df2d61` | `T/sandbox/003_worker_stream.sql` | SQL | KEEP · 0 | P0 · moyenne | 0 / 0 / 0 | — |
| `Fcf76ba2a2a` | `T/sandbox/004_topics.sql` | SQL | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Faa7803a6e9` | `T/sandbox/005_supervision.sql` | SQL | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F8dd2fddf14` | `T/sandbox/Dockerfile` | support test | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Ff07a1afeb6` | `T/sandbox/Dockerfile.dockerignore` | support test | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F0c6ee75e49` | `T/sandbox/stream.yml` | support test | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `F7185b11ebf` | `T/services-check.test.mjs` | test Node `test@202-261` | KEEP · 0 | P1 · faible | 0 / 2 / 0 | — |
| `Fead4fa2f2a` | `T/stripe-stub/Dockerfile` | support test | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `Fc656ffb4fa` | `T/structure.test.mjs` | test Node `test@327-405` | KEEP · 0 | P1 · faible | 0 / 6 / 0 | — |
| `Fd54d43fb10` | `T/support/local-tls-fixture.mjs` | support test `createLocalTlsFixture@6-99` | KEEP · 0 | P1 · faible | 13 / 0 / 0 | — |
| `F0164d235af` | `T/support/production-launch-fixture.mjs` | support test `productionLaunchFixture@8-85` | KEEP · 0 | P1 · faible | 2 / 0 / 0 | — |
| `F3d06377059` | `T/support/recovery-login-navigation.mjs` | support test `completeRecoveryLoginAfterNetworkChange@62-128` | KEEP · 0 | P1 · faible | 3 / 0 / 0 | — |
| `Fa552174a2f` | `T/support/services-check-fixtures.mjs` | support test `completeConfig@2-48` | KEEP · 0 | P1 · faible | 2 / 0 / 0 | — |
| `Fbd17f60eb1` | `T/tsconfig.acceptance-preflight.json` | support test | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `F80d9b14a11` | `T/tsconfig.accounting-ui.json` | support test | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `F779a6a64f5` | `T/tsconfig.admin-ui.json` | support test | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fbfcd1054ff` | `T/tsconfig.followup-ui.json` | support test | KEEP · 0 | P0 · faible | 0 / 0 / 0 | — |
| `F4e76432678` | `T/ui/discover-playwright.mjs` | support test `discoverPlaywright@8-35` | KEEP · 0 | P1 · faible | 3 / 0 / 0 | — |
| `Ff0cc4a1042` | `T/ui/serve-built-web.mjs` | support test `createBuiltWebServer@74-123` | KEEP · 0 | P1 · faible | 2 / 0 / 0 | — |
| `F9cc0ae4a9e` | `traefik/acme/.gitkeep` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Fe05343c679` | `traefik/certs/.gitkeep` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Fdd6dc8cf01` | `traefik/dynamic.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F83df2368c3` | `traefik/keycloak.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `Fd50778e1f8` | `traefik/local-tls.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F47c3bb38ca` | `traefik/traefik.yml` | ressource | KEEP · 0 | P1 · moyenne | 0 / 0 / 0 | — |
| `F3ae20d611c` | `tsconfig.build.json` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |
| `Fb55cdbef49` | `tsconfig.json` | ressource | KEEP · 0 | P1 · faible | 0 / 0 / 0 | — |

### review · Affectation non établie (268)

Identifier les consommateurs avant affectation. Non déterminé.

<!-- prettier-ignore -->
| ID | Source | Nature et repère | Action · lot | Risque · confiance | Entrées / sorties / tests | Parcours |
| --- | --- | --- | --- | --- | --- | --- |
| `F82c735c2c8` | `.codex/hooks.json` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F2f754321d6` | `.dockerignore` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fa3046da0d1` | `.env.example` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F618cd5b83d` | `.gitattributes` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fbc37d034ba` | `.gitignore` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F979a4a52db` | `.prettierrc.json` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fa54ff182c7` | `AGENTS.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fc0e181e896` | `ANSWER.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Feca12c0a30` | `CONTRIBUTING.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fdd2c0eb6ea` | `Dockerfile` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fc693279643` | `LICENSE` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fb335630551` | `README.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F4f74b24c8c` | `SUMMARY.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F2d2675bb46` | `angular.json` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F9fe25a3a09` | `database-backup.env.example` | ressource | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fc400cef820` | `docs/ARCHITECTURE.en.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fff21b6b9a3` | `docs/ARCHITECTURE.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F5b097d7e23` | `docs/Centre de Commandement OpenG7 _ Opérations de Financement.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F20927c45bc` | `docs/OpenG7_Politique_Moderation_Commandites_V1.docx` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F0b5ca119d2` | `docs/README.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fcfeda04406` | `docs/admin-assistant-overview.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fd2f0a2e743` | `docs/admin-controller-plan-de-travail.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fb6f3290382` | `docs/admin-publication-queue.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fbbb81f570b` | `docs/admin-sponsorship-editing.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fb7e40526af` | `docs/admin-ux-direction.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F490e60b479` | `docs/admin-ux-lot-1.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F95501e4133` | `docs/admin-ux-lot-2.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F42baebe07f` | `docs/admin-ux-lot-3.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F5afe3d39cb` | `docs/admin-ux-lot-4.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F0b6dcd3be6` | `docs/admin-ux-lot-5.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F68e22e13e9` | `docs/admin-ux-lot-6.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F91353876c1` | `docs/admin-ux-lot-7.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Ffd1e564447` | `docs/admin-ux-lot-8.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F8894c14eac` | `docs/admin-ux-plan-de-travail.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fa481c5c489` | `docs/boutique-products.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F48f35bd7a0` | `docs/command-cheatsheet.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F1f0003b3e0` | `docs/decisions/2026-09-19-admin-identity-and-operations.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F97bea19ab7` | `docs/decisions/2026-09-21-admin-controller.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Ff806cf63a1` | `docs/decisions/2026-10-11-sponsorship-moderation.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F04fd550320` | `docs/decisions/2026-10-11-sponsorship-recognition-blocks.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fc3d988ea0d` | `docs/decisions/2026-10-18-media-review-workspace.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F2f25eb62a2` | `docs/decisions/2026-11-02-preflight-connector.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fc7b896552e` | `docs/decisions/2026-11-25-operational-supervision.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F2328c3dcb8` | `docs/decisions/2026-12-18-structural-review.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F8c67618598` | `docs/decisions/2026-12-27-admin-pilotage.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F5fd18a6aae` | `docs/development/admin-campaigns-blueprint.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F22a9322c5e` | `docs/development/admin-e2e-correction-plan.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F30a38d902b` | `docs/development/admin-guide-artwork.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F0111fe88d5` | `docs/development/admin-guide-blueprint.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fb8e6933652` | `docs/development/admin-guide-ui-ux-review.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fd93d494dbf` | `docs/development/admin-operations-blueprint.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F9585c852ed` | `docs/development/admin-sponsorship-dossier-blueprint.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F307ea0f508` | `docs/development/application-consolidation.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fef19bf05ca` | `docs/development/css-frameworks.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fec6009a2db` | `docs/development/development-loading-recovery.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Feb7a524cb4` | `docs/development/documentation.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fafd07ca8fb` | `docs/development/end-to-end-scenarios-inventory.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F2e3e8bbffa` | `docs/development/engine-room-blueprint/README.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fbcfb65429d` | `docs/development/engine-room-blueprint/captures/01-salle-ordinateur.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F2233e52c59` | `docs/development/engine-room-blueprint/captures/02-salle-mobile.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F9fc402ff21` | `docs/development/financial-rules.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fafed74175f` | `docs/development/happy-path-navigation.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F7dfa9e27b1` | `docs/development/openg7-guide-blueprint-etat-actuel/README.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F932face54c` | `docs/development/openg7-guide-blueprint-etat-actuel/captures/01-decouverte-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fd7d0e75f13` | `docs/development/openg7-guide-blueprint-etat-actuel/captures/02-decouverte-mobile.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F7193b9c07d` | `docs/development/openg7-guide-blueprint-etat-actuel/captures/03-preparation-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F9d41b4a1a8` | `docs/development/openg7-guide-blueprint-etat-actuel/captures/04-preparation-mobile.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F83c470d334` | `docs/development/openg7-guide-blueprint-etat-actuel/captures/05-paiement-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F379c52fb93` | `docs/development/openg7-guide-blueprint-etat-actuel/captures/06-paiement-mobile.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Ff99c35015e` | `docs/development/openg7-guide-blueprint-etat-actuel/captures/07-parcours-accord-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F7e4707b167` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/BLUEPRINT-UX-V3.1-RESPONSABILITES.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Faa136e2643` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/CHANGELOG-V3.1.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fc40faf09b7` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/INSTRUCTIONS-CODEX.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F9ced8b93b9` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/LISEZMOI.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F241609083a` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/PROMPT-CODEX-A-COLLER.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F1c8f78b3cd` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/RECETTE-V3.1.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F06dbed8866` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/captures/01-decouverte-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fa793de7953` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/captures/02-decouverte-mobile.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F2c87192a35` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/captures/03-preparation-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fbee488f85f` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/captures/04-preparation-mobile.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F9f644f7d98` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/captures/05-paiement-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F6419e2dc49` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/captures/06-paiement-mobile.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fa0e32470a4` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/captures/07-parcours-accord-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F3be8b7545e` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/prompt-codex-openg7-guide-v3-1.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fec7ee28d65` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/reference/extrait-avant-a-simplifier.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F0c2c2784f3` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/source/README-blueprint-actuel.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F68b6ab8e72` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/source/blueprint-proposition-v3.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fdfd49578bf` | `docs/development/openg7-guide-codex-instructions-v3-1/openg7-guide-codex-v3-1/source/prompt-codex-v3-original.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F378bf24a4f` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/CHANGELOG-V3.2.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fc093c33527` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/INSTRUCTIONS-CODEX.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F6072b79306` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/LISEZMOI.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F026d270f5c` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/PROMPT-CODEX-A-COLLER.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fe0e3d5dfbe` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/RECETTE-V3.2.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fd2e5e3a765` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/REPONSE-A-CODEX.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fabf857cbab` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/SPECIFICATION-UX-V3.2.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fe385bc0912` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/VERIFICATION-LIENS.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F678a35a1aa` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/captures/01-decouverte-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fb1026311b7` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/captures/02-decouverte-mobile.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fb4dc02106b` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/captures/03-preparation-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F0f60fcdebe` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/captures/04-preparation-mobile.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F10345efe0a` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/captures/05-paiement-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F18b33c804d` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/captures/06-paiement-mobile.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F342eed984c` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/captures/07-parcours-accord-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F5b963ec164` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/reference/extrait-avant-a-simplifier.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F9f99e896ad` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/source/README-blueprint-actuel.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F439c5bfcd6` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/source/archives/BLUEPRINT-UX-V3.1-RESPONSABILITES.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Ff89ab45733` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/source/archives/INSTRUCTIONS-CODEX-V3.1.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fd643d7b1b9` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/source/archives/PROMPT-CODEX-V3.1.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F8f957318b1` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/source/archives/README-original-liens-relatifs.txt` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fbddae1c760` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/source/archives/RECETTE-V3.1.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F35731acc3e` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/source/archives/blueprint-proposition-v3-original.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F259cb6b346` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/source/blueprint-proposition-v3-corrige.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fadf85b0bab` | `docs/development/openg7-guide-codex-instructions-v3-2/openg7-guide-codex-v3-2/verification/verifier_dossier.py` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F3064902344` | `docs/development/openg7-guide-codex-v3-3/OpenG7_Dossier_Codex_Illustre.html` | HTML | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F39e4f8b0dc` | `docs/development/openg7-guide-codex-v3-3/OpenG7_Message_Pour_Codex.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F1c4e991fc5` | `docs/development/openg7-guide-reponse-blueprint-pack-final/Guide administratif OpenG7 en paysage fantastique.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fb083a77a12` | `docs/development/openg7-guide-reponse-blueprint-pack-final/prompt-codex-guide-openg7-reference-finale.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F175d6d81ce` | `docs/development/openg7-guide-reponse-blueprint-pack-final/reference-visuelle-guide-openg7.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F8d127168bc` | `docs/development/openg7-guide-reponse-blueprint-pack-final/reponse-blueprint-guide-openg7-reference-finale.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fe44450eb58` | `docs/development/openg7-guide-v3-2-pr1/README.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F6d86c9c721` | `docs/development/openg7-guide-v3-2-pr1/captures/after-desktop-actions.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F6d99e1c9fd` | `docs/development/openg7-guide-v3-2-pr1/captures/after-desktop-diagnostic.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Ff40d92b565` | `docs/development/openg7-guide-v3-2-pr1/captures/after-mobile-actions.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F2e3d98f42c` | `docs/development/openg7-guide-v3-2-pr1/captures/after-mobile-diagnostic.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F9f1f94905b` | `docs/development/openg7-guide-v3-2-pr1/captures/before-desktop-actions.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Ff9aafe9ffa` | `docs/development/openg7-guide-v3-2-pr1/captures/before-desktop-diagnostic.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Feb5ac8c39d` | `docs/development/openg7-guide-v3-2-pr1/captures/before-mobile-actions.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Ff1f0b068cb` | `docs/development/openg7-guide-v3-2-pr1/captures/before-mobile-diagnostic.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fa6b2755727` | `docs/development/openg7-guide-v3-3-analysis.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fdb7fa99169` | `docs/development/openg7-guide-v3-3-visual-acceptance.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F363339e6b0` | `docs/development/openg7-ux-unification-pack-v1/LISEZMOI.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F8c2005f51d` | `docs/development/openg7-ux-unification-pack-v1/admin-sponsorship-dossier-blueprint-v2.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fcb1e9d1fe8` | `docs/development/openg7-ux-unification-pack-v1/openg7-platform-unification-ux-blueprint-v1.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fc80f2979d9` | `docs/development/openg7-ux-unification-pack-v1/openg7-ux-backlog-priorise-v1.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F252694a37d` | `docs/development/openg7-ux-unification-pack-v1/prompt-codex-openg7-unification-ux-v1.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F1b778f1569` | `docs/development/operational-scalability-analysis.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Faadf643670` | `docs/development/platform-functional-visual-blueprint.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Ff2dd3b7827` | `docs/development/publication-performance.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fa718568535` | `docs/development/salle-des-moteurs-intelligents.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fcfc10e1770` | `docs/development/service-demo-blueprint/README.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fb742a7431b` | `docs/development/service-demo-blueprint/blueprint-demo-prestations.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fc3487a2fac` | `docs/development/service-demo-blueprint/captures/01-liste-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F955e6f3d44` | `docs/development/service-demo-blueprint/captures/02-dossier-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F39133b9c67` | `docs/development/service-demo-blueprint/captures/03-contenu-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F9a35604c63` | `docs/development/service-demo-blueprint/captures/04-editeur-texte-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F7614042763` | `docs/development/service-demo-blueprint/captures/05-editeur-image-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fcfa4832967` | `docs/development/service-demo-blueprint/captures/06-historique-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F4f0747e9ce` | `docs/development/service-demo-blueprint/captures/07-consentement-desktop.png` | ressource | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fc5a547c8b0` | `docs/development/service-demo-blueprint/captures/08-consentement-recu-desktop.png` | ressource | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F3b7c7fdb63` | `docs/development/service-demo-blueprint/captures/09-publication-desktop.png` | ressource | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fc642f5989d` | `docs/development/service-demo-blueprint/captures/10-planification-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F2a9f00f07f` | `docs/development/service-demo-blueprint/captures/11-confirmation-envoi-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F0afcdf29e3` | `docs/development/service-demo-blueprint/captures/12-fiche-web-desktop.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F28f4ee550b` | `docs/development/service-demo-blueprint/captures/13-liste-mobile.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F465eba67f4` | `docs/development/service-demo-blueprint/captures/14-dossier-mobile.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F85b165847b` | `docs/development/service-demo-blueprint/captures/15-editeur-texte-mobile.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F0805c343ab` | `docs/development/service-demo-blueprint/captures/16-consentement-mobile.png` | ressource | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fb046b3f77d` | `docs/development/service-demo-blueprint/captures/17-publication-mobile.png` | ressource | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fc41c891f6e` | `docs/development/service-demo-blueprint/captures/18-planification-mobile.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F44210b6a76` | `docs/development/service-demo-blueprint/captures/19-confirmation-envoi-mobile.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fa8489cbf87` | `docs/development/service-demo-blueprint/captures/20-fiche-web-mobile.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fbdeb6f5822` | `docs/development/service-demo-blueprint/captures/manifest.json` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fa14954e459` | `docs/development/service-demo-blueprint/inventaire-ecrans.csv` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F7a2aa19940` | `docs/development/service-demo-blueprint/prompt-reprise-chatgpt.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fedc39220f7` | `docs/development/service-demo-blueprint/schema-parcours.svg` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fe6c4e9a447` | `docs/development/sponsorship-moderation-implementation-analysis.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fadde7b03f5` | `docs/development/sponsorship-publication-guarantees.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F7b33f7f23c` | `docs/development/sponsorship-publication-tasks.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fe77817c777` | `docs/development/sponsorship-rules.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fd810a39a7c` | `docs/development/sponsorship-visibility-analysis.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F08dabb4908` | `docs/development/ux-00-current-platform-audit.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Ff9a58289d7` | `docs/development/ux-01-admin-capabilities-and-uncertainty.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fbfa281e6f1` | `docs/development/ux-bundle-performance.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Ffa7a7d0e85` | `docs/development/ux-unification-acceptance.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fe2d8f6c974` | `docs/development/validation.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fa0137731e5` | `docs/development/virtual-contribution-journey-analysis.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F8c01f0d06b` | `docs/docker-deployment.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F9ad323ed86` | `docs/email-smtp.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F00281e612e` | `docs/external-contributions-laruche-cadrage.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F2e23b1c744` | `docs/funding-about.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F2290f930e8` | `docs/funding-home.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F322dc8cd43` | `docs/funding-transparency.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F53fe119410` | `docs/funding-windows-plan-de-travail.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Faa33785075` | `docs/funding-xbox-plan-de-travail.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fe6e1beb202` | `docs/fundraiser-functional-analysis.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fa23cf97400` | `docs/fundraiser-mvp-scope.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F6577fb4fc2` | `docs/fundraiser-mvp-status.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F6c616aa46f` | `docs/images/admin-ui.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F918c65fa2c` | `docs/images/openg7-fonds-des-batisseurs-banner.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F8160afdb87` | `docs/openg7-fundraiser-functional-analysis-codex-budget.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fd5c7717e60` | `docs/openg7_xbox_pilotage_4k.png` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fe3893ca993` | `docs/operations/admin-database-backups.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fd5ba8a8139` | `docs/operations/admin-identity-and-alerts.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F912c1c9d43` | `docs/operations/admin-pilotage.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F51581452c7` | `docs/operations/admin-sandbox.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F032c91689d` | `docs/operations/admin-setup.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fdee2107ebb` | `docs/operations/admin-stripe-backfill.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F36fecb66bb` | `docs/operations/backup-recovery.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F54d668d8de` | `docs/operations/contribution-activity.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F9a974add37` | `docs/operations/database-migrations.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F7b7c3a574c` | `docs/operations/documented-consent-activation.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fb22f4d8755` | `docs/operations/editorial-programme.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F0f7a3faf32` | `docs/operations/integration-rehearsal.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fb2db021cb9` | `docs/operations/intelligent-media-gallery-activation.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fcf14cb29b8` | `docs/operations/keycloak-local.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F46b79db179` | `docs/operations/keycloak-provisioning.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F91d5e07d90` | `docs/operations/keycloak-vps.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F066bfd02cc` | `docs/operations/ovh-object-storage.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F43a98076c2` | `docs/operations/preflight-runtime.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fe092c29e54` | `docs/operations/private-contributions-export.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fb428c25ee3` | `docs/operations/private-data-protection.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F2f510a36ad` | `docs/operations/production-smoke-tests.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F5b5c042cc4` | `docs/operations/publication-automation.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fb8f8d7f984` | `docs/operations/sponsorship-delivery-adoption.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F1a1467b1e2` | `docs/operations/sponsorship-moderation.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F98f61d347f` | `docs/operations/stripe-refund-integrity.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F833f818026` | `docs/payment-trust-validation.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F631776e6d9` | `docs/platform-status.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fdf6aeffd67` | `docs/production-launch-checklist.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fb47d97a9c7` | `docs/public-builders-and-support.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F9ebc800cf6` | `docs/public-progress.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F922483357c` | `docs/public-sponsors.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fe8836550fb` | `docs/sponsorship-access-and-drafts.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F4e2cb4b044` | `docs/sponsorship-e2e-coverage.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F1da64d55b1` | `docs/sponsorship-followup-improvements.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F17de9f6a7e` | `docs/sponsorship-followup-ux-notes-2026-09-20.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Faa26f74331` | `docs/standards/README.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Ff9a53d27f4` | `docs/standards/agent-common.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F65d786a87e` | `docs/technical/admin-api.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F8fcdee693b` | `docs/technical/admin-automatic-runs.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F5684b8a926` | `docs/technical/admin-campaigns.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F8fc4db6a16` | `docs/technical/assistant-information-receipts.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F5117a2a5a3` | `docs/technical/checkout.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fd46605243f` | `docs/technical/configuration.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Ffadf4f6b3a` | `docs/technical/document-resend-receipts.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fe9eaadbf08` | `docs/technical/engine-room.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F275cf758af` | `docs/technical/expense-creation-receipts.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fd36743cbb0` | `docs/technical/intelligent-media-gallery.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fa4e4fbd249` | `docs/technical/preflight-connector.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F0ddfe0a71b` | `docs/technical/preflight-desk.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F54266b89aa` | `docs/technical/preflight-examination.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fd9499fe6dd` | `docs/technical/preflight-inbox.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fdddacd66c0` | `docs/technical/preflight-rehearsals.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fb5440d8050` | `docs/technical/preflight-work-sessions.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F1d5ff5e2c4` | `docs/technical/preflight-workspace.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Faf595034b2` | `docs/technical/preparation-assistance.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F163ae1f28f` | `docs/technical/public-api.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fb1548cba3a` | `docs/technical/publication-formats.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fbc2324285b` | `docs/technical/publication-reliability.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fd595967014` | `docs/technical/publication-workshop.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fa74861bda6` | `docs/technical/security-barriers.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Feac8a4b6f3` | `docs/technical/sponsor-media-usage.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F55c84f91ee` | `docs/technical/sponsor-organizations.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F593643985b` | `docs/technical/sponsorship-commitments.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F0724e11685` | `docs/technical/sponsorship-fulfilment.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F90dee8ec02` | `docs/technical/sponsorship-historical-audit.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F5bbb25a494` | `docs/technical/sponsorship-obligation-timing.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `Fdde26f66df` | `docs/technical/sponsorship-public-consent.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F385a05e008` | `docs/technical/stripe.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F2642621c22` | `docs/usage-refund-policy.md` | document | REVIEW · 8 | P0 · faible | 0 / 0 / 0 | — |
| `F437e0fc67e` | `docs/vision/economic-refinery.md` | document | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F33b8bb8076` | `opencode.json` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `Fe79b64750f` | `T/playwright/support/test.ts` | support test `windowsTest@12-42` | REVIEW · 8 | P1 · faible | 192 / 0 / 0 | — |
| `F4d16bbfb76` | `T/support/admin-operations-source.mjs` | support test `readAdminOperationsSource@6-13` | REVIEW · 8 | P1 · faible | 2 / 0 / 0 | — |
| `Fb4cdd26097` | `T/support/funding-admin-source.mjs` | support test `readFundingAdminSource@5-20` | REVIEW · 8 | P1 · faible | 3 / 0 / 0 | — |
| `Fe19c7f8a38` | `T/support/funding-persistence-source.mjs` | support test `modules@3-45` | REVIEW · 8 | P1 · faible | 3 / 0 / 0 | — |
| `F6169a21f84` | `typedoc.json` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
| `F51e4f558fa` | `yarn.lock` | ressource | REVIEW · 8 | P1 · faible | 0 / 0 / 0 | — |
