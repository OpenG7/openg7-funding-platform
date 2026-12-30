**# Système visuel et traduction**



Révision \`f18d82c0130b\`. [Préfixes et données]\(README.md). Les périmètres visuels et l’accessibilité effective restent à vérifier en rendu.



**## Ce qui est réutilisable**



\| Source et symbole                                                                                            | Responsabilité constatée                                                                                                              | Proposition                                                                                             |

\| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |

\| \`packages/funding-ui/src/index.ts:1–8\`, \`fundingDesignTokens\`                                                | Six valeurs exportées. La dépendance est déclarée dans \`apps/funding-web/package.json:27\`. Aucun import Web direct du package trouvé. | REVIEW. Vérifier les consommateurs externes et l’alignement CSS avant de désigner une source de tokens. |

\| \`W/components/admin-ui/admin-icon.component.ts:68–104\`, \`AdminIconComponent\` et \`AdminIconName\`              | Vocabulaire d’icônes                                                                                                                  | MOVE après vérification des usages et noms accessibles.                                                 |

\| \`AdminBadgeComponent\`, \`AdminStatusLightComponent\`, \`AdminMetricCardComponent\`                               | Statut, signal visuel et métrique dans \`admin-ui\`                                                                                     | MOVE si le consommateur garde l’interprétation métier. Accompagner couleur et lumière d’un texte.       |

\| \`W/components/admin-ui/admin-drawer.component.ts:1–17\`                                                       | Tiroir, entrées, sorties et DOM                                                                                                       | MOVE avec restauration du focus, clavier et cycle de rendu.                                             |

\| \`W/components/admin-ui/admin-confirmation.component.ts:9–21,139\`                                             | Lit \`AdminConfirmationService\` et la décision en attente                                                                              | EXTRACT uniquement la présentation. Le service de confirmation reste dans le shell.                     |

\| \`W/components/admin-ui/engine-motor.component.ts:16–37\`                                                      | \`MotorSvgIds\` et composant graphique                                                                                                  | REVIEW. Tester unicité des identifiants, absence de mouvement et lisibilité avant mutualisation.        |

\| \`V/styles/admin-appearance.css:1–90\`, \`admin-type-tokens.css\`, \`admin-typography.css\` et \`tailwind.css:2–16\` | Variables CSS contextuelles, polices, pont Tailwind inline préfixé                                                                    | Préserver l’héritage par surface, isoler le public et vérifier les valeurs calculées.                   |



**## Palettes et accessibilité**



\`PilotAppearanceService\` (\`W/services/pilot-appearance.service.ts:10–103\`) conserve \`mineral\` (clair par défaut), \`night\` et \`graphite\`. Il distingue suivi du système, densité confortable ou compacte et stockage version 1. Le service applique les attributs de document après rendu et écoute système et stockage. Ne pas promettre l’absence de flash au premier affichage sans mesure.



**\*\*Arbitrage.\*\*** Conserver les trois identifiants. Les concepts Fonds des Bâtisseurs, Princesse Samara et Le Royaume compléteraient six palettes si les deux interprétations du Royaume fusionnaient. Le prompt ne tranche pas la fusion. Une septième variante reste une hypothèse. Ne modifier ni le stockage ni Graphite avant décision. La carte a besoin d’une navigation en liste, d’équivalents textuels et d’un état inconnu explicite.



**\*\*Parité à demander.\*\*** Comparer focus, fermeture, nom accessible, erreur, contraste, zoom à 200 %, mouvement réduit, écran étroit, SSR et stockage inaccessible. Tester la même action avec les mêmes droits et les mêmes données dans chaque palette. Sources de scénarios dans \`T/playwright/admin-premium-light.spec.ts\`, \`T/playwright/admin-pilotage.spec.ts\` et \`T/playwright/admin-style-primitives.spec.ts\`.



**## Langues**



\`packages/funding-i18n/src/index.ts:1–7\` établit \`fr-CA\` par défaut. \`R/admin.routes.ts:6–30\` fusionne les bases avant appariement. Les 45 paires comportent 21 006 feuilles cumulées dans les deux langues. Une seule paire diffère en chemins. Dans \`V/assets/i18n/admin-base.en.json:2549,2554,2602–2603\`, \`admin.legacy\` contient quatre entrées supplémentaires, \`canal_inclus_par_le_palier_de_contribution\`, \`logo\`, \`message_au_commanditaire_407\` et \`remboursement_408\`. Aucun appel littéral complet repéré dans le Web hors JSON. Vérifier constructions dynamiques et repli avant suppression ou traduction. L’égalité des chemins ne contrôle ni le sens ni les interpolations.



**## Répertoire Angular**



Chaque ligne porte le décorateur et sa plage, le sélecteur et le rattachement recommandé. La présence dans ce tableau ne qualifie pas un composant de primitive. Les composants de pages ou de métier restent chez le domaine indiqué.



**### core · Session et transport**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`AppComponent\` | \`openg7-root\` | \`R/app.component.ts:6\` | KEEP |



**### demo · Démonstrations**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`ActivityHubBriefingComponent\` | \`openg7-activity-hub-briefing\` | \`W/activity-hub/activity-hub-briefing.component.ts:22\` | KEEP |

\| \`ActivityHubDashboardComponent\` | \`openg7-activity-hub-dashboard\` | \`W/activity-hub/activity-hub-dashboard.component.ts:36\` | KEEP |

\| \`ActivityHubEmbeddedComponent\` | \`openg7-activity-hub-embedded\` | \`W/activity-hub/activity-hub-embedded.component.ts:11\` | KEEP |

\| \`ActivityHubEntryComponent\` | \`openg7-activity-hub-entry\` | \`W/activity-hub/activity-hub-entry.component.ts:14\` | KEEP |

\| \`ActivityHubJournalComponent\` | \`openg7-activity-hub-journal\` | \`W/activity-hub/activity-hub-journal.component.ts:33\` | KEEP |

\| \`ActivityHubPageComponent\` | \`openg7-activity-hub-page\` | \`W/activity-hub/activity-hub-page.component.ts:6\` | KEEP |

\| \`ActivityHubWorkspaceComponent\` | \`openg7-activity-hub-workspace\` | \`W/activity-hub/activity-hub-workspace.component.ts:62\` | KEEP |

\| \`DossierMediaPreviewComponent\` | \`openg7-dossier-media-preview\` | \`W/service-delivery/dossier-media-preview\.component.ts:17\` | KEEP |

\| \`ServiceDeliveryEmbeddedComponent\` | \`openg7-service-delivery-embedded\` | \`W/service-delivery/service-delivery-embedded.component.ts:59\` | KEEP |

\| \`ServiceDemoMissingComponent\` | \`openg7-service-demo-missing\` | \`W/service-delivery/service-delivery.routes.ts:28\` | KEEP |

\| \`ServiceDemoActionsDirective\` | \`ng-template[openg7ServiceDemoActions]\` | \`W/service-delivery/service-demo-actions.directive.ts:12\` | KEEP |

\| \`ServiceDemoDetailComponent\` | \`openg7-service-demo-detail\` | \`W/service-delivery/service-demo-detail.component.ts:27\` | KEEP |

\| \`ServiceDemoEditorComponent\` | \`openg7-service-demo-editor\` | \`W/service-delivery/service-demo-editor.component.ts:23\` | KEEP |

\| \`ServiceDemoHelpComponent\` | \`openg7-service-demo-help\` | \`W/service-delivery/service-demo-help.component.ts:23\` | KEEP |

\| \`ServiceDemoHistoryComponent\` | \`openg7-service-demo-history\` | \`W/service-delivery/service-demo-history.component.ts:80\` | KEEP |

\| \`ServiceDemoLinkDirective\` | \`a[routerLink]\` | \`W/service-delivery/service-demo-link.directive.ts:12\` | KEEP |

\| \`ServiceDemoListComponent\` | \`openg7-service-demo-list\` | \`W/service-delivery/service-demo-list.component.ts:31\` | KEEP |

\| \`ServiceDemoPreviewComponent\` | \`openg7-service-demo-preview\` | \`W/service-delivery/service-demo-preview\.component.ts:17\` | KEEP |

\| \`ServiceDemoShellComponent\` | \`openg7-service-demo-shell\` | \`W/service-delivery/service-demo-shell.component.ts:63\` | KEEP |

\| \`ServiceDemoTabsDirective\` | \`[openg7ServiceDemoTabs]\` | \`W/service-delivery/service-demo-tabs.directive.ts:22\` | KEEP |

\| \`ServiceDemoTransitionDirective\` | \`[openg7ServiceDemoTransition]\` | \`W/service-delivery/service-demo-transition.directive.ts:13\` | KEEP |

\| \`ServiceDemoWorkspaceComponent\` | \`openg7-service-demo-workspace\` | \`W/service-delivery/service-demo-workspace.component.ts:17\` | KEEP |



**### P02 · Assistant**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`AdminAssistantAnswerComponent\` | \`openg7-admin-assistant-answer\` | \`W/components/admin-assistant/admin-assistant-answer.component.ts:12\` | KEEP |

\| \`AdminAssistantContextComponent\` | \`openg7-admin-assistant-context\` | \`W/components/admin-assistant/admin-assistant-context.component.ts:39\` | KEEP |

\| \`AdminAssistantDraftComponent\` | \`openg7-admin-assistant-draft\` | \`W/components/admin-assistant/admin-assistant-draft.component.ts:12\` | KEEP |

\| \`AdminAssistantPageComponent\` | \`openg7-admin-assistant-page\` | \`W/pages/admin-assistant-page/admin-assistant-page.component.ts:61\` | KEEP |

\| \`AdminAssistantQuestionComponent\` | \`openg7-admin-assistant-question\` | \`W/pages/admin-assistant-page/admin-assistant-question.component.ts:18\` | KEEP |

\| \`AdminAssistantSummaryComponent\` | \`openg7-admin-assistant-summary\` | \`W/pages/admin-assistant-page/admin-assistant-summary.component.ts:13\` | KEEP |



**### P04 · Console de décisions**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`AdminAttentionListComponent\` | \`openg7-admin-attention-list\` | \`W/components/admin-attention/admin-attention-list.component.ts:24\` | KEEP |

\| \`AdminAttentionPanelComponent\` | \`openg7-admin-attention-panel\` | \`W/components/admin-attention/admin-attention-panel.component.ts:39\` | KEEP |

\| \`AdminOperationalQueueComponent\` | \`openg7-admin-operational-queue\` | \`W/components/admin-operational-queue/admin-operational-queue.component.ts:22\` | KEEP |

\| \`AdminDecisionConsoleComponent\` | \`openg7-admin-decision-console\` | \`W/components/admin-pilotage/admin-decision-console.component.ts:19\` | KEEP |

\| \`EditorialProgrammeComponent\` | \`openg7-editorial-programme\` | \`W/components/admin-pilotage/editorial-programme.component.ts:35\` | KEEP |

\| \`PilotDecisionDetailsComponent\` | \`openg7-pilot-decision-details\` | \`W/components/admin-pilotage/pilot-decision-details.component.ts:28\` | KEEP |

\| \`PilotKeyboardComponent\` | \`openg7-pilot-keyboard\` | \`W/components/admin-pilotage/pilot-keyboard.component.ts:11\` | KEEP |

\| \`AdminAttentionPageComponent\` | \`openg7-admin-attention-page\` | \`W/pages/admin-attention-page/admin-attention-page.component.ts:7\` | KEEP |

\| \`AdminCampaignsPageComponent\` | \`openg7-admin-campaigns-page\` | \`W/pages/admin-campaigns-page/admin-campaigns-page.component.ts:60\` | KEEP |

\| \`AdminPilotagePageComponent\` | \`openg7-admin-pilotage-page\` | \`W/pages/admin-pilotage-page/admin-pilotage-page.component.ts:110\` | KEEP |

\| \`PilotDossierMediaComponent\` | \`openg7-pilot-dossier-media\` | \`W/pages/admin-pilotage-page/pilot-dossier-media.component.ts:30\` | KEEP |



**### P03 · Turbines**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`AdminAutomaticPortfolioComponent\` | \`openg7-admin-automatic-portfolio\` | \`W/components/admin-automatic/admin-automatic-portfolio.component.ts:41\` | KEEP |

\| \`AdminAutomaticPreparationDirective\` | \`[openg7AutomaticPrepare]\` | \`W/components/admin-automatic/admin-automatic-preparation.directive.ts:17\` | KEEP |

\| \`AdminAutomaticComponent\` | \`openg7-admin-automatic\` | \`W/components/admin-automatic/admin-automatic.component.ts:28\` | KEEP |

\| \`AdminPreparationCarouselComponent\` | \`openg7-admin-preparation-carousel\` | \`W/components/admin-automatic/admin-preparation-carousel.component.ts:44\` | KEEP |

\| \`AdminPreparationPlanComponent\` | \`openg7-admin-preparation-plan\` | \`W/components/admin-automatic/admin-preparation-plan.component.ts:23\` | KEEP |

\| \`AdminFlowMeasurementComponent\` | \`openg7-admin-flow-measurement\` | \`W/components/admin-flow-measurement/admin-flow-measurement.component.ts:28\` | KEEP |

\| \`AdminPreflightDeskComponent\` | \`openg7-admin-preflight-desk\` | \`W/components/admin-preflight-desk/admin-preflight-desk.component.ts:62\` | KEEP |

\| \`AdminPreflightExaminationComponent\` | \`openg7-admin-preflight-examination\` | \`W/components/admin-preflight-examination/admin-preflight-examination.component.ts:95\` | KEEP |

\| \`PreflightServicePreviewComponent\` | \`openg7-preflight-service-preview\` | \`W/components/admin-preflight-examination/preflight-service-preview\.component.ts:39\` | KEEP |

\| \`AdminPreflightRehearsalComponent\` | \`openg7-admin-preflight-rehearsal\` | \`W/components/admin-preflight-rehearsal/admin-preflight-rehearsal.component.ts:46\` | KEEP |

\| \`AdminBenefitCountsComponent\` | \`openg7-admin-benefit-counts\` | \`W/components/admin-preparation/admin-benefit-counts.component.ts:6\` | KEEP |

\| \`AdminPreparationReceiptComponent\` | \`openg7-admin-preparation-receipt\` | \`W/components/admin-preparation/admin-preparation-receipt.component.ts:38\` | KEEP |

\| \`AdminPreparationTraceComponent\` | \`openg7-admin-preparation-trace\` | \`W/components/admin-preparation/admin-preparation-trace.component.ts:16\` | KEEP |

\| \`PreparationAssistanceProposalTableComponent\` | \`openg7-preparation-assistance-proposal-table\` | \`W/components/admin-preparation/preparation-assistance-proposal-table.component.ts:21\` | KEEP |

\| \`PreparationAssistanceReviewComponent\` | \`openg7-preparation-assistance-review\` | \`W/components/admin-preparation/preparation-assistance-review\.component.ts:41\` | KEEP |

\| \`PreparationIssueDetailComponent\` | \`openg7-preparation-issue-detail\` | \`W/components/admin-preparation/preparation-issue-detail.component.ts:16\` | KEEP |

\| \`PreparationIssueListComponent\` | \`openg7-preparation-issue-list\` | \`W/components/admin-preparation/preparation-issue-list.component.ts:22\` | KEEP |

\| \`PreparationPilotComponent\` | \`openg7-preparation-pilot\` | \`W/components/admin-preparation/preparation-pilot.component.ts:54\` | KEEP |

\| \`AdminPublicationCalendarComponent\` | \`openg7-admin-publication-calendar\` | \`W/components/admin-publications/admin-publication-calendar.component.ts:29\` | KEEP |

\| \`AdminPublicationQueueComponent\` | \`openg7-admin-publication-queue\` | \`W/components/admin-publications/admin-publication-queue.component.ts:24\` | KEEP |

\| \`PublicationDeliveryDrawerComponent\` | \`openg7-publication-delivery-drawer\` | \`W/components/admin-publications/publication-delivery-drawer.component.ts:30\` | KEEP |

\| \`PublicationDeliverySecondaryActionsComponent\` | \`openg7-publication-delivery-secondary-actions\` | \`W/components/admin-publications/publication-delivery-secondary-actions.component.ts:16\` | KEEP |

\| \`AdminDossierPreparationTraceComponent\` | \`openg7-admin-dossier-preparation-trace\` | \`W/components/admin-sponsors/admin-dossier-preparation-trace.component.ts:18\` | KEEP |

\| \`AdminPreflightPreparationsComponent\` | \`openg7-admin-preflight-preparations\` | \`W/components/admin-sponsors/admin-preflight-preparations.component.ts:20\` | KEEP |

\| \`AdminPublicationChainComponent\` | \`openg7-admin-publication-chain\` | \`W/components/admin-sponsors/admin-publication-chain.component.ts:97\` | KEEP |

\| \`AdminPublicationPreparationStatusComponent\` | \`openg7-admin-publication-preparation-status\` | \`W/components/admin-sponsors/admin-publication-preparation-status.component.ts:25\` | KEEP |

\| \`AdminPublicationWorkshopComponent\` | \`openg7-admin-publication-workshop\` | \`W/components/admin-sponsors/admin-publication-workshop.component.ts:36\` | KEEP |

\| \`AdminSponsorPublicationDecisionComponent\` | \`openg7-admin-sponsor-publication-decision\` | \`W/components/admin-sponsors/admin-sponsor-publication-decision.component.ts:25\` | KEEP |

\| \`AdminSponsorPublicationPanelComponent\` | \`openg7-admin-sponsor-publication-panel\` | \`W/components/admin-sponsors/admin-sponsor-publication-panel.component.ts:25\` | KEEP |

\| \`AdminSponsorshipPreparationComponent\` | \`openg7-admin-sponsorship-preparation\` | \`W/components/admin-sponsors/admin-sponsorship-preparation.component.ts:45\` | KEEP |

\| \`AdminSponsorshipPublicationComponent\` | \`openg7-admin-sponsorship-publication\` | \`W/components/admin-sponsors/admin-sponsorship-publication.component.ts:67\` | KEEP |

\| \`EngineConfigurationRingComponent\` | \`openg7-engine-configuration-ring\` | \`W/components/engine-configuration-ring/engine-configuration-ring.component.ts:33\` | KEEP |

\| \`EngineCalendarAiComponent\` | \`openg7-engine-calendar-ai\` | \`W/components/engine-supervision/engine-calendar-ai.component.ts:19\` | KEEP |

\| \`EngineCollectivePlansComponent\` | \`openg7-engine-collective-plans\` | \`W/components/engine-supervision/engine-collective-plans.component.ts:30\` | KEEP |

\| \`EngineNextActionConsoleComponent\` | \`openg7-engine-next-action-console\` | \`W/components/engine-supervision/engine-next-action-console.component.ts:29\` | KEEP |

\| \`EnginePreflightConnectorComponent\` | \`openg7-engine-preflight-connector\` | \`W/components/engine-supervision/engine-preflight-connector.component.ts:28\` | KEEP |

\| \`EnginePreflightDiagnosticsComponent\` | \`openg7-engine-preflight-diagnostics\` | \`W/components/engine-supervision/engine-preflight-diagnostics.component.ts:32\` | KEEP |

\| \`EnginePreflightRepairComponent\` | \`openg7-engine-preflight-repair\` | \`W/components/engine-supervision/engine-preflight-repair.component.ts:18\` | KEEP |

\| \`EnginePublicationWorkspaceComponent\` | \`openg7-engine-publication-workspace\` | \`W/components/engine-supervision/engine-publication-workspace.component.ts:37\` | KEEP |

\| \`EngineSandboxDecisionComponent\` | \`openg7-engine-sandbox-decision\` | \`W/components/engine-supervision/engine-sandbox-decision.component.ts:46\` | KEEP |

\| \`EngineSandboxDossierBannerComponent\` | \`openg7-engine-sandbox-dossier-banner\` | \`W/components/engine-supervision/engine-sandbox-dossier-banner.component.ts:9\` | KEEP |

\| \`EngineSandboxFlowComponent\` | \`openg7-engine-sandbox-flow\` | \`W/components/engine-supervision/engine-sandbox-flow\.component.ts:24\` | KEEP |

\| \`EngineSandboxPublicationsComponent\` | \`openg7-engine-sandbox-publications\` | \`W/components/engine-supervision/engine-sandbox-publications.component.ts:121\` | KEEP |

\| \`EngineSandboxWebsiteComponent\` | \`openg7-engine-sandbox-website\` | \`W/components/engine-supervision/engine-sandbox-website.component.ts:23\` | KEEP |

\| \`EngineServiceApprovalsComponent\` | \`openg7-engine-service-approvals\` | \`W/components/engine-supervision/engine-service-approvals.component.ts:74\` | KEEP |

\| \`EngineServiceGalleryComponent\` | \`openg7-engine-service-gallery\` | \`W/components/engine-supervision/engine-service-gallery.component.ts:55\` | KEEP |

\| \`EngineServiceReviewComponent\` | \`openg7-engine-service-review\` | \`W/components/engine-supervision/engine-service-review\.component.ts:28\` | KEEP |

\| \`EngineSimulationConfigurationComponent\` | \`openg7-engine-simulation-configuration\` | \`W/components/engine-supervision/engine-simulation-configuration.component.ts:27\` | KEEP |

\| \`EngineSimulationLabComponent\` | \`openg7-engine-simulation-lab\` | \`W/components/engine-supervision/engine-simulation-lab.component.ts:57\` | KEEP |

\| \`EngineSupervisionComponent\` | \`openg7-engine-supervision\` | \`W/components/engine-supervision/engine-supervision.component.ts:15\` | KEEP |

\| \`PublicationContinuumComponent\` | \`openg7-publication-continuum\` | \`W/components/publication-continuum/publication-continuum.component.ts:21\` | KEEP |

\| \`AdminEditorialProgrammePageComponent\` | \`openg7-admin-editorial-programme-page\` | \`W/pages/admin-editorial-programme-page/admin-editorial-programme-page.component.ts:27\` | MERGE |

\| \`AdminEngineRoomPageComponent\` | \`openg7-admin-engine-room-page\` | \`W/pages/admin-engine-room-page/admin-engine-room-page.component.ts:86\` | MERGE |

\| \`AdminPreflightPageComponent\` | \`openg7-admin-preflight-page\` | \`W/pages/admin-preflight-page/admin-preflight-page.component.ts:47\` | MERGE |

\| \`AdminPublicationAutomationPageComponent\` | \`openg7-admin-publication-automation-page\` | \`W/pages/admin-publication-automation-page/admin-publication-automation-page.component.ts:41\` | MERGE |

\| \`AdminPublicationAutomationSettingsComponent\` | \`openg7-admin-publication-automation-settings\` | \`W/pages/admin-publication-automation-page/admin-publication-automation-settings.component.ts:11\` | KEEP |

\| \`PublicationReliabilityPanelComponent\` | \`openg7-publication-reliability-panel\` | \`W/pages/admin-publication-automation-page/publication-reliability-panel.component.ts:18\` | KEEP |

\| \`PublicationSourceQueueComponent\` | \`openg7-publication-source-queue\` | \`W/pages/admin-publication-automation-page/publication-source-queue.component.ts:15\` | KEEP |

\| \`AdminPublicationsWorkspaceComponent\` | \`openg7-admin-publications-page\` | \`W/pages/admin-publications-page/admin-publications-page.component.ts:54\` | REFACTOR |

\| \`AdminPublicationsPageComponent\` | \`openg7-admin-publications-route\` | \`W/pages/admin-publications-page/admin-publications-page.component.ts:374\` | REFACTOR |

\| \`AdminPublicationBatchesPanelComponent\` | \`openg7-admin-publication-batches-panel\` | \`W/pages/admin-publications-page/panels/admin-publication-batches-panel.component.ts:44\` | KEEP |

\| \`AdminPublicationDraftsPanelComponent\` | \`openg7-admin-publication-drafts-panel\` | \`W/pages/admin-publications-page/panels/admin-publication-drafts-panel.component.ts:55\` | KEEP |

\| \`AdminPublicationSeriesComponent\` | \`openg7-admin-publication-series\` | \`W/pages/admin-publications-page/panels/admin-publication-series.component.ts:20\` | KEEP |

\| \`AdminPublicationSlotsPanelComponent\` | \`openg7-admin-publication-slots-panel\` | \`W/pages/admin-publications-page/panels/admin-publication-slots-panel.component.ts:47\` | KEEP |



**### P13 · Configurations**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`AdminBackupsComponent\` | \`openg7-admin-backups\` | \`W/components/admin-backups/admin-backups.component.ts:34\` | KEEP |

\| \`AdminSetupChecklistComponent\` | \`openg7-admin-setup-checklist\` | \`W/pages/admin-setup-page/admin-setup-checklist.component.ts:14\` | KEEP |

\| \`AdminSetupEnvironmentComponent\` | \`openg7-admin-setup-environment\` | \`W/pages/admin-setup-page/admin-setup-environment.component.ts:16\` | KEEP |

\| \`AdminSetupWorkspaceComponent\` | \`openg7-admin-setup-page\` | \`W/pages/admin-setup-page/admin-setup-page.component.ts:53\` | EXTRACT |

\| \`AdminSetupPageComponent\` | \`openg7-admin-setup-route\` | \`W/pages/admin-setup-page/admin-setup-page.component.ts:383\` | EXTRACT |

\| \`AdminSetupReadinessComponent\` | \`openg7-admin-setup-readiness\` | \`W/pages/admin-setup-page/admin-setup-readiness.component.ts:16\` | KEEP |

\| \`AdminSetupRecommendationComponent\` | \`openg7-admin-setup-recommendation\` | \`W/pages/admin-setup-page/admin-setup-recommendation.component.ts:16\` | KEEP |

\| \`AdminSetupServicesComponent\` | \`openg7-admin-setup-services\` | \`W/pages/admin-setup-page/admin-setup-services.component.ts:26\` | KEEP |



**### P01 · Vue d’ensemble**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`AdminCockpitActivityComponent\` | \`openg7-admin-cockpit-activity\` | \`W/components/admin-cockpit/admin-cockpit-activity.component.ts:16\` | KEEP |

\| \`AdminCockpitMetricsComponent\` | \`openg7-admin-cockpit-metrics\` | \`W/components/admin-cockpit/admin-cockpit-metrics.component.ts:19\` | KEEP |

\| \`AdminCockpitStatusComponent\` | \`openg7-admin-cockpit-status\` | \`W/components/admin-cockpit/admin-cockpit-status.component.ts:11\` | KEEP |

\| \`AdminCockpitSystemsComponent\` | \`openg7-admin-cockpit-systems\` | \`W/components/admin-cockpit/admin-cockpit-systems.component.ts:19\` | KEEP |

\| \`AdminCockpitTrendComponent\` | \`openg7-admin-cockpit-trend\` | \`W/components/admin-cockpit/admin-cockpit-trend.component.ts:14\` | KEEP |

\| \`AdminPlatformJourneysComponent\` | \`openg7-admin-platform-journeys\` | \`W/components/admin-cockpit/admin-platform-journeys.component.ts:37\` | KEEP |

\| \`AdminStripeStatusComponent\` | \`openg7-admin-stripe-status\` | \`W/components/admin-cockpit/admin-stripe-status.component.ts:17\` | KEEP |

\| \`AdminSystemCardsComponent\` | \`openg7-admin-system-cards\` | \`W/components/admin-cockpit/admin-system-cards.component.ts:22\` | KEEP |

\| \`AdminDashboardPageComponent\` | \`openg7-admin-dashboard-page\` | \`W/pages/admin-dashboard-page/admin-dashboard-page.component.ts:31\` | REFACTOR |



**### shell · Cadre de navigation**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`BottomCommandDeckComponent\` | \`openg7-bottom-command-deck\` | \`W/components/admin-context-controller/bottom-command-deck.component.ts:4\` | KEEP |

\| \`ContextControllerActionComponent\` | \`button[openg7-context-controller-action]\` | \`W/components/admin-context-controller/context-controller-action.component.ts:17\` | KEEP |

\| \`ContextControllerComponent\` | \`openg7-context-controller\` | \`W/components/admin-context-controller/context-controller.component.ts:19\` | KEEP |

\| \`AdminControllerEditorComponent\` | \`openg7-admin-controller-editor\` | \`W/components/admin-controller/admin-controller-editor.component.ts:35\` | KEEP |

\| \`AdminControllerComponent\` | \`openg7-admin-controller\` | \`W/components/admin-controller/admin-controller.component.ts:36\` | KEEP |

\| \`VirtualControllerComponent\` | \`openg7-virtual-controller\` | \`W/components/admin-controller/virtual-controller.component.ts:28\` | KEEP |

\| \`AdminGuidanceComponent\` | \`openg7-admin-guidance\` | \`W/components/admin-guidance/admin-guidance.component.ts:44\` | KEEP |

\| \`AdminPaymentJourneyComponent\` | \`openg7-admin-payment-journey\` | \`W/components/admin-guidance/admin-payment-journey.component.ts:15\` | KEEP |

\| \`AdminWorkflowGuideComponent\` | \`openg7-admin-workflow-guide\` | \`W/components/admin-guidance/admin-workflow-guide.component.ts:31\` | KEEP |

\| \`AdminGuideComponent\` | \`openg7-admin-guide\` | \`W/components/admin-guide/admin-guide.component.ts:26\` | KEEP |

\| \`AdminInspectorComponent\` | \`openg7-admin-inspector\` | \`W/components/admin-inspector/admin-inspector.component.ts:25\` | KEEP |

\| \`AdminLayoutComponent\` | \`openg7-admin-layout\` | \`W/components/admin-layout/admin-layout.component.ts:38\` | REFACTOR |

\| \`AdminNavComponent\` | \`openg7-admin-nav\` | \`W/components/admin-nav/admin-nav.component.ts:41\` | REFACTOR |

\| \`AdminGlobalSearchComponent\` | \`openg7-admin-global-search\` | \`W/components/admin-search/admin-global-search.component.ts:23\` | KEEP |

\| \`AdminConfirmationComponent\` | \`openg7-admin-confirmation\` | \`W/components/admin-ui/admin-confirmation.component.ts:14\` | EXTRACT |

\| \`AppUpdateComponent\` | \`openg7-app-update\` | \`W/components/app-update/app-update.component.ts:18\` | KEEP |



**### dev · Outils locaux**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`AdminSandboxScenariosComponent\` | \`openg7-admin-sandbox-scenarios\` | \`W/components/admin-controller/admin-sandbox-scenarios.component.ts:14\` | KEEP |

\| \`EngineSandboxFixtureComponent\` | \`openg7-engine-sandbox-fixture\` | \`W/components/engine-supervision/engine-sandbox-fixture.component.ts:37\` | KEEP |

\| \`ApiKeysPageComponent\` | \`openg7-api-keys-page\` | \`W/pages/api-keys-page/api-keys-page.component.ts:30\` | KEEP |

\| \`StripeSetupPageComponent\` | \`openg7-stripe-setup-page\` | \`W/pages/stripe-setup-page/stripe-setup-page.component.ts:36\` | KEEP |

\| \`WebhooksPageComponent\` | \`openg7-webhooks-page\` | \`W/pages/webhooks-page/webhooks-page.component.ts:30\` | KEEP |



**### P11 · Intégrations**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`AdminDestinationSettingsComponent\` | \`openg7-admin-destination-settings\` | \`W/components/admin-destination-settings/admin-destination-settings.component.ts:56\` | KEEP |

\| \`EnginePreflightRuntimeComponent\` | \`openg7-engine-preflight-runtime\` | \`W/components/engine-supervision/engine-preflight-runtime.component.ts:29\` | KEEP |

\| \`AdminDestinationSettingsPageComponent\` | \`openg7-admin-destination-settings-page\` | \`W/pages/admin-destination-settings-page/admin-destination-settings-page.component.ts:15\` | EXTRACT |



**### P06 · Dossiers**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`AdminGoldenPathComponent\` | \`openg7-admin-golden-path\` | \`W/components/admin-golden-path/admin-golden-path.component.ts:18\` | KEEP |

\| \`FundingModerationActionsComponent\` | \`openg7-funding-moderation-actions\` | \`W/components/admin-moderation/funding-moderation-actions.component.ts:35\` | KEEP |

\| \`FundingModerationPanelComponent\` | \`openg7-funding-moderation-panel\` | \`W/components/admin-moderation/funding-moderation-panel.component.ts:36\` | KEEP |

\| \`AdminSponsorshipConsentFormComponent\` | \`openg7-admin-sponsorship-consent-form\` | \`W/components/admin-preflight-examination/admin-sponsorship-consent-form.component.ts:25\` | KEEP |

\| \`AdminFulfilmentReferencesComponent\` | \`openg7-admin-fulfilment-references\` | \`W/components/admin-sponsors/admin-fulfilment-references.component.ts:13\` | KEEP |

\| \`AdminSponsorAuditHistoryComponent\` | \`openg7-admin-sponsor-audit-history\` | \`W/components/admin-sponsors/admin-sponsor-audit-history.component.ts:17\` | KEEP |

\| \`AdminSponsorDecisionActionsComponent\` | \`openg7-admin-sponsor-decision-actions\` | \`W/components/admin-sponsors/admin-sponsor-decision-actions.component.ts:17\` | KEEP |

\| \`AdminSponsorDetailHeaderComponent\` | \`openg7-admin-sponsor-detail-header\` | \`W/components/admin-sponsors/admin-sponsor-detail-header.component.ts:16\` | KEEP |

\| \`AdminSponsorDetailIdentityComponent\` | \`openg7-admin-sponsor-detail-identity\` | \`W/components/admin-sponsors/admin-sponsor-detail-identity.component.ts:43\` | KEEP |

\| \`AdminSponsorDetailMediaComponent\` | \`openg7-admin-sponsor-detail-media\` | \`W/components/admin-sponsors/admin-sponsor-detail-media.component.ts:28\` | KEEP |

\| \`AdminSponsorDetailOverviewComponent\` | \`openg7-admin-sponsor-detail-overview\` | \`W/components/admin-sponsors/admin-sponsor-detail-overview\.component.ts:31\` | KEEP |

\| \`AdminSponsorDetailTabsComponent\` | \`openg7-admin-sponsor-detail-tabs\` | \`W/components/admin-sponsors/admin-sponsor-detail-tabs.component.ts:19\` | KEEP |

\| \`AdminSponsorEditComponent\` | \`openg7-admin-sponsor-edit\` | \`W/components/admin-sponsors/admin-sponsor-edit.component.ts:27\` | KEEP |

\| \`AdminSponsorNoteComponent\` | \`openg7-admin-sponsor-note\` | \`W/components/admin-sponsors/admin-sponsor-note.component.ts:16\` | KEEP |

\| \`AdminSponsorRefundHistoryComponent\` | \`openg7-admin-sponsor-refund-history\` | \`W/components/admin-sponsors/admin-sponsor-refund-history.component.ts:8\` | KEEP |

\| \`AdminSponsorRefundPanelComponent\` | \`openg7-admin-sponsor-refund-panel\` | \`W/components/admin-sponsors/admin-sponsor-refund-panel.component.ts:17\` | KEEP |

\| \`AdminSponsorRejectionPanelComponent\` | \`openg7-admin-sponsor-rejection-panel\` | \`W/components/admin-sponsors/admin-sponsor-rejection-panel.component.ts:15\` | KEEP |

\| \`AdminSponsorsListPanelComponent\` | \`openg7-admin-sponsors-list-panel\` | \`W/components/admin-sponsors/admin-sponsors-list-panel.component.ts:24\` | KEEP |

\| \`AdminSponsorsSummaryComponent\` | \`openg7-admin-sponsors-summary\` | \`W/components/admin-sponsors/admin-sponsors-summary.component.ts:6\` | KEEP |

\| \`AdminSponsorshipAccessComponent\` | \`openg7-admin-sponsorship-access\` | \`W/components/admin-sponsors/admin-sponsorship-access.component.ts:22\` | KEEP |

\| \`AdminSponsorshipAdoptionComponent\` | \`openg7-admin-sponsorship-adoption\` | \`W/components/admin-sponsors/admin-sponsorship-adoption.component.ts:19\` | KEEP |

\| \`AdminSponsorshipCommitmentsComponent\` | \`openg7-admin-sponsorship-commitments\` | \`W/components/admin-sponsors/admin-sponsorship-commitments.component.ts:45\` | KEEP |

\| \`AdminSponsorshipFactsComponent\` | \`openg7-admin-sponsorship-facts\` | \`W/components/admin-sponsors/admin-sponsorship-facts.component.ts:19\` | KEEP |

\| \`AdminSponsorshipGuideComponent\` | \`openg7-admin-sponsorship-guide\` | \`W/components/admin-sponsors/admin-sponsorship-guide.component.ts:41\` | KEEP |

\| \`AdminSponsorshipHistoricalAuditComponent\` | \`openg7-admin-sponsorship-historical-audit\` | \`W/components/admin-sponsors/admin-sponsorship-historical-audit.component.ts:37\` | KEEP |

\| \`AdminSponsorshipInterventionsComponent\` | \`openg7-admin-sponsorship-interventions\` | \`W/components/admin-sponsors/admin-sponsorship-interventions.component.ts:33\` | KEEP |

\| \`AdminSponsorshipNextStepComponent\` | \`openg7-admin-sponsorship-next-step\` | \`W/components/admin-sponsors/admin-sponsorship-next-step.component.ts:45\` | KEEP |

\| \`AdminSponsorshipProgressComponent\` | \`openg7-admin-sponsorship-progress\` | \`W/components/admin-sponsors/admin-sponsorship-progress.component.ts:39\` | KEEP |

\| \`AdminSponsorshipTimingComponent\` | \`openg7-admin-sponsorship-timing\` | \`W/components/admin-sponsors/admin-sponsorship-timing.component.ts:21\` | KEEP |

\| \`AdminSponsorsFiltersComponent\` | \`openg7-admin-sponsors-filters\` | \`W/components/admin-sponsors/list-filters/admin-sponsors-filters.component.ts:19\` | KEEP |

\| \`AdminSponsorsPaginationComponent\` | \`openg7-admin-sponsors-pagination\` | \`W/components/admin-sponsors/list-results/admin-sponsors-pagination.component.ts:10\` | KEEP |

\| \`AdminSponsorsResultsComponent\` | \`openg7-admin-sponsors-results\` | \`W/components/admin-sponsors/list-results/admin-sponsors-results.component.ts:15\` | KEEP |

\| \`MediaReviewAnalysisComponent\` | \`details[openg7-media-review-analysis]\` | \`W/components/media-review/media-review-analysis.component.ts:17\` | KEEP |

\| \`MediaReviewApproveAllPanelComponent\` | \`openg7-media-review-approve-all-panel\` | \`W/components/media-review/media-review-approve-all-panel.component.ts:20\` | KEEP |

\| \`MediaReviewCarouselComponent\` | \`openg7-media-review-carousel\` | \`W/components/media-review/media-review-carousel.component.ts:21\` | KEEP |

\| \`MediaReviewCommandsComponent\` | \`openg7-media-review-commands\` | \`W/components/media-review/media-review-commands.component.ts:40\` | KEEP |

\| \`MediaReviewHistoryComponent\` | \`details[openg7-media-review-history]\` | \`W/components/media-review/media-review-history.component.ts:6\` | KEEP |

\| \`MediaReviewThumbnailComponent\` | \`openg7-media-review-thumbnail\` | \`W/components/media-review/media-review-thumbnail.component.ts:17\` | KEEP |

\| \`MediaReviewWorkspaceComponent\` | \`openg7-media-review-workspace\` | \`W/components/media-review/media-review-workspace.component.ts:71\` | KEEP |

\| \`AdminSponsorMediaPreferenceComponent\` | \`openg7-admin-sponsor-media-preference\` | \`W/components/sponsor-media-usage/admin-sponsor-media-preference.component.ts:26\` | KEEP |

\| \`SponsorMediaUsageEditorComponent\` | \`openg7-sponsor-media-usage-editor\` | \`W/components/sponsor-media-usage/sponsor-media-usage-editor.component.ts:35\` | KEEP |

\| \`SponsorPresentationCardComponent\` | \`openg7-sponsor-presentation-card\` | \`W/components/sponsor-presentation-card/sponsor-presentation-card.component.ts:25\` | KEEP |

\| \`AdminSponsorsWorkspaceComponent\` | \`openg7-admin-sponsors-page\` | \`W/pages/admin-sponsors-page/admin-sponsors-page.component.ts:126\` | MERGE |

\| \`AdminSponsorsPageComponent\` | \`openg7-admin-sponsors-route\` | \`W/pages/admin-sponsors-page/admin-sponsors-page.component.ts:1428\` | MERGE |

\| \`AdminSponsorsQualityPageComponent\` | \`openg7-admin-sponsors-quality-page\` | \`W/pages/admin-sponsors-quality-page/admin-sponsors-quality-page.component.ts:17\` | MERGE |



**### P12 · Sécurité**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`AdminIdentitySetupComponent\` | \`openg7-admin-identity-setup\` | \`W/components/admin-identity-setup/admin-identity-setup.component.ts:26\` | KEEP |

\| \`AdminAccessAccountsComponent\` | \`openg7-admin-access-accounts\` | \`W/pages/admin-access-page/admin-access-accounts.component.ts:13\` | KEEP |

\| \`AdminAccessEditorComponent\` | \`openg7-admin-access-editor\` | \`W/pages/admin-access-page/admin-access-editor.component.ts:16\` | KEEP |

\| \`AdminAccessPageComponent\` | \`openg7-admin-access-page\` | \`W/pages/admin-access-page/admin-access-page.component.ts:28\` | REFACTOR |

\| \`AdminAccessSessionsComponent\` | \`openg7-admin-access-sessions\` | \`W/pages/admin-access-page/admin-access-sessions.component.ts:23\` | KEEP |

\| \`AdminIdentitySetupPageComponent\` | \`openg7-admin-identity-setup-page\` | \`W/pages/admin-identity-setup-page/admin-identity-setup-page.component.ts:9\` | KEEP |

\| \`AdminLoginPageComponent\` | \`openg7-admin-login-page\` | \`W/pages/admin-login-page/admin-login-page.component.ts:15\` | KEEP |



**### design-system · Système visuel**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`PilotAppearanceComponent\` | \`openg7-pilot-appearance\` | \`W/components/admin-pilotage/pilot-appearance.component.ts:15\` | KEEP |

\| \`AdminBadgeComponent\` | \`openg7-admin-badge\` | \`W/components/admin-ui/admin-badge.component.ts:5\` | MOVE |

\| \`AdminDrawerComponent\` | \`openg7-admin-drawer\` | \`W/components/admin-ui/admin-drawer.component.ts:20\` | MOVE |

\| \`AdminIconComponent\` | \`openg7-admin-icon\` | \`W/components/admin-ui/admin-icon.component.ts:71\` | MOVE |

\| \`AdminMetricCardComponent\` | \`openg7-admin-metric-card\` | \`W/components/admin-ui/admin-metric-card.component.ts:9\` | MOVE |

\| \`AdminStatusLightComponent\` | \`openg7-status-light\` | \`W/components/admin-ui/admin-status-light.component.ts:14\` | MOVE |

\| \`EngineMotorComponent\` | \`openg7-engine-motor\` | \`W/components/admin-ui/engine-motor.component.ts:24\` | REVIEW |



**### P07 · Factures & Prestations**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`AdminStripeBackfillComponent\` | \`openg7-admin-stripe-backfill\` | \`W/components/admin-stripe-backfill/admin-stripe-backfill.component.ts:30\` | KEEP |

\| \`AdminContributionsDetailComponent\` | \`openg7-admin-contributions-detail\` | \`W/pages/admin-contributions-page/admin-contributions-detail.component.ts:18\` | KEEP |

\| \`AdminContributionsExportComponent\` | \`openg7-admin-contributions-export\` | \`W/pages/admin-contributions-page/admin-contributions-export.component.ts:5\` | KEEP |

\| \`AdminContributionsFiltersComponent\` | \`openg7-admin-contributions-filters\` | \`W/pages/admin-contributions-page/admin-contributions-filters.component.ts:15\` | KEEP |

\| \`AdminContributionsListComponent\` | \`openg7-admin-contributions-list\` | \`W/pages/admin-contributions-page/admin-contributions-list.component.ts:14\` | KEEP |

\| \`AdminContributionsPageComponent\` | \`openg7-admin-contributions-page\` | \`W/pages/admin-contributions-page/admin-contributions-page.component.ts:44\` | MERGE |

\| \`AdminContributionsSummaryComponent\` | \`openg7-admin-contributions-summary\` | \`W/pages/admin-contributions-page/admin-contributions-summary.component.ts:6\` | KEEP |

\| \`AdminExpenseCardComponent\` | \`openg7-admin-expense-card\` | \`W/pages/admin-expenses-page/admin-expense-card.component.ts:24\` | KEEP |

\| \`AdminExpenseCreateComponent\` | \`openg7-admin-expense-create\` | \`W/pages/admin-expenses-page/admin-expense-create.component.ts:17\` | KEEP |

\| \`AdminExpenseFiltersComponent\` | \`openg7-admin-expense-filters\` | \`W/pages/admin-expenses-page/admin-expense-filters.component.ts:18\` | KEEP |

\| \`AdminExpenseFormFieldsComponent\` | \`openg7-admin-expense-form-fields\` | \`W/pages/admin-expenses-page/admin-expense-form-fields.component.ts:22\` | KEEP |

\| \`AdminExpensesPageComponent\` | \`openg7-admin-expenses-page\` | \`W/pages/admin-expenses-page/admin-expenses-page.component.ts:42\` | MERGE |

\| \`AdminDocumentDeliveryComponent\` | \`openg7-admin-document-delivery\` | \`W/pages/admin-invoices-page/admin-document-delivery.component.ts:17\` | KEEP |

\| \`AdminDocumentEmailStatusComponent\` | \`openg7-admin-document-email-status\` | \`W/pages/admin-invoices-page/admin-document-email-status.component.ts:10\` | KEEP |

\| \`AdminInvoiceDetailComponent\` | \`openg7-admin-invoice-detail\` | \`W/pages/admin-invoices-page/admin-invoice-detail.component.ts:25\` | KEEP |

\| \`AdminInvoiceListComponent\` | \`openg7-admin-invoice-list\` | \`W/pages/admin-invoices-page/admin-invoice-list.component.ts:15\` | KEEP |

\| \`AdminInvoicesPageComponent\` | \`openg7-admin-invoices-page\` | \`W/pages/admin-invoices-page/admin-invoices-page.component.ts:40\` | MERGE |



**### public · Parcours publics hors cible**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`BoutiqueProductCardComponent\` | \`openg7-boutique-product-card\` | \`W/components/boutique-product-card/boutique-product-card.component.ts:14\` | KEEP |

\| \`ContributionActivityComponent\` | \`openg7-contribution-activity\` | \`W/components/contribution-activity/contribution-activity.component.ts:17\` | KEEP |

\| \`FundingCheckoutNoticeComponent\` | \`openg7-funding-checkout-notice\` | \`W/components/funding-checkout-notice/funding-checkout-notice.component.ts:17\` | KEEP |

\| \`FundingContributionFormComponent\` | \`openg7-funding-contribution-form\` | \`W/components/funding-contribution-form/funding-contribution-form.component.ts:47\` | KEEP |

\| \`FundingFinanceSummaryComponent\` | \`openg7-funding-finance-summary\` | \`W/components/funding-finance-summary/funding-finance-summary.component.ts:15\` | KEEP |

\| \`FundingHeaderComponent\` | \`openg7-funding-header\` | \`W/components/funding-header/funding-header.component.ts:20\` | KEEP |

\| \`LanguageToggleComponent\` | \`openg7-language-toggle\` | \`W/components/language-toggle/language-toggle.component.ts:14\` | KEEP |

\| \`SiteMusicComponent\` | \`openg7-site-music\` | \`W/components/site-music/site-music.component.ts:12\` | KEEP |

\| \`SponsorshipAccessRecoveryComponent\` | \`openg7-sponsorship-access-recovery\` | \`W/components/sponsorship-followup/sponsorship-access-recovery.component.ts:17\` | KEEP |

\| \`SponsorshipFollowupFormComponent\` | \`openg7-sponsorship-followup-form\` | \`W/components/sponsorship-followup/sponsorship-followup-form.component.ts:65\` | KEEP |

\| \`SponsorLibraryComponent\` | \`openg7-sponsor-library\` | \`W/components/sponsorship-followup/sponsorship-followup-library.component.ts:15\` | KEEP |

\| \`SponsorshipFollowupMediaComponent\` | \`openg7-sponsorship-followup-media\` | \`W/components/sponsorship-followup/sponsorship-followup-media.component.ts:37\` | KEEP |

\| \`SponsorshipOrganizationComponent\` | \`openg7-sponsorship-organization\` | \`W/components/sponsorship-followup/sponsorship-followup-organization.component.ts:23\` | KEEP |

\| \`SponsorshipFollowupStatusComponent\` | \`openg7-sponsorship-followup-status\` | \`W/components/sponsorship-followup/sponsorship-followup-status.component.ts:21\` | KEEP |

\| \`SponsorshipModerationFollowupComponent\` | \`openg7-sponsorship-moderation-followup\` | \`W/components/sponsorship-followup/sponsorship-moderation-followup.component.ts:25\` | KEEP |

\| \`SponsorshipOfferSummaryComponent\` | \`openg7-sponsorship-offer-summary\` | \`W/components/sponsorship-offer-summary/sponsorship-offer-summary.component.ts:15\` | KEEP |

\| \`ApiKeyCardsComponent\` | \`openg7-api-key-cards\` | \`W/pages/api-keys-page/api-key-cards.component.ts:12\` | KEEP |

\| \`ApiKeyCommandsComponent\` | \`openg7-api-key-commands\` | \`W/pages/api-keys-page/api-key-commands.component.ts:12\` | KEEP |

\| \`ApiKeyPermissionsComponent\` | \`openg7-api-key-permissions\` | \`W/pages/api-keys-page/api-key-permissions.component.ts:7\` | KEEP |

\| \`ApiKeyRotationComponent\` | \`openg7-api-key-rotation\` | \`W/pages/api-keys-page/api-key-rotation.component.ts:7\` | KEEP |

\| \`BoutiquePageComponent\` | \`openg7-boutique-page\` | \`W/pages/boutique-page/boutique-page.component.ts:34\` | KEEP |

\| \`BuildersPageComponent\` | \`openg7-builders-page\` | \`W/pages/builders-page/builders-page.component.ts:27\` | KEEP |

\| \`FundingPageComponent\` | \`openg7-funding-page\` | \`W/pages/funding-page/funding-page.component.ts:44\` | KEEP |

\| \`FundingProgressPageComponent\` | \`openg7-funding-progress-page\` | \`W/pages/funding-progress-page/funding-progress-page.component.ts:30\` | KEEP |

\| \`MusicPageComponent\` | \`openg7-music-page\` | \`W/pages/music-page/music-page.component.ts:21\` | KEEP |

\| \`NotFoundPageComponent\` | \`openg7-not-found-page\` | \`W/pages/not-found-page/not-found-page.component.ts:16\` | KEEP |

\| \`SponsorsPageComponent\` | \`openg7-sponsors-page\` | \`W/pages/sponsors-page/sponsors-page.component.ts:35\` | KEEP |

\| \`SponsorshipFollowupPageComponent\` | \`openg7-sponsorship-followup-page\` | \`W/pages/sponsorship-followup-page/sponsorship-followup-page.component.ts:33\` | KEEP |

\| \`StripeSetupAccountPanelsComponent\` | \`openg7-stripe-setup-account-panels\` | \`W/pages/stripe-setup-page/stripe-setup-account-panels.component.ts:14\` | KEEP |

\| \`StripeSetupDiagnosticPanelsComponent\` | \`openg7-stripe-setup-diagnostic-panels\` | \`W/pages/stripe-setup-page/stripe-setup-diagnostic-panels.component.ts:15\` | KEEP |

\| \`StripeSetupProgressComponent\` | \`openg7-stripe-setup-progress\` | \`W/pages/stripe-setup-page/stripe-setup-progress.component.ts:6\` | KEEP |

\| \`StripeSetupStepsComponent\` | \`openg7-stripe-setup-steps\` | \`W/pages/stripe-setup-page/stripe-setup-steps.component.ts:11\` | KEEP |

\| \`WebhooksCommandsPanelComponent\` | \`openg7-webhooks-commands-panel\` | \`W/pages/webhooks-page/webhooks-commands-panel.component.ts:11\` | KEEP |

\| \`WebhooksDiagnosticsPanelComponent\` | \`openg7-webhooks-diagnostics-panel\` | \`W/pages/webhooks-page/webhooks-diagnostics-panel.component.ts:11\` | KEEP |

\| \`WebhooksEndpointPanelComponent\` | \`openg7-webhooks-endpoint-panel\` | \`W/pages/webhooks-page/webhooks-endpoint-panel.component.ts:10\` | KEEP |

\| \`WebhooksEventCatalogComponent\` | \`openg7-webhooks-event-catalog\` | \`W/pages/webhooks-page/webhooks-event-catalog.component.ts:6\` | KEEP |

\| \`WebhooksStatusComponent\` | \`openg7-webhooks-status\` | \`W/pages/webhooks-page/webhooks-status.component.ts:12\` | KEEP |



**### P21 · Transparence financière**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`FundingTransparencyAllocationsComponent\` | \`openg7-funding-transparency-allocations\` | \`W/components/funding-transparency-allocations/funding-transparency-allocations.component.ts:13\` | KEEP |

\| \`FundingTransparencyRegistryComponent\` | \`openg7-funding-transparency-registry\` | \`W/components/funding-transparency-registry/funding-transparency-registry.component.ts:22\` | KEEP |

\| \`FundingTransparencyReportsComponent\` | \`openg7-funding-transparency-reports\` | \`W/components/funding-transparency-reports/funding-transparency-reports.component.ts:12\` | KEEP |

\| \`FundingTransparencyPageComponent\` | \`openg7-funding-transparency-page\` | \`W/pages/funding-transparency-page/funding-transparency-page.component.ts:28\` | KEEP |



**### P10 · Audit**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`AdminAuditWorkspaceComponent\` | \`openg7-admin-audit-page\` | \`W/pages/admin-audit-page/admin-audit-page.component.ts:28\` | KEEP |

\| \`AdminAuditPageComponent\` | \`openg7-admin-audit-route\` | \`W/pages/admin-audit-page/admin-audit-page.component.ts:183\` | KEEP |



**### P08 · Courriels**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`AdminEmailQueueFiltersComponent\` | \`openg7-admin-email-queue-filters\` | \`W/pages/admin-email-queue-page/admin-email-queue-filters.component.ts:13\` | KEEP |

\| \`AdminEmailQueueMessagesComponent\` | \`openg7-admin-email-queue-messages\` | \`W/pages/admin-email-queue-page/admin-email-queue-messages.component.ts:20\` | KEEP |

\| \`AdminEmailQueueWorkspaceComponent\` | \`openg7-admin-email-queue-page\` | \`W/pages/admin-email-queue-page/admin-email-queue-page.component.ts:36\` | KEEP |

\| \`AdminEmailQueuePageComponent\` | \`openg7-admin-email-queue-route\` | \`W/pages/admin-email-queue-page/admin-email-queue-page.component.ts:265\` | KEEP |

\| \`AdminEmailQueueSummaryComponent\` | \`openg7-admin-email-queue-summary\` | \`W/pages/admin-email-queue-page/admin-email-queue-summary.component.ts:6\` | KEEP |



**### P05 · Rapports**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`AdminTransparencyAllocationsComponent\` | \`openg7-admin-transparency-allocations\` | \`W/pages/admin-transparency-page/admin-transparency-allocations.component.ts:12\` | KEEP |

\| \`AdminTransparencyPageComponent\` | \`openg7-admin-transparency-page\` | \`W/pages/admin-transparency-page/admin-transparency-page.component.ts:27\` | MERGE |

\| \`AdminTransparencySnapshotComponent\` | \`openg7-admin-transparency-snapshot\` | \`W/pages/admin-transparency-page/admin-transparency-snapshot.component.ts:11\` | KEEP |

\| \`AdminTransparencySummaryComponent\` | \`openg7-admin-transparency-summary\` | \`W/pages/admin-transparency-page/admin-transparency-summary.component.ts:8\` | KEEP |



**### P20 · À propos d’OpenG7**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`EcosystemPageComponent\` | \`openg7-ecosystem-page\` | \`W/pages/ecosystem-page/ecosystem-page.component.ts:46\` | REVIEW |

\| \`FundingAboutPageComponent\` | \`openg7-funding-about-page\` | \`W/pages/funding-about-page/funding-about-page.component.ts:24\` | REVIEW |



**### P18 · Aide & documentation**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`SupportPageComponent\` | \`openg7-support-page\` | \`W/pages/support-page/support-page.component.ts:29\` | KEEP |



**### P22 · Conditions d’utilisation**



\<!-- prettier-ignore -->

\| Déclaration | Sélecteur | Fichier | Action |

\| --- | --- | --- | --- |

\| \`UsageRefundPolicyPageComponent\` | \`openg7-usage-refund-policy-page\` | \`W/pages/usage-refund-policy-page/usage-refund-policy-page.component.ts:29\` | REVIEW |



**## Déclarations CSS**



Les 568 déclarations de propriétés personnalisées sont localisées par fichier, nom, ligne et sélecteur dans \`css\`. Une même propriété peut avoir plusieurs portées. Les noms sont dédupliqués par fichier ci-dessous.



\<!-- prettier-ignore -->

\| Fichier | Déclarations | Noms |

\| --- | --- | --- |

\| \`W/activity-hub/activity-hub-workspace.component.css\` | 5 | \`--og7-admin-bg\` \`--og7-admin-panel\` \`--og7-admin-border\` \`--og7-admin-text\` \`--og7-admin-muted\` |

\| \`W/components/admin-cockpit/admin-platform-journeys.component.css\` | 15 | \`--journey-color\` \`--journey-lamp-color\` \`--journey-lamp-ink\` |

\| \`W/components/admin-context-controller/context-controller-action.component.css\` | 4 | \`--controller-action-color\` |

\| \`W/components/admin-context-controller/context-controller.component.css\` | 3 | \`--context-controller-icon-size\` \`--context-controller-button-radius\` |

\| \`W/components/admin-destination-settings/admin-destination-settings.component.css\` | 6 | \`--motor-width\` \`--motor-height\` \`--connection-gold\` \`--connection-cyan\` |

\| \`W/components/admin-layout/admin-layout.component.css\` | 78 | \`--admin-content-max-width\` \`--admin-guidance-inline-end\` \`--admin-guidance-reserved-width\` \`--admin-guidance-bottom\` \`--admin-guidance-max-height\` \`--og7-admin-bg\` \`--og7-admin-panel\` \`--og7-admin-raised\` \`--og7-admin-sidebar\` \`--og7-admin-text\` \`--og7-admin-muted\` \`--og7-admin-border\` \`--og7-admin-focus\` \`--og7-admin-gold\` \`--admin-bg\` \`--admin-panel\` \`--admin-panel-raised\` \`--admin-hover\` \`--admin-selected\` \`--admin-sidebar\` \`--admin-text\` \`--admin-muted\` \`--admin-border\` \`--admin-control-border\` \`--admin-accent\` \`--admin-focus\` \`--admin-subtle\` \`--og7-admin-selected\` \`--og7-admin-subtle\` \`--og7-admin-accent\` \`--og7-admin-primary\` \`--og7-admin-on-primary\` \`--admin-guidance-margin\` \`--admin-guidance-inline-margin\` \`--controller-deck-height\` \`--controller-rail-width\` \`--controller-workspace-column\` \`--controller-content-min-height\` \`--controller-corner-size\` \`--controller-material\` \`--controller-material-raised\` \`--controller-rim\` \`--context-controller-surface-padding\` \`--context-controller-surface-border\` \`--context-controller-surface-radius\` \`--context-controller-surface-background\` \`--context-controller-surface-shadow\` \`--context-controller-own-rim-opacity\` \`--context-controller-heading-display\` \`--context-controller-toggle-display\` \`--context-controller-actions-display\` \`--context-controller-collapsed-actions-display\` \`--admin-context-controller-width\` \`--admin-nav-viewport-height\` \`--context-controller-footer-direction\` \`--context-controller-collapsed-shortcuts-display\` \`--context-controller-classic-navigation-display\` |

\| \`W/components/admin-pilotage/pilot-appearance.component.css\` | 12 | \`--mini-bg\` \`--mini-panel\` \`--mini-line\` \`--mini-accent\` |

\| \`W/components/admin-preflight-desk/admin-preflight-desk.component.css\` | 8 | \`--desk-blue\` \`--desk-yellow\` \`--desk-violet\` \`--desk-green\` \`--metric-ink\` |

\| \`W/components/admin-preflight-examination/preflight-service-preview\.component.css\` | 5 | \`--surface-panel\` \`--text-main\` \`--text-soft\` \`--color-primary\` \`--border-color\` |

\| \`W/components/admin-preparation/admin-preparation-receipt.component.css\` | 1 | \`--receipt-paper\` |

\| \`W/components/admin-preparation/preparation-pilot.component.css\` | 14 | \`--context-controller-disabled-reason-display\` \`--context-controller-icon-size\` \`--context-controller-surface-padding\` \`--context-controller-surface-radius\` \`--context-controller-actions-display\` \`--context-controller-button-radius\` \`--context-controller-heading-display\` \`--context-controller-toggle-display\` \`--context-controller-surface-border\` \`--context-controller-surface-background\` \`--context-controller-surface-shadow\` \`--context-controller-own-rim-opacity\` |

\| \`W/components/admin-publications/publication-delivery-drawer.component.css\` | 2 | \`--og7-admin-primary\` \`--og7-admin-on-primary\` |

\| \`W/components/admin-sponsors/admin-publication-chain.component.css\` | 7 | \`--line\` \`--muted\` \`--cyan\` \`--gap\` \`--lane\` \`--motor-height\` |

\| \`W/components/admin-sponsors/admin-sponsor-decision-approval.css\` | 2 | \`--approval-mint\` \`--approval-gold\` |

\| \`W/components/admin-sponsors/admin-sponsor-detail-header.component.css\` | 3 | \`--review-accent\` |

\| \`W/components/admin-sponsors/admin-sponsor-detail-identity.component.css\` | 1 | \`--identity-marker-size\` |

\| \`W/components/admin-ui/admin-history.css\` | 3 | \`--history-marker\` |

\| \`W/components/admin-ui/admin-status-light.component.css\` | 8 | \`--lens-color\` |

\| \`W/components/admin-ui/admin-theme.css\` | 34 | \`--admin-bg\` \`--admin-sidebar\` \`--admin-panel\` \`--admin-panel-raised\` \`--admin-subtle\` \`--admin-border\` \`--admin-text\` \`--admin-muted\` \`--admin-gold\` \`--admin-focus\` \`--admin-accent\` \`--admin-selected\` \`--admin-success\` \`--admin-success-bg\` \`--admin-warning\` \`--admin-warning-bg\` \`--admin-danger\` \`--admin-danger-bg\` \`--admin-control-border\` \`--admin-hover\` \`--admin-page-gutter\` \`--admin-section-gap\` \`--admin-card-gap\` \`--admin-card-padding\` \`--admin-radius-card\` \`--admin-radius-control\` \`--admin-shadow\` \`--admin-shadow-raised\` \`--admin-motion-duration\` \`--admin-motion-easing\` \`--admin-success-border\` \`--admin-warning-border\` \`--admin-danger-border\` |

\| \`W/components/admin-ui/engine-motor.component.css\` | 20 | \`--motor-architecture\` \`--motor-energy\` \`--motor-intensity\` \`--motor-duration\` \`--motor-diagnostic\` \`--lens-color\` |

\| \`W/components/app-update/app-update.component.css\` | 5 | \`--update-panel\` \`--update-border\` \`--update-text\` \`--update-muted\` \`--update-gold\` |

\| \`W/components/boutique-product-card/boutique-product-card.component.css\` | 9 | \`--universe-accent\` \`--universe-ink\` \`--universe-foil\` |

\| \`W/components/engine-configuration-ring/engine-configuration-ring.component.css\` | 8 | \`--lamp\` |

\| \`W/components/engine-supervision/engine-calendar-ai.component.css\` | 4 | \`--motor-height\` \`--motor-width\` |

\| \`W/components/engine-supervision/engine-collective-plans.component.css\` | 10 | \`--cyan\` \`--green\` \`--edge\` \`--gold\` \`--tone\` \`--motor-width\` \`--motor-height\` |

\| \`W/components/engine-supervision/engine-next-action-console.component.css\` | 14 | \`--intervention-accent\` \`--motor-width\` \`--motor-height\` \`--motor-light\` \`--motor-shadow\` |

\| \`W/components/engine-supervision/engine-preflight-connector.component.css\` | 3 | \`--indicator-color\` |

\| \`W/components/engine-supervision/engine-preflight-diagnostics.component.css\` | 24 | \`--connector-light\` \`--connector-halo\` \`--connector-ring\` \`--relay-architecture\` \`--relay-signal\` \`--relay-signal-glow\` \`--circuit-light\` |

\| \`W/components/engine-supervision/engine-sandbox-decision.component.css\` | 5 | \`--admin-panel\` \`--admin-muted\` \`--admin-border\` \`--admin-text\` \`--admin-surface\` |

\| \`W/components/engine-supervision/engine-sandbox-flow\.component.css\` | 10 | \`--inset\` \`--accent\` \`--tint\` |

\| \`W/components/engine-supervision/engine-service-approvals.component.css\` | 1 | \`--glow\` |

\| \`W/components/engine-supervision/engine-simulation-configuration.component.css\` | 10 | \`--motor-width\` \`--motor-height\` \`--surface-raised\` \`--surface-panel\` \`--border-color\` \`--text-main\` |

\| \`W/components/engine-supervision/engine-simulation-lab.component.css\` | 14 | \`--simulation-cyan\` \`--simulation-gold\` \`--simulation-green\` \`--simulation-border\` \`--step-color\` |

\| \`W/components/funding-contribution-form/funding-contribution-form.component.css\` | 2 | \`--shine-edge\` \`--shine-center\` |

\| \`W/components/publication-continuum/publication-continuum.component.css\` | 9 | \`--sea\` \`--soft\` \`--rail\` \`--gap\` \`--accent\` |

\| \`W/pages/admin-campaigns-page/admin-campaigns-page.component.css\` | 2 | \`--og7-admin-primary\` \`--og7-admin-on-primary\` |

\| \`W/pages/admin-engine-room-page/admin-engine-room-page.component.css\` | 14 | \`--room-text\` \`--room-muted\` \`--room-cyan\` \`--room-amber\` \`--motor-height\` \`--motor-width\` |

\| \`W/pages/admin-identity-setup-page/admin-identity-setup-page.component.css\` | 17 | \`--og7-admin-bg\` \`--og7-admin-sidebar\` \`--og7-admin-panel\` \`--og7-admin-raised\` \`--og7-admin-subtle\` \`--og7-admin-border\` \`--og7-admin-text\` \`--og7-admin-muted\` \`--og7-admin-gold\` \`--og7-admin-primary\` \`--og7-admin-on-primary\` \`--og7-admin-accent\` \`--og7-admin-focus\` \`--og7-admin-selected\` \`--og7-admin-success\` \`--og7-admin-warning\` \`--og7-admin-danger\` |

\| \`W/pages/admin-pilotage-page/admin-pilotage-page.component.css\` | 10 | \`--pilot-spacing\` \`--pilot-preview-height\` \`--pilot-queue-height\` \`--domain-color\` \`--stat-color\` |

\| \`W/pages/admin-setup-page/admin-setup-readiness.component.css\` | 1 | \`--admin-system-cards-columns\` |

\| \`W/pages/funding-page/funding-page.component.css\` | 6 | \`--color-primary\` \`--vision-blue\` \`--text-main\` \`--text-soft\` \`--border-color\` \`--color-gold\` |

\| \`W/pages/funding-progress-page/funding-progress-page.component.css\` | 1 | \`--hero-accent\` |

\| \`W/pages/public-editorial.css\` | 5 | \`--ink\` \`--night\` \`--brass\` \`--rule\` \`--gutter\` |

\| \`W/pages/sponsorship-followup-page/sponsorship-followup-page.component.css\` | 5 | \`--surface-page\` \`--text-main\` \`--text-soft\` \`--color-primary\` \`--card-border\` |

\| \`W/service-delivery/dossier-media-preview\.component.css\` | 2 | \`--dossier-media-pan\` \`--dossier-media-zoom\` |

\| \`W/service-delivery/service-demo-list.component.css\` | 2 | \`--dossier-media-pan\` \`--dossier-media-zoom\` |

\| \`W/service-delivery/service-demo.css\` | 6 | \`--pg-bg\` \`--pg-surface\` \`--pg-text\` \`--pg-muted\` \`--pg-border\` \`--pg-primary\` |

\| \`V/styles.css\` | 16 | \`--surface-page\` \`--surface-panel\` \`--surface-subtle\` \`--surface-raised\` \`--text-main\` \`--text-soft\` \`--border-color\` \`--color-primary\` \`--on-primary\` \`--color-gold\` \`--color-accent\` \`--color-success\` \`--color-warning\` \`--color-danger\` \`--surface-shadow\` \`--gold-400\` |

\| \`V/styles/admin-appearance.css\` | 72 | \`--og7-admin-bg\` \`--og7-admin-sidebar\` \`--og7-admin-panel\` \`--og7-admin-raised\` \`--og7-admin-subtle\` \`--og7-admin-border\` \`--og7-admin-text\` \`--og7-admin-muted\` \`--og7-admin-gold\` \`--og7-admin-primary\` \`--og7-admin-on-primary\` \`--og7-admin-accent\` \`--og7-admin-focus\` \`--og7-admin-selected\` \`--og7-admin-success\` \`--og7-admin-success-bg\` \`--og7-admin-warning\` \`--og7-admin-warning-bg\` \`--og7-admin-danger\` \`--og7-admin-danger-bg\` \`--og7-admin-purple\` \`--og7-admin-orange\` \`--og7-admin-color-scheme\` \`--pilot-spacing\` \`--pilot-preview-height\` \`--pilot-queue-height\` |

\| \`V/styles/admin-type-tokens.css\` | 18 | \`--admin-font-family\` \`--admin-heading-font-family\` \`--admin-body-size\` \`--admin-body-leading\` \`--admin-caption-size\` \`--admin-secondary-size\` \`--admin-navigation-size\` \`--admin-control-height\` \`--admin-title-size\` \`--admin-title-weight\` \`--admin-title-leading\` \`--admin-section-size\` \`--admin-section-weight\` \`--admin-section-leading\` \`--admin-subheading-size\` \`--admin-control-weight\` \`--admin-label-weight\` \`--admin-emphasis-weight\` |

\| \`V/styles/tailwind.css\` | 32 | \`--font-admin-body\` \`--font-admin-heading\` \`--color-admin-panel\` \`--color-admin-raised\` \`--color-admin-border\` \`--color-admin-text\` \`--color-admin-muted\` \`--color-admin-gold\` \`--color-admin-accent\` \`--color-admin-selected\` \`--color-admin-control-border\` \`--color-admin-hover\` \`--color-admin-success\` \`--color-admin-success-bg\` \`--color-admin-success-border\` \`--color-admin-warning\` \`--color-admin-warning-bg\` \`--color-admin-warning-border\` \`--color-admin-danger\` \`--color-admin-danger-bg\` \`--color-admin-danger-border\` \`--text-admin-caption\` \`--text-admin-navigation\` \`--spacing-admin-control\` \`--spacing-admin-card\` \`--spacing-admin-section\` \`--spacing-admin-card-gap\` \`--spacing-admin-page\` \`--spacing-admin-badge-x\` \`--radius-admin-sm\` \`--radius-admin-control\` \`--radius-admin-card\` |



**## Catalogues de traduction**



Le suffixe \`fr-CA.json\` a son pendant \`en.json\` dans le même répertoire. Les chemins de feuilles communs et exclusifs figurent dans \`translations\`.



\<!-- prettier-ignore -->

\| Catalogue de départ | Communes | FR seul | EN seul |

\| --- | --- | --- | --- |

\| \`W/activity-hub/i18n/activity-hub-briefing.fr-CA.json\` | 30 | 0 | 0 |

\| \`W/activity-hub/i18n/activity-hub-experience.fr-CA.json\` | 32 | 0 | 0 |

\| \`W/activity-hub/i18n/activity-hub-journal.fr-CA.json\` | 77 | 0 | 0 |

\| \`W/activity-hub/i18n/activity-hub.fr-CA.json\` | 177 | 0 | 0 |

\| \`W/service-delivery/i18n/service-demo-detail.fr-CA.json\` | 229 | 0 | 0 |

\| \`W/service-delivery/i18n/service-demo-editor.fr-CA.json\` | 82 | 0 | 0 |

\| \`W/service-delivery/i18n/service-demo-help.fr-CA.json\` | 33 | 0 | 0 |

\| \`W/service-delivery/i18n/service-demo-list.fr-CA.json\` | 10 | 0 | 0 |

\| \`W/service-delivery/i18n/service-demo-navigation.fr-CA.json\` | 10 | 0 | 0 |

\| \`W/service-delivery/i18n/service-demo-preview\.fr-CA.json\` | 10 | 0 | 0 |

\| \`W/service-delivery/i18n/service-demo.fr-CA.json\` | 119 | 0 | 0 |

\| \`V/assets/i18n/admin-automatic.fr-CA.json\` | 493 | 0 | 0 |

\| \`V/assets/i18n/admin-base.fr-CA.json\` | 3859 | 0 | 4 |

\| \`V/assets/i18n/admin-campaigns.fr-CA.json\` | 127 | 0 | 0 |

\| \`V/assets/i18n/admin-controller.fr-CA.json\` | 71 | 0 | 0 |

\| \`V/assets/i18n/admin-dossier-assistance.fr-CA.json\` | 3 | 0 | 0 |

\| \`V/assets/i18n/admin-engine-room.fr-CA.json\` | 1081 | 0 | 0 |

\| \`V/assets/i18n/admin-finance.fr-CA.json\` | 10 | 0 | 0 |

\| \`V/assets/i18n/admin-financial-safety.fr-CA.json\` | 29 | 0 | 0 |

\| \`V/assets/i18n/admin-flow-measurement.fr-CA.json\` | 56 | 0 | 0 |

\| \`V/assets/i18n/admin-golden-path.fr-CA.json\` | 132 | 0 | 0 |

\| \`V/assets/i18n/admin-history.fr-CA.json\` | 52 | 0 | 0 |

\| \`V/assets/i18n/admin-media-review\.fr-CA.json\` | 425 | 0 | 0 |

\| \`V/assets/i18n/admin-operational-queue.fr-CA.json\` | 29 | 0 | 0 |

\| \`V/assets/i18n/admin-platform-journeys.fr-CA.json\` | 64 | 0 | 0 |

\| \`V/assets/i18n/admin-preflight-desk.fr-CA.json\` | 91 | 0 | 0 |

\| \`V/assets/i18n/admin-preflight-examination.fr-CA.json\` | 292 | 0 | 0 |

\| \`V/assets/i18n/admin-preflight-work-session.fr-CA.json\` | 79 | 0 | 0 |

\| \`V/assets/i18n/admin-preflight.fr-CA.json\` | 143 | 0 | 0 |

\| \`V/assets/i18n/admin-preparation-assistance.fr-CA.json\` | 160 | 0 | 0 |

\| \`V/assets/i18n/admin-preparation-plan.fr-CA.json\` | 18 | 0 | 0 |

\| \`V/assets/i18n/admin-publication-chain.fr-CA.json\` | 110 | 0 | 0 |

\| \`V/assets/i18n/admin-publication-decision.fr-CA.json\` | 22 | 0 | 0 |

\| \`V/assets/i18n/admin-publication-monitor.fr-CA.json\` | 269 | 0 | 0 |

\| \`V/assets/i18n/admin-publication-schedule.fr-CA.json\` | 100 | 0 | 0 |

\| \`V/assets/i18n/admin-publication-workshop.fr-CA.json\` | 103 | 0 | 0 |

\| \`V/assets/i18n/admin-sponsor-overview\.fr-CA.json\` | 59 | 0 | 0 |

\| \`V/assets/i18n/admin-sponsor-profile.fr-CA.json\` | 39 | 0 | 0 |

\| \`V/assets/i18n/admin-sponsors-cleanup.fr-CA.json\` | 72 | 0 | 0 |

\| \`V/assets/i18n/admin-sponsors-publication-cleanup.fr-CA.json\` | 37 | 0 | 0 |

\| \`V/assets/i18n/admin-sponsors-quality.fr-CA.json\` | 59 | 0 | 0 |

\| \`V/assets/i18n/admin-workflow-guide.fr-CA.json\` | 107 | 0 | 0 |

\| \`V/assets/i18n/app-update.fr-CA.json\` | 5 | 0 | 0 |

\| \`V/assets/i18n/fr-CA.json\` | 1414 | 0 | 0 |

\| \`V/assets/i18n/funding-followup-journey.fr-CA.json\` | 82 | 0 | 0 |
