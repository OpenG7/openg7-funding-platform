**# Architecture observée**



Révision \`f18d82c0130b\`. [Préfixes et méthode]\(README.md). Les pages et les gestionnaires sont présents dans les sources. Les données des environnements et l’exécution sont non vérifiées.



**## Démarrage et navigation**



\- \`R/app.config.ts:18–31\` assemble les providers HTTP, hydratation, routeur et traduction. \`R/app.routes.ts\` déclare \`publicRoutes\`, puis \`englishPublicRoutes\` par transformation. Le même slug peut donc servir deux langues. \`R/app.routes.server.ts:3–fin\` liste les pré-rendus et termine en mode Client. Le suivi privé reste client. Le diagnostic OIDC et les deux 404 explicites sont pré-rendus.

\- Le total de 102 représente 26 patrons admin, 28 publics bilingues, deux replis, trois outils locaux, une démo d’activité et 42 patrons de prestations. Les parents sans feuille sont exclus. \`W/service-delivery/service-delivery.routes.ts:43–122\` compose la liste, la fiche, les étapes, détails et redirections avec \`ServiceDemoState\`. \`W/service-delivery/service-demo-pages.ts:1–168\` borne les détails et les onglets. Un paramètre reste un patron quelle que soit sa cardinalité.

\- \`R/admin.routes.ts:17–77\` installe les traductions et restaure la session avant appariement. \`protectWorkspaceNavigation\` filtre le guard publication explicite, puis \`adminWorkspaceNavigationGuard\` vérifie d’abord la sortie du travail éditorial et ensuite le guide si la configuration change (\`W/services/admin-guide-navigation.service.ts:103–127\`). Les contrôles de sortie locaux et les réévaluations au changement de paramètres restent significatifs.

\- \`R/admin.routes.ts:79–302\` contient 21 objets racine, dont le parent publications. Ses trois configurations enfants donnent 23 entrées composant, dont 21 sous session. Le matcher partagé conserve les éditions entre quatre URL. Les trois variantes supplémentaires portent le nombre de patrons protégés à 24. \`W/pages/admin-login-page/admin-login-page.component.ts:143–190\` traite \`returnUrl\`. \`W/pages/admin-campaigns-page/admin-campaigns-page.component.ts:93–104\` traite séparément \`returnTo\`.

\- \`W/components/admin-nav/admin-nav.component.ts:277–380\` définit 14 liens en quatre groupes (4, 4, 3, 3). Les chemins \`attention\` et \`campaigns\` activent pilotage, \`preflight\` active engineRoom. \`W/components/admin-pilotage/admin-decision-console.component.ts:19–81\` porte le sélecteur des trois vues. Le pied de navigation possède aussi un bloc identité, un lien Accès conditionnel, une action de déconnexion et un retour public (lignes 165–196). Il constitue une base pour le profil.



**## État et contrats**



\`W/services/funding-admin.service.ts:165–370\` orchestre 26 constructions de clients nommés FundingAdmin…Client et une session. Les lectures du tableau de bord, des événements Stripe, de recherche et d’audit partagent \`FundingAdminDiagnosticsClient\`. La façade réunit plusieurs domaines. Une extraction doit préserver invalidation, identité et erreurs. \`W/services/funding-api-base-url.ts:2–13\` expose le préfixe par défaut \`/api\`.



Le seul \`provideStore\` Web relevé se trouve sur campaigns (\`R/admin.routes.ts:197–206\`). \`W/services/admin-campaigns.store.ts:98\` définit \`adminCampaignsFeature\`. \`W/services/admin-campaigns-store.service.ts:30–72,137–215\` sélectionne les données, traite le changement de session, annule et vérifie les lectures. L’analyse syntaxique de \`V/\` relève 1 246 appels \`signal\`, 982 \`computed\`, 184 \`effect\`, 12 \`linkedSignal\`, 844 \`inject\` et 11 propriétés \`providers\`. Ce sont des sites source, pas des instances. Les noms et plages figurent dans \`files[].symbols\`.



Les 87 TS des packages comprennent les contrats typés et règles de \`C/\`, \`packages/funding-models/src/index.ts\`, les métadonnées de langue et les tokens. Les types d’offre, d’obligation, de commande, de livraison et de preuve apparaissent dans les [parcours]\(BUSINESS-JOURNEYS.md). Les fichiers \`C/index.ts\` et \`packages/funding-models/src/index.ts\` restent les points d’accès publics. L’existence d’un type ne garantit ni traitement serveur ni disponibilité.



**## Composition API et traitements différés**



\`A/main.ts:526–553\` assemble les handlers. \`A/http-composition/dispatcher.ts:58–169\` traite OPTIONS, limite les requêtes, filtre certains corps, résout l’identité puis parcourt les gestionnaires dans un ordre explicite. \`A/http-composition/admin-handlers.ts\` et \`public-handlers.ts\` injectent les ports. Les [227 couples HTTP]\(SECURITY-MAPPING.md) distinguent les branches d’erreur volontaires. Les 87 fichiers SQL de \`apps/funding-api/migrations/\` font partie des 95 fichiers SQL de l’arbre. L’état appliqué de la base est inconnu.



\| Responsabilité        | Repère source                                                                                            | Limite                                                                                                                                                                         |

\| --------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |

\| Démarrage des tâches  | \`A/api-background-workers.ts:56–290\`, \`createApiBackgroundWorkers\`                                       | Les ports et configurations conditionnent les timers. Courriel, rappels, activité, médias, assistance, atelier, visibilité, diffusion et heartbeat ont des boucles distinctes. |

\| Connecteur            | \`A/preflight-worker.ts:56\`, \`A/preflight/worker.ts:76\`                                                   | \`runPreflightWorker\` et \`createPreflightConnectorWorker\` sont distincts de l’UI de supervision.                                                                                |

\| Préparation et médias | \`A/preparation-assistance/worker.ts:30\`, \`A/sponsor-media-analysis/worker.ts:32,124\`                     | \`tickPreparationAssistance\` et \`tickSponsorMediaAnalysis\`, dont un adaptateur technique local.                                                                                 |

\| Publication           | \`A/publication-automation/delivery-worker.ts:10\`, \`A/publication-automation/delivery-execution.ts:24–87\` | \`PublicationDeliveryWorker\` et \`executeDelivery\` séparent prise en charge et effet fournisseur.                                                                                |

\| Observation Web       | \`A/sponsorship-timing/visibility-worker.ts:31\`, \`A/sponsorship-fulfilment/website-evidence.ts:164–327\`   | \`SponsorshipPublicVisibilityWorker\`, observation et durée avant constat.                                                                                                       |

\| Sauvegarde            | \`A/database-backup/worker.ts:38–143\`                                                                     | Prise, exécution, rapprochement et \`runBackupWorker\` sont des points de traitement privés.                                                                                     |



**## Intelligence et simulations**



**\*\*Implémenté en source.\*\*** \`C/engine-room.ts:11–51\` définit \`EngineRoomSnapshot\` avec portée, date, file commune, mesures, calendrier, limites, flux et état du connecteur. \`A/http-composition/admin-engine-room-composition.ts:33–105\` assemble cette projection. \`W/pages/admin-engine-room-page/admin-engine-room-page.component.ts:117–318\` expose inspection, voies de diffusion, configuration, plans collectifs et laboratoire de simulation. Une synthèse partielle reste partielle.



**\*\*Simulé ou désactivé.\*\*** \`A/admin-assistant/config.ts:12–45\` limite \`AdminAssistantProviderKind\` à \`disabled\` et \`mock\`. \`A/admin-assistant/orchestrator.ts:102–157\` gère fournisseur absent, réponse et erreur. L’aperçu sandbox exige notamment des destinations mock et un atelier actif. \`A/main.ts:526–547\` conditionne les événements sandbox et la projection événementielle publique à une pile isolée hors production.



**\*\*Intégrations conditionnelles.\*\*** \`A/sponsor-media-analysis/cohere.ts:8–33\` contient un adaptateur de description d’image, \`A/main.ts:418\` une file Cohere. Les missions éditoriales et le relais du calendrier passent par d’autres ports (\`A/preflight/config.ts:80–120\`, \`A/preflight/calendar-relay.ts:59\`). La présence de ces adaptateurs ne prouve aucune connexion. La carte immersive globale et un chatbot de production ne sont pas établis au SHA.



**## Indices de test et niveau de preuve**



Le classement par convention donne 454 fichiers \`.test.\`, 154 fichiers \`.integration.\` et 154 \`.spec.\`. À cela s’ajoutent 41 auxiliaires sous \`tests/\` qui déclarent des scénarios. Les tests directs du graphe sont des imports ou références statiques, pas une mesure de couverture d’exécution. 57 des 102 patrons, dont les 26 admin, sont cités littéralement dans au moins un test candidat. Le chemin racine seul est exclu des rapprochements de chaînes. Les URL construites ne sont pas toutes détectées.



\| Famille          | Repères                                                                                                                                       | Limite de la preuve                                                                                                     |

\| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |

\| Unité et contrat | \`T/admin-pilotage-command-policy.test.mjs\` et \`T/admin-audit-http.test.mjs:57–106\`                                                            | Validation ou refus isolés, sans trajet navigateur complet                                                              |

\| État Angular     | \`T/admin-campaigns-store.test.mjs\`                                                                                                            | État et session en environnement de test                                                                                |

\| Intégration      | \`T/integration/checkout-idempotency.integration.mjs\` et \`T/integration/sponsorship-fulfilment.integration.mjs\`                                | Scénarios de persistance, sans qualification d’une cible réelle                                                         |

\| Navigateur       | \`T/playwright/admin-engine-room.spec.ts\`, \`T/identity/admin-campaigns-journey.spec.ts\` et \`T/playwright/admin-engine-room-acceptance.spec.ts\` | Distinguer API interceptée, identité et pile d’acceptation selon la [matrice du dépôt]\(../../development/validation.md) |



Deux opérations n’ont ni référence directe à leur gestionnaire ni rapprochement univoque de chemin par les tests extraits, \`POST /sponsorship-followup/media\` et \`POST /sponsorship-followup/media/organize\`. Chercher notamment les essais indirects par le client avant de conclure à un manque de test.



**## Providers et périmètres locaux**



Déclarations littérales de propriétés providers. Les noms sont les identifiants lus dans les expressions, y compris les fabriques. La liste de leurs dépendances injectées reste dans le JSON.



\<!-- prettier-ignore -->

\| Propriété | Identifiants |

\| --- | --- |

\| \`R/admin.routes.ts:199\` | \`provideStore,AdminCampaignsStore\` |

\| \`R/app.config.server.ts:8\` | \`provideServerRendering\` |

\| \`R/app.config.ts:18\` | \`provideHttpClient,provideClientHydration,provideRouter,provideTranslateService,provideTranslateLoader,FundingTranslateLoader\` |

\| \`W/components/engine-supervision/engine-publication-workspace.component.ts:41\` | \`AdminPreflightWorkSessionCoordinator\` |

\| \`W/components/engine-supervision/engine-sandbox-publications.component.ts:123\` | \`ServicePhotoChecks\` |

\| \`W/components/engine-supervision/engine-service-review\.component.ts:32\` | \`AdminPreflightWorkSessionCoordinator\` |

\| \`W/pages/admin-preflight-page/admin-preflight-page.component.ts:50\` | \`AdminPreflightWorkSessionCoordinator\` |

\| \`W/pages/funding-page/funding-page.component.ts:56\` | \`provideFundingProjectConfig,OPENG7_FUNDING_CONFIG,CheckoutStatusMonitor\` |

\| \`W/pages/sponsorship-followup-page/sponsorship-followup-page.component.ts:46\` | \`SponsorshipDraftService\` |

\| \`W/service-delivery/service-delivery-embedded.component.ts:63\` | \`ServiceDemoState,ServiceDemoNavigation,SERVICE_DEMO_EMBEDDED\` |

\| \`W/service-delivery/service-delivery.routes.ts:54\` | \`ServiceDemoState,ServiceDemoNavigation\` |



**## Patrons Angular par ordre de famille**



Le champ Source pointe vers la déclaration du chemin, ou sa table de données pour les pages de démonstration. Pour les routes anglaises, la ligne est celle de la route publique d’origine. La colonne Cible est une recommandation.



**### Administration (26)**



\<!-- prettier-ignore -->

\| Chemin | Composant ou redirection | Gardes | SSR | Source | Cible | Tests citant le chemin |

\| --- | --- | --- | --- | --- | --- | --- |

\| \`/admin/fundraiser/publications/destinations/:feedId\` | \`AdminDestinationSettingsPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard + canLeave | Client | \`R/admin.routes.ts:81\` | P11 | 1 |

\| \`/admin/fundraiser/engine-room\` | \`AdminEngineRoomPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard + canLeave | Client | \`R/admin.routes.ts:92\` | P03 | 14 |

\| \`/admin/fundraiser/pilotage\` | \`AdminPilotagePageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:104\` | P04 | 16 |

\| \`/admin/fundraiser/access\` | \`AdminAccessPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:112\` | P12 | 12 |

\| \`/admin/login\` | \`AdminLoginPageComponent\` | adminTranslationsReady | Client | \`R/admin.routes.ts:120\` | P12 | 31 |

\| \`/admin/oidc-setup\` | \`AdminIdentitySetupPageComponent\` | adminTranslationsReady | Prerender | \`R/admin.routes.ts:128\` | P12 | 3 |

\| \`/admin/fundraiser\` | \`AdminDashboardPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:136\` | P01 | 33 |

\| \`/admin/fundraiser/attention\` | \`AdminAttentionPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:145\` | P04 | 26 |

\| \`/admin/fundraiser/assistant\` | \`AdminAssistantPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:153\` | P02 | 13 |

\| \`/admin/fundraiser/preflight\` | \`AdminPreflightPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard + adminPreflightNavigationGuard | Client | \`R/admin.routes.ts:161\` | P03 | 14 |

\| \`/admin/fundraiser/contributions\` | \`AdminContributionsPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:171\` | P07 | 22 |

\| \`/admin/fundraiser/sponsors/quality\` | \`AdminSponsorsQualityPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:179\` | P06 | 7 |

\| \`/admin/fundraiser/sponsors\` | \`AdminSponsorsPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:187\` | P06 | 83 |

\| \`/admin/fundraiser/campaigns\` | \`AdminCampaignsPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:197\` | P04 | 13 |

\| \`/admin/fundraiser/invoices\` | \`AdminInvoicesPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:211\` | P07 | 20 |

\| \`/admin/fundraiser/publications/programme\` | \`AdminEditorialProgrammePageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:223\` | P03 | 6 |

\| \`/admin/fundraiser/publications/automation\` | \`AdminPublicationAutomationPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:230\` | P03 | 34 |

\| \`/admin/fundraiser/publications\` | \`AdminPublicationsPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:241\` | P07 | 10 |

\| \`/admin/fundraiser/publications/drafts\` | \`AdminPublicationsPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:241\` | P03 | 9 |

\| \`/admin/fundraiser/publications/batches\` | \`AdminPublicationsPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:241\` | P03 | 4 |

\| \`/admin/fundraiser/publications/calendar\` | \`AdminPublicationsPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:241\` | P03 | 10 |

\| \`/admin/fundraiser/expenses\` | \`AdminExpensesPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:262\` | P07 | 9 |

\| \`/admin/fundraiser/transparency\` | \`AdminTransparencyPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:270\` | P05 | 4 |

\| \`/admin/fundraiser/audit\` | \`AdminAuditPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:278\` | P10 | 6 |

\| \`/admin/fundraiser/email-queue\` | \`AdminEmailQueuePageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:286\` | P08 | 28 |

\| \`/admin/fundraiser/setup\` | \`AdminSetupPageComponent\` | adminSessionRequired + adminWorkspaceNavigationGuard | Client | \`R/admin.routes.ts:294\` | P13 | 11 |



**### Public, outils et replis (33)**



\<!-- prettier-ignore -->

\| Chemin | Composant ou redirection | Gardes | SSR | Source | Cible | Tests citant le chemin |

\| --- | --- | --- | --- | --- | --- | --- |

\| \`/404\` | \`NotFoundPageComponent\` | — | Prerender | \`R/app.routes.ts:14\` | public | 2 |

\| \`/en/404\` | \`NotFoundPageComponent\` | — | Prerender | \`R/app.routes.ts:14\` | public | 1 |

\| \`/\` | \`FundingPageComponent\` | — | Prerender | \`R/app.routes.ts:22\` | public | 0 |

\| \`/en\` | \`FundingPageComponent\` | — | Prerender | \`R/app.routes.ts:22\` | public | 26 |

\| \`/fonds-des-batisseurs\` | \`FundingPageComponent\` | — | Prerender | \`R/app.routes.ts:27\` | public | 38 |

\| \`/en/fonds-des-batisseurs\` | \`FundingPageComponent\` | — | Prerender | \`R/app.routes.ts:27\` | public | 8 |

\| \`/fonds-des-batisseurs/a-propos\` | \`FundingAboutPageComponent\` | — | Prerender | \`R/app.routes.ts:32\` | P20 | 2 |

\| \`/en/fonds-des-batisseurs/a-propos\` | \`FundingAboutPageComponent\` | — | Prerender | \`R/app.routes.ts:32\` | P20 | 1 |

\| \`/ecosystem\` | \`EcosystemPageComponent\` | — | Prerender | \`R/app.routes.ts:40\` | P20 | 5 |

\| \`/en/ecosystem\` | \`EcosystemPageComponent\` | — | Prerender | \`R/app.routes.ts:40\` | P20 | 1 |

\| \`/music\` | \`MusicPageComponent\` | — | Prerender | \`R/app.routes.ts:48\` | public | 2 |

\| \`/en/music\` | \`MusicPageComponent\` | — | Prerender | \`R/app.routes.ts:48\` | public | 1 |

\| \`/boutique\` | \`BoutiquePageComponent\` | — | Prerender | \`R/app.routes.ts:56\` | public | 3 |

\| \`/en/boutique\` | \`BoutiquePageComponent\` | — | Prerender | \`R/app.routes.ts:56\` | public | 1 |

\| \`/batisseurs\` | \`BuildersPageComponent\` | — | Prerender | \`R/app.routes.ts:64\` | public | 6 |

\| \`/en/batisseurs\` | \`BuildersPageComponent\` | — | Prerender | \`R/app.routes.ts:64\` | public | 1 |

\| \`/commanditaires\` | \`SponsorsPageComponent\` | — | Prerender | \`R/app.routes.ts:72\` | public | 12 |

\| \`/en/commanditaires\` | \`SponsorsPageComponent\` | — | Prerender | \`R/app.routes.ts:72\` | public | 2 |

\| \`/fonds-des-batisseurs/realisations\` | \`FundingProgressPageComponent\` | — | Prerender | \`R/app.routes.ts:80\` | public | 3 |

\| \`/en/fonds-des-batisseurs/realisations\` | \`FundingProgressPageComponent\` | — | Prerender | \`R/app.routes.ts:80\` | public | 0 |

\| \`/fonds-des-batisseurs/transparence\` | \`FundingTransparencyPageComponent\` | — | Prerender | \`R/app.routes.ts:88\` | P21 | 11 |

\| \`/en/fonds-des-batisseurs/transparence\` | \`FundingTransparencyPageComponent\` | — | Prerender | \`R/app.routes.ts:88\` | P21 | 4 |

\| \`/fonds-des-batisseurs/suivi-commandite\` | \`SponsorshipFollowupPageComponent\` | — | Client | \`R/app.routes.ts:96\` | public | 15 |

\| \`/en/fonds-des-batisseurs/suivi-commandite\` | \`SponsorshipFollowupPageComponent\` | — | Client | \`R/app.routes.ts:96\` | public | 3 |

\| \`/support\` | \`SupportPageComponent\` | — | Prerender | \`R/app.routes.ts:104\` | P18 | 9 |

\| \`/en/support\` | \`SupportPageComponent\` | — | Prerender | \`R/app.routes.ts:104\` | P18 | 4 |

\| \`/politique-utilisation-remboursement\` | \`UsageRefundPolicyPageComponent\` | — | Prerender | \`R/app.routes.ts:112\` | P22 | 4 |

\| \`/en/politique-utilisation-remboursement\` | \`UsageRefundPolicyPageComponent\` | — | Prerender | \`R/app.routes.ts:112\` | P22 | 1 |

\| \`/en/\*\*\` | \`NotFoundPageComponent\` | — | Client | \`R/app.routes.ts:149\` | public | 0 |

\| \`/dev/stripe-setup\` | \`StripeSetupPageComponent\` | localDevelopmentOnly | Client | \`R/app.routes.ts:157\` | dev | 2 |

\| \`/dev/webhooks\` | \`WebhooksPageComponent\` | localDevelopmentOnly | Client | \`R/app.routes.ts:165\` | dev | 2 |

\| \`/dev/api-keys\` | \`ApiKeysPageComponent\` | localDevelopmentOnly | Client | \`R/app.routes.ts:173\` | dev | 2 |

\| \`/\*\*\` | \`NotFoundPageComponent\` | — | Client | \`R/app.routes.ts:181\` | public | 0 |



**### Démonstrations (43)**



\<!-- prettier-ignore -->

\| Chemin | Composant ou redirection | Gardes | SSR | Source | Cible | Tests citant le chemin |

\| --- | --- | --- | --- | --- | --- | --- |

\| \`/demo/actualites\` | \`ActivityHubPageComponent\` | — | Client | \`R/app.routes.ts:129\` | demo | 2 |

\| \`/demo/prestations\` | \`ServiceDemoListComponent\` | canLeave | Client | \`W/service-delivery/service-delivery.routes.ts:62\` | demo | 3 |

\| \`/demo/prestations/\*\*\` | \`ServiceDemoMissingComponent\` | canLeave | Client | \`W/service-delivery/service-delivery.routes.ts:116\` | demo | 0 |

\| \`/demo/prestations/dossier/:id\` | \`ServiceDemoWorkspaceComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-delivery.routes.ts:66\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/corriger\` | \`→ corriger/texte\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-delivery.routes.ts:87\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/corriger/:tab\` | \`ServiceDemoEditorComponent\` | canLeave + DEMO_DOSSIERS + selectDossier + SERVICE_DEMO_EDITOR_TABS | Client | \`W/service-delivery/service-delivery.routes.ts:89\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/historique\` | \`ServiceDemoHistoryComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-delivery.routes.ts:100\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/apercu\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:6\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/preuves\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:11\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/accord\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:16\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/controle\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:20\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/proposition\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:22\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/comparer\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:27\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/commentaire\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:32\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/demander-correction\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:37\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/demander-accord\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:42\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/preuve\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:47\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/accord-recu\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:52\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/conditions\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:57\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/contact\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:62\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/planifier\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:67\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/confirmer-envoi\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:72\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/resultat\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:77\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/reconcilier\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:82\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/attester\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:87\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/web\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:91\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/confirmer-visibilite\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:93\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/approuver-preparation\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:98\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/autres-actions\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:103\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/quitter\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:108\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/conflit\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:113\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/indisponible\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:118\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/medias\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:123\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/guide\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:127\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/destinations\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:129\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/filtres\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:133\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/retablir\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:135\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/annuler-autorisation\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:140\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/apercu-envoi\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:145\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/confirmer-autorisation\` | \`ServiceDemoDetailComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:150\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/contenu\` | \`ServiceDemoWorkspaceComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:157\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/autorisation\` | \`ServiceDemoWorkspaceComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:158\` | demo | 0 |

\| \`/demo/prestations/dossier/:id/publication\` | \`ServiceDemoWorkspaceComponent\` | canLeave + DEMO_DOSSIERS + selectDossier | Client | \`W/service-delivery/service-demo-pages.ts:159\` | demo | 0 |



**## Clients Web et surfaces proposées**



Les références HTTP sont les chemins littéraux ou reconstitués par suffixe, dédupliqués. Un tiret peut correspondre à une URL dynamique ou déléguée. Les clients à plusieurs usages conservent un rattachement principal et des contrats distincts.



\<!-- prettier-ignore -->

\| Client et lignes | Source | Rattachement | Chemins relevés |

\| --- | --- | --- | --- |

\| \`AdminAutomaticPortfolioClient\@14-97\` | \`W/components/admin-automatic/admin-automatic-portfolio.client.ts\` | P03 | \`/admin/automatic-runs\`, \`/admin/automatic-runs/preparation-plan\`, \`/admin/automatic-runs/advance\`, \`/admin/automatic-runs/control\`, \`/admin/automatic-runs/report\`, \`/admin/automatic-runs/preparation\`, \`/admin/automatic-runs/preparation/approve\` |

\| \`FundingAdminAccountingClient\@19-177\` | \`W/services/funding-admin-accounting.client.ts\` | P07 | \`/admin/contributions\`, \`/admin/contributions.csv\`, \`/admin/expenses\`, \`/admin/expenses/create-receipt\`, \`/admin/expenses/update\`, \`/admin/transparency\` |

\| \`FundingAdminActivityClient\@10-53\` | \`W/services/funding-admin-activity.client.ts\` | shell | \`/admin/contribution-activity\`, \`/admin/contribution-activity/present\` |

\| \`FundingAdminAssistantClient\@15-93\` | \`W/services/funding-admin-assistant.client.ts\` | P02 | \`/admin/assistant/summary\`, \`/admin/assistant/context\`, \`/admin/assistant/query\`, \`/admin/assistant/prepare\` |

\| \`FundingAdminCampaignsClient\@12-53\` | \`W/services/funding-admin-campaigns.client.ts\` | P04 | \`/admin/campaigns\` |

\| \`FundingAdminCommitmentsClient\@16-72\` | \`W/services/funding-admin-commitments.client.ts\` | P06 | \`/admin/sponsorship-commitments\`, \`/admin/sponsorship-commitments/qualify\`, \`/admin/sponsorship-commitments/adjust\`, \`/admin/sponsorship-commitments/timing\`, \`/admin/sponsorship-commitments/adoption-preview\` |

\| \`FundingAdminDiagnosticsClient\@20-110\` | \`W/services/funding-admin-diagnostics.client.ts\` | P01 | \`/admin/dashboard\`, \`/admin/stripe-event\`, \`/admin/search\`, \`/admin/audit-log\`, \`/admin/cockpit/metrics\`, \`/admin/cockpit/activity\`, \`/admin/cockpit/journeys\`, \`/admin/cockpit/systems\` |

\| \`FundingAdminDocumentsClient\@23-204\` | \`W/services/funding-admin-documents.client.ts\` | P07 | \`/admin/sponsorship-documents/resend-receipt\`, \`/admin/sponsorship-invoices\`, \`/admin/sponsorship-invoices/backfill\`, \`/admin/sponsorship-invoices/resend\`, \`/admin/sponsorship-invoices/pdf\`, \`/admin/sponsorship-credit-notes/resend\`, \`/admin/sponsorship-credit-notes/pdf\` |

\| \`FundingAdminEngineRoomClient\@8-182\` | \`W/services/funding-admin-engine-room.client.ts\` | P03 | \`/admin/engine-room/sandbox-fixture\`, \`/admin/engine-room/sandbox-flow\`, \`/admin/engine-room/preflight-repair\`, \`/admin/engine-room/preflight-connector\`, \`/admin/engine-room/preflight-runtime\`, \`/admin/engine-room\` |

\| \`FundingAdminHistoricalAuditClient\@19-60\` | \`W/services/funding-admin-historical-audit.client.ts\` | P06 | \`/admin/sponsorship-commitments/historical-audit\`, \`/admin/sponsorship-commitments/historical-audit/review\` |

\| \`FundingAdminMediaAnalysisClient\@15-63\` | \`W/services/funding-admin-media-analysis.client.ts\` | P06 | \`/admin/sponsorships/media/analyses\`, \`/admin/sponsorships/media/analyses/receipt\`, \`/admin/sponsorships/media/analyses/review\` |

\| \`FundingAdminMediaReviewClient\@43-203\` | \`W/services/funding-admin-media-review\.client.ts\` | P06 | \`/admin/sponsorships/media/upload\`, \`/admin/sponsorships/media/export\`, \`/admin/sponsorships/media\`, \`/admin/sponsorships/media/workspace\`, \`/admin/sponsorships/media/rules\`, \`/admin/sponsorships/media/batches\`, \`/admin/sponsorships/media/batch/plan\`, \`/admin/sponsorships/media/batch/execute\`, \`/admin/sponsorships/media/approve-all/plan\`, \`/admin/sponsorships/media/approve-all/execute\`, \`/admin/sponsorships/media/approve-all/receipt\`, \`/admin/sponsorships/media/receipt\`, \`/admin/sponsorships/media/workspace/history\`, \`/admin/sponsorships/media/content/:id\` |

\| \`FundingAdminModerationClient\@16-124\` | \`W/services/funding-admin-moderation.client.ts\` | P06 | \`/admin/moderation/content\`, \`/admin/moderation/decisions\`, \`/admin/moderation/cases\`, \`/admin/moderation/independent-review\`, \`/admin/moderation/reconsiderations\`, \`/admin/moderation/reconsiderations/resolve\`, \`/admin/moderation/assignment\` |

\| \`FundingAdminOperationsClient\@20-217\` | \`W/services/funding-admin-operations.client.ts\` | P08 | \`/admin/stripe-backfill\`, \`/admin/backups\`, \`/admin/setup-status\`, \`/admin/email/test\`, \`/admin/email-queue\`, \`/admin/email-queue/retry\`, \`/admin/email-queue/reconcile\` |

\| \`FundingAdminPilotageClient\@15-119\` | \`W/services/funding-admin-pilotage.client.ts\` | P04 | \`/admin/pilotage\`, \`/admin/pilotage/programme\`, \`/admin/pilotage/variant\`, \`/admin/pilotage/command\`, \`/admin/pilotage/receipt\` |

\| \`FundingAdminPreflightDeskClient\@13-79\` | \`W/services/funding-admin-preflight-desk.client.ts\` | P03 | \`/admin/preflight/desk\` |

\| \`FundingAdminPreflightExaminationClient\@32-207\` | \`W/services/funding-admin-preflight-examination.client.ts\` | P03 | \`/admin/sponsorships/preparation/service\`, \`/admin/sponsorships/preparation/service/decision\`, \`/admin/sponsorships/preparation/service/approve-all\` |

\| \`FundingAdminPreflightInboxClient\@19-69\` | \`W/services/funding-admin-preflight-inbox.client.ts\` | P03 | \`/admin/preflight/inbox\` |

\| \`FundingAdminPreflightRehearsalClient\@19-162\` | \`W/services/funding-admin-preflight-rehearsal.client.ts\` | P03 | \`/admin/preflight/rehearsals\`, \`/admin/preflight/rehearsals/:id\`, \`/admin/preflight/rehearsals/:id/resume\` |

\| \`FundingAdminPreflightWorkSessionsClient\@76-218\` | \`W/services/funding-admin-preflight-work-sessions.client.ts\` | P03 | \`/admin/preflight/work-sessions\`, \`/admin/sponsorships/preparation/service/save-draft\`, \`/admin/preflight/work-sessions/:id/commands\` |

\| \`FundingAdminPreflightClient\@37-105\` | \`W/services/funding-admin-preflight.client.ts\` | P03 | \`/admin/preflight/preparations\` |

\| \`FundingAdminPreparationAssistanceClient\@17-81\` | \`W/services/funding-admin-preparation-assistance.client.ts\` | P03 | \`/admin/preparation-assistance\`, \`/admin/preparation-assistance/summary\`, \`/admin/preparation-assistance/source\`, \`/admin/preparation-assistance/runs\`, \`/admin/preparation-assistance/review\`, \`/admin/preparation-assistance/apply\` |

\| \`FundingAdminPublicationWorkshopClient\@18-123\` | \`W/services/funding-admin-publication-workshop.client.ts\` | P03 | \`/admin/sponsorships/publication-workshop\`, \`/admin/sponsorships/publication-workshop/calendar/confirm\`, \`/admin/sponsorships/publication-workshop/calendar/replan\`, \`/admin/sponsorships/publication-workshop/prepare\`, \`/admin/sponsorships/publication-workshop/adopt\` |

\| \`FundingAdminPublicationsClient\@36-638\` | \`W/services/funding-admin-publications.client.ts\` | P03 | \`/admin/publication-series\`, \`/admin/publication-automation/incidents\`, \`/admin/publication-automation\`, \`/admin/publication-automation/media\`, \`/admin/publication-automation/image-preview\`, \`/admin/publication-drafts\`, \`/admin/publication-drafts/update\`, \`/admin/publication-batches\`, \`/admin/publication-slots\`, \`/admin/publication-slots/update\`, \`/admin/publication-slots/assign-batch\`, \`/admin/publication-slots/assign-draft\`, \`/admin/publication-slots/publish\`, \`/admin/publication-slots/cancel\`, \`/admin/publication-batches/assign\`, \`/admin/publication-batches/unassign\`, \`/admin/publication-batches/schedule\`, \`/admin/publication-batches/publish\`, \`/admin/social-publication-jobs\`, \`/admin/publication-batches/publish-social\`, \`/admin/publication-batches/cancel\` |

\| \`FundingAdminSponsorshipConsentClient\@16-173\` | \`W/services/funding-admin-sponsorship-consent.client.ts\` | P06 | \`/admin/sponsorships/consent/record\`, \`/admin/sponsorships/consent/receipt\` |

\| \`FundingAdminSponsorshipsClient\@52-688\` | \`W/services/funding-admin-sponsorships.client.ts\` | P06 | \`/admin/sponsorships/media/usage\`, \`/admin/sponsorships/media/preference-review\`, \`/admin/sponsorships/preparation\`, \`/admin/sponsorships/preparation/approve\`, \`/admin/sponsorships/progress\`, \`/admin/sponsorships/request-information\`, \`/admin/sponsorships/information-request-receipt\`, \`/admin/sponsorships/followup-access\`, \`/admin/sponsorships\`, \`/admin/sponsorships/logo\`, \`/admin/sponsorships/logo/delete\`, \`/admin/sponsorships/media\`, \`/admin/sponsorships/media/review\`, \`/admin/sponsorships/media/metadata\`, \`/admin/sponsorships/media/delete\`, \`/admin/sponsorships/interventions\`, \`/admin/sponsorships/details\`, \`/admin/sponsorships/review\`, \`/admin/sponsorships/refund\`, \`/admin/sponsorships/publication\`, \`/admin/sponsorships/website-visibility\`, \`/admin/sponsorships/media/content/:id\` |

\| \`FundingAdminWorkQueueClient\@14-95\` | \`W/services/funding-admin-work-queue.client.ts\` | P04 | \`/admin/attention\` |

\| \`FundingPublicClient\@29-320\` | \`W/services/funding-public.client.ts\` | public | \`/sponsorship-offer\`, \`/sponsorship-charter\`, \`/checkout-sessions\`, \`/public/funding-config\`, \`/public/builders\`, \`/public/fund-transparency\`, \`/public/publication-schedule\`, \`/public/sponsorships\`, \`/reference-lookup\`, \`/reference-recovery\`, \`/public/sponsorship-batches/availability\` |

\| \`FundingSponsorshipFollowupClient\@19-337\` | \`W/services/funding-sponsorship-followup.client.ts\` | public | \`/sponsorship-followup/moderation\`, \`/sponsorship-followup/reconsideration\`, \`/sponsorship-followup/correction\`, \`/sponsorship-followup/organization\`, \`/sponsorship-followup/organization/access\`, \`/sponsorship-followup\`, \`/sponsorship-followup/recover\`, \`/sponsorship-followup/draft\`, \`/sponsorship-followup/details\`, \`/sponsorship-followup/media\`, \`/sponsorship-followup/media/upload-receipt\`, \`/sponsorship-followup/media/delete\`, \`/sponsorship-followup/media/organize\`, \`/sponsorship-followup/media/usage\`, \`/sponsorship-followup/media/preference\`, \`/sponsorship-followup/media/content/:id\` |



**## Registres de persistance**



Sélection mécanique des 45 fichiers API portant le suffixe \`.repository.ts\`. Certaines façades réexportent leurs opérations. Les modules SQL internes et les autres adaptateurs restent dans la matrice et dans les dépendances de chaque façade.



\<!-- prettier-ignore -->

\| Source | Déclaration repère ou façade | Surface | Liens de test directs |

\| --- | --- | --- | --- |

\| \`A/admin-assistant/attention/media.repository.ts\` | \`listSponsorshipMediaForAttention\@8-48\` | P02 | 1 |

\| \`A/admin-assistant/context.repository.ts\` | \`loadSponsorshipAssistantDataset\@19-129\` | P02 | 1 |

\| \`A/admin-document-resend-receipts.repository.ts\` | \`readAdminDocumentResendReceipt\@10-60\` | P07 | 1 |

\| \`A/admin-flow-measurement.repository.ts\` | \`loadFlowMeasurementOnClient\@28-97\` | P03 | 3 |

\| \`A/contribution-activity.repository.ts\` | \`recordContributionActivity\@18-46\` | shell | 0 |

\| \`A/contributions-dashboard.repository.ts\` | \`getAdminDashboardOverview\@124-164\` | P01 | 2 |

\| \`A/contributions-read.repository.ts\` | \`getAdminContributionsSummary\@51-126\` | P07 | 2 |

\| \`A/contributions-write.repository.ts\` | \`upsertCheckoutSessionFromWebhook\@222-386\` | P07 | 5 |

\| \`A/email-delivery-reconciliation.repository.ts\` | \`reconcileEmailDelivery\@5-55\` | P08 | 2 |

\| \`A/email-queue-read.repository.ts\` | \`listAdminEmailQueue\@195-240\` | P08 | 2 |

\| \`A/email-queue.repository.ts\` | \`insertEmailQueueMessage\@92-180\` | P08 | 5 |

\| \`A/expense-creation-receipts.repository.ts\` | \`readAdminExpenseCreateReceipt\@55-78\` | P07 | 1 |

\| \`A/fund-admin-audit.repository.ts\` | \`listAdminAuditLog\@107-153\` | P10 | 1 |

\| \`A/fund-admin.repository.ts\` | \`réexport / module\` | core | 21 |

\| \`A/fund-contributions.repository.ts\` | \`réexport / module\` | P07 | 31 |

\| \`A/fund-expenses.repository.ts\` | \`updateAdminExpense\@442-588\` | P07 | 3 |

\| \`A/fund-publication-batches.repository.ts\` | \`publishAdminPublicationBatch\@331-445\` | P03 | 3 |

\| \`A/fund-publication-calendar.repository.ts\` | \`updateAdminPublicationSlot\@277-434\` | P03 | 4 |

\| \`A/fund-publication-drafts.repository.ts\` | \`createAdminPublicationDraftOnConnection\@227-388\` | P03 | 10 |

\| \`A/fund-transparency-presence.repository.ts\` | \`getTablePresence\@10-35\` | P21 | 0 |

\| \`A/fund-transparency-registry.repository.ts\` | \`insertFundTransaction\@83-168\` | P21 | 0 |

\| \`A/fund-transparency-summary.repository.ts\` | \`getContributionTransparencySummary\@323-481\` | P21 | 0 |

\| \`A/fund-transparency.repository.ts\` | \`insertFundTransaction\@16-19\` | P21 | 18 |

\| \`A/public-allocations.repository.ts\` | \`getLatestPublicAllocations\@22-62\` | P07 | 0 |

\| \`A/public-builders.repository.ts\` | \`getPublicBuilderPage\@25-90\` | public | 0 |

\| \`A/public-sponsorships.repository.ts\` | \`listPublicSponsorships\@90-223\` | public | 5 |

\| \`A/publication-reliability.repository.ts\` | \`réexport / module\` | P03 | 7 |

\| \`A/publication-series.repository.ts\` | \`reservePublicationSeries\@20-113\` | P03 | 2 |

\| \`A/social-publication-jobs.repository.ts\` | \`markSocialPublicationJobPublished\@283-410\` | P03 | 1 |

\| \`A/sponsor-media-usage.repository.ts\` | \`réexport / module\` | P06 | 8 |

\| \`A/sponsor-media.repository.ts\` | \`réexport / module\` | P06 | 18 |

\| \`A/sponsorship-admin-read.repository.ts\` | \`listAdminSponsorships\@347-516\` | P06 | 1 |

\| \`A/sponsorship-commitments.repository.ts\` | \`réexport / module\` | P06 | 7 |

\| \`A/sponsorship-decisions.repository.ts\` | \`updateSponsorshipPublication\@281-467\` | P06 | 2 |

\| \`A/sponsorship-documents/credit-notes.repository.ts\` | \`createSponsorshipCreditNoteForRefund\@52-191\` | P07 | 3 |

\| \`A/sponsorship-followup.repository.ts\` | \`getSponsorshipFollowupByTokenHash\@72-167\` | public | 2 |

\| \`A/sponsorship-fulfilment.repository.ts\` | \`réexport / module\` | P06 | 10 |

\| \`A/sponsorship-information-receipts.repository.ts\` | \`readSponsorshipInformationRequestReceipt\@10-53\` | P06 | 3 |

\| \`A/sponsorship-interventions.repository.ts\` | \`loadSponsorshipInterventionsReadModel\@64-105\` | P06 | 0 |

\| \`A/sponsorship-invoices.repository.ts\` | \`réexport / module\` | P07 | 11 |

\| \`A/sponsorship-progress.repository.ts\` | \`loadSponsorshipProgressFacts\@92-206\` | P06 | 0 |

\| \`A/sponsorship-refund-workflow\.repository.ts\` | \`getSponsorshipRefundTarget\@43-111\` | P06 | 2 |

\| \`A/sponsorship-website-refresh.repository.ts\` | \`isWebsiteRefreshPassage\@71-93\` | P06 | 0 |

\| \`A/stripe-event-records.repository.ts\` | \`insertStripeEventRecord\@10-43\` | P07 | 2 |

\| \`A/stripe-events.repository.ts\` | \`withStripeEventProcessing\@21-146\` | P07 | 3 |
