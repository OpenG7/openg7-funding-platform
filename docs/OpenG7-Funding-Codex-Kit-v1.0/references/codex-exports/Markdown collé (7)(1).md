**# Graphe de connaissances**



Instantané \`f18d82c0130b\`. [Format des données et préfixes]\(README.md). Les schémas présentent une sélection des relations du [graphe JSON]\(architecture-mapping.json). Une flèche de composition décrit une dépendance de source. Les vues métier regroupent plusieurs appels et ne représentent pas une transaction unique.



**## Parcours de lecture protégée**



\`\`\`mermaid

flowchart LR

  R["adminRoutes"] -->|canMatch| G["adminSessionRequired"]

  G -->|restoreSession| F["FundingAdminService"]

  R -->|lazy| P["AdminCampaignsPageComponent"]

  R -->|provideStore| S["adminCampaignsFeature"]

  P --> C["AdminCampaignsStore"]

  C --> S

  F --> H["FundingAdminCampaignsClient"]

  H -->|GET| A["/admin/campaigns"]

  I["ensureAdminAccess"] -->|contrôle| A

  A --> L["campaigns.list"]

\`\`\`



Repères dans \`R/admin.routes.ts:32–47,197–210\`, \`W/services/admin-campaigns-store.service.ts:30–72\`, \`W/services/funding-admin.service.ts:263–267\`, \`W/services/funding-admin-campaigns.client.ts:12–38\` et \`A/admin-campaigns.http.ts:33–53\`. Le contrôle de session Web et le contrôle API couvrent deux étapes.



**## Paiement, production et preuve**



\`\`\`mermaid

flowchart TD

  Pay["Checkout"] -->|redirection| Browser["Retour informatif"]

  Stripe["Événement Stripe"] --> Check["Signature, périmètre et déduplication"]

  Check --> Facts["Faits de paiement confirmés"]

  Facts --> Bill["Pièces financières admissibles"]

  Facts --> Terms["Offre et obligations de commandite"]

  Terms --> Prep["Préparation et propositions"]

  Prep --> Slot["Calendrier et réservation"]

  Slot -.->|à examiner| Human["Décision versionnée"]

  Human -->|approbation exacte| Worker["Claim et revalidation"]

  Worker --> Provider["Fournisseur"]

  Provider --> Obs["Observation indépendante"]

  Obs --> Done["Finalisation"]

  Obs -->|incertitude| Reconcile["Réconciliation"]

  Done -->|lot live admissible| Proof["Preuve de l’obligation"]

  Terms --> Web["Visibilité Web séparée"]

  Web -->|observation et durée| Proof

\`\`\`



Repères détaillés dans [J01 à J14]\(BUSINESS-JOURNEYS.md). Les branches sont conditionnelles. \`A/stripe-webhook.service.ts:67–119\`, \`A/preflight/calendar-confirmation.ts:392–411\`, \`A/publication-automation/commands.ts:374–555\`, \`A/publication-automation/delivery-execution.ts:32–86\` et \`A/sponsorship-fulfilment/evidence.ts:19–50\` séparent les autorités.



**## Cycle statique à examiner**



\`\`\`mermaid

flowchart LR

  V["business-helpers/request-validation.ts"] -->|import L12| F["fund-contributions.repository.ts"]

  F -->|réexport L13| W["contributions-write.repository.ts"]

  W -->|import L7| C["sponsorship-commitments.repository.ts"]

  C -->|réexport L2| R["sponsorship-commitments/repository.ts"]

  R -->|import L11| V

\`\`\`



Toutes les sources de ce cycle sont sous \`A/\`. \`isValidUuid\` referme la boucle. L’autre extrémité importe des listes autorisées via la façade des contributions. Évaluer leur import depuis le module propriétaire ou un contrat public sans persistance. Vérifier les dépendances après chaque extraction. La présence d’un cycle ne démontre aucune panne d’initialisation.



**## Sémantique des relations**



\| Type        | Nombre | Preuve et prudence d’emploi                                                                                                                                                                                                                                   |

\| ----------- | -----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |

\| DEPENDS_ON  |  9 498 | Import ou réexport résolu, type, chargement différé, vue, import CSS ou chemin de source explicite de test. Les cibles de dist sont ramenées aux sources.                                                                                                     |

\| CALLS       |  5 471 | Identifiant appelé ou construit correspondant à un import nommé. Le nom exporté peut être réexporté. Les appels multiples identiques sur une ligne sont comptés séparément. Pas de résolution exhaustive du masquage lexical, des méthodes ou de l’injection. |

\| EXPOSES     |    329 | Déclaration Angular ou branche du gestionnaire HTTP, redirection et refus inclus.                                                                                                                                                                             |

\| IMPLEMENTS  |    101 | Classe de composant associée à une feuille Angular. La redirection ne possède pas de composant propre.                                                                                                                                                        |

\| PROTECTS    |    209 | 24 patrons sous session et 185 couples soumis à la politique OIDC. Les contrôles complémentaires sont dans le [registre]\(SECURITY-MAPPING.md).                                                                                                                |

\| CONSUMES    |    195 | Chemin littéral, début de chaîne interpolée ou composition par suffixe examinée dans un transport Web. Pour plusieurs méthodes, la cible est le fichier serveur. Vérifier l’appel et les suffixes dynamiques.                                                 |

\| TESTS       |  3 371 | Indice d’import, chemin cité, ou association documentaire à un parcours. Relire les assertions et les doubles.                                                                                                                                                |

\| DUPLICATES  |      2 | Déclarations identiques après retrait des espaces, nom et lignes des deux implémentations.                                                                                                                                                                    |

\| OWNS        |  3 126 | Propriétaire documentaire proposé. Le dernier champ explicite la base de la déduction. Les fichiers non attribués sont exclus.                                                                                                                                |

\| MIGRATES_TO |  3 455 | Affectations de fichiers, patrons UI et opérations HTTP. Une destination de consultation ne déplace pas le serveur.                                                                                                                                           |

\| PRESERVES   |    102 | Engagement proposé de compatibilité des URL. Aucune parité future déjà démontrée.                                                                                                                                                                             |

\| REPLACES    |      1 | Succession du suivi privé et du contrat retiré, \`A/legacy-sponsorship-details.http.ts:33–38\` et \`A/sponsorship-followup.http.ts:308–315\`. Pas d’interchangeabilité des données.                                                                               |



**\*\*Calcul.\*\*** Composantes fortement connexes de Tarjan sur les fichiers résolus. Le premier passage retient imports et réexports statiques non explicitement typés. Le second inclut types et lazy. Les templates, textes cités et appels HTTP ne constituent pas des imports TS. Une boucle du second passage seule n’établit aucun cycle d’exécution.



**## Composantes fortement connexes**



Les lignes de départ de chaque import figurent dans le graphe JSON. Les groupes ci-dessous contiennent tous les membres, sans présumer du chemin le plus court.



**### \`static\`**



**\*\*Groupe 1\*\*** (17)



\- \`A/sponsorship-fulfilment/website-evidence.ts\` → \`import:7 A/sponsorship-commitments.repository.ts\`, \`import:22 A/sponsorship-fulfilment/evidence-write.ts\`

\- \`A/sponsorship-fulfilment/evidence-write.ts\` → \`import:5 A/sponsorship-commitments.repository.ts\`

\- \`A/sponsorship-fulfilment/evidence.ts\` → \`import:8 A/sponsorship-fulfilment/obligations.ts\`, \`import:12 A/sponsorship-fulfilment/evidence-write.ts\`, \`export:14 A/sponsorship-fulfilment/website-evidence.ts\`

\- \`A/sponsorship-fulfilment/obligations.ts\` → \`import:10 A/sponsorship-commitments.repository.ts\`

\- \`A/sponsorship-fulfilment.repository.ts\` → \`export:2 A/sponsorship-fulfilment/obligations.ts\`, \`export:9 A/sponsorship-fulfilment/evidence.ts\`, \`export:14 A/sponsorship-fulfilment/website-evidence.ts\`

\- \`A/sponsorship-followup.repository.ts\` → \`import:21 A/sponsorship-fulfilment.repository.ts\`, \`import:22 A/sponsorship-commitments.repository.ts\`

\- \`A/sponsorship-decisions.repository.ts\` → \`import:14 A/sponsorship-commitments.repository.ts\`

\- \`A/sponsor-media/persistence-write.ts\` → \`import:23 A/business-helpers/request-validation.ts\`

\- \`A/sponsor-media.repository.ts\` → \`export:18 A/sponsor-media/persistence-write.ts\`

\- \`A/public-sponsorships.repository.ts\` → \`import:17 A/sponsor-media.repository.ts\`

\- \`A/sponsorship-admin-read.repository.ts\` → \`import:28 A/sponsorship-commitments.repository.ts\`

\- \`A/sponsorship-commitments/notifications.ts\` → \`import:3 A/business-helpers/request-validation.ts\`

\- \`A/sponsorship-commitments/repository.ts\` → \`import:11 A/business-helpers/request-validation.ts\`

\- \`A/sponsorship-commitments.repository.ts\` → \`export:2 A/sponsorship-commitments/repository.ts\`, \`export:7 A/sponsorship-commitments/notifications.ts\`

\- \`A/contributions-write.repository.ts\` → \`import:7 A/sponsorship-commitments.repository.ts\`

\- \`A/fund-contributions.repository.ts\` → \`export:13 A/contributions-write.repository.ts\`, \`export:41 A/sponsorship-admin-read.repository.ts\`, \`export:55 A/public-sponsorships.repository.ts\`, \`export:56 A/sponsorship-decisions.repository.ts\`, \`export:73 A/sponsorship-followup.repository.ts\`

\- \`A/business-helpers/request-validation.ts\` → \`import:12 A/fund-contributions.repository.ts\`



**### \`includingTypesAndLazy\`**



**\*\*Groupe 1\*\*** (2)



\- \`C/sponsorship-offers.ts\` → \`import:3 C/sponsorship-benefits.ts\`

\- \`C/sponsorship-benefits.ts\` → \`type:4 C/sponsorship-offers.ts\`



**\*\*Groupe 2\*\*** (40)



\- \`A/sponsorship-fulfilment/website-evidence.ts\` → \`import:7 A/sponsorship-commitments.repository.ts\`, \`import:22 A/sponsorship-fulfilment/evidence-write.ts\`

\- \`A/sponsorship-fulfilment/evidence-write.ts\` → \`import:5 A/sponsorship-commitments.repository.ts\`

\- \`A/publication-automation/continuum.ts\` → \`import:7 A/publication-automation/preparation-sources.ts\`

\- \`A/publication-automation/account-reservations.ts\` → \`import:1 A/publication-automation/continuum.ts\`, \`import:2 A/publication-automation/context.ts\`, \`type:4 A/publication-automation/sources.ts\`

\- \`A/sponsorship-fulfilment/evidence.ts\` → \`import:4 A/publication-automation/account-reservations.ts\`, \`type:6 A/publication-automation/context.ts\`, \`import:8 A/sponsorship-fulfilment/obligations.ts\`, \`import:12 A/sponsorship-fulfilment/evidence-write.ts\`, \`export:14 A/sponsorship-fulfilment/website-evidence.ts\`

\- \`A/publication-automation/context.ts\` → \`type:16 A/publication-automation/media.ts\`, \`import:17 A/publication-automation/sandbox-publication.ts\`, \`type:18 A/publication-automation/visuals.ts\`, \`type:19 A/publication-automation/sources.ts\`

\- \`A/publication-automation/preparation-sources.ts\` → \`import:17 A/publication-automation/context.ts\`, \`import:19 A/publication-automation/sandbox-publication.ts\`, \`type:20 A/publication-automation/sources.ts\`

\- \`A/publication-automation/media.ts\` → \`type:20 A/publication-automation/sources.ts\`, \`type:21 A/publication-automation/visuals.ts\`

\- \`A/sponsor-media/usage-persistence.ts\` → \`import:19 A/sponsor-media/persistence-mappers.ts\`

\- \`A/sponsor-media-usage.repository.ts\` → \`export:1 A/sponsor-media/usage-persistence.ts\`

\- \`A/publication-automation/visuals.ts\` → \`import:12 A/sponsor-media-usage.repository.ts\`, \`import:17 A/publication-automation/sandbox-publication.ts\`, \`import:18 A/publication-automation/media.ts\`, \`type:23 A/publication-automation/sources.ts\`

\- \`A/publication-automation/sandbox-publication.ts\` → \`type:12 A/publication-automation/visuals.ts\`

\- \`A/publication-automation/sources.ts\` → \`import:18 A/publication-automation/sandbox-publication.ts\`, \`import:19 A/publication-automation/preparation-sources.ts\`, \`export:31 A/publication-automation/preparation-sources.ts\`

\- \`A/sponsorship-fulfilment/obligations.ts\` → \`import:10 A/sponsorship-commitments.repository.ts\`, \`import:11 A/moderation/repository.ts\`, \`type:14 A/publication-automation/sources.ts\`

\- \`A/sponsorship-fulfilment.repository.ts\` → \`export:2 A/sponsorship-fulfilment/obligations.ts\`, \`export:9 A/sponsorship-fulfilment/evidence.ts\`, \`export:14 A/sponsorship-fulfilment/website-evidence.ts\`

\- \`A/sponsorship-followup.repository.ts\` → \`import:21 A/sponsorship-fulfilment.repository.ts\`, \`import:22 A/sponsorship-commitments.repository.ts\`

\- \`A/sponsorship-decisions.repository.ts\` → \`import:14 A/sponsorship-commitments.repository.ts\`, \`import:19 A/moderation-legacy.ts\`, \`import:26 A/moderation/repository.ts\`

\- \`A/moderation/independent-review\.ts\` → \`import:11 A/moderation/notifications.ts\`

\- \`A/moderation/notifications.ts\` → \`import:5 A/services/email/email-queue.service.ts\`

\- \`A/moderation/decision-commands.ts\` → \`import:23 A/moderation/notifications.ts\`

\- \`A/moderation/repository.ts\` → \`export:7 A/moderation/decision-commands.ts\`, \`export:8 A/moderation/independent-review\.ts\`

\- \`A/moderation-legacy.ts\` → \`import:8 A/moderation/repository.ts\`

\- \`A/sponsor-media/persistence-write.ts\` → \`import:16 A/moderation-legacy.ts\`, \`import:23 A/business-helpers/request-validation.ts\`, \`import:38 A/sponsor-media/persistence-mappers.ts\`

\- \`A/sponsorship-review-policy.ts\` → \`type:1 A/fund-contributions.repository.ts\`

\- \`A/sponsor-media/persistence-mappers.ts\` → \`import:4 A/sponsorship-review-policy.ts\`

\- \`A/sponsor-media/persistence-read.ts\` → \`import:15 A/sponsor-media/persistence-mappers.ts\`

\- \`A/sponsor-media.repository.ts\` → \`export:10 A/sponsor-media/persistence-read.ts\`, \`export:18 A/sponsor-media/persistence-write.ts\`

\- \`A/public-sponsorships.repository.ts\` → \`import:17 A/sponsor-media.repository.ts\`

\- \`A/sponsorship-admin-read.repository.ts\` → \`import:28 A/sponsorship-commitments.repository.ts\`

\- \`A/sponsorship-documents/invoices.backfill.ts\` → \`import:11 A/sponsorship-documents/invoices.write.ts\`

\- \`A/sponsorship-documents/invoices.write.ts\` → \`import:7 A/sponsorship-commitments.repository.ts\`

\- \`A/sponsorship-invoices.repository.ts\` → \`export:11 A/sponsorship-documents/invoices.write.ts\`, \`export:12 A/sponsorship-documents/invoices.backfill.ts\`

\- \`A/services/email/email-notification.types.ts\` → \`type:6 A/sponsorship-invoices.repository.ts\`, \`type:10 A/fund-contributions.repository.ts\`

\- \`A/services/email/email-queue.service.ts\` → \`type:22 A/services/email/email-notification.types.ts\`

\- \`A/sponsorship-commitments/notifications.ts\` → \`import:3 A/business-helpers/request-validation.ts\`, \`import:5 A/services/email/email-queue.service.ts\`

\- \`A/sponsorship-commitments/repository.ts\` → \`import:11 A/business-helpers/request-validation.ts\`

\- \`A/sponsorship-commitments.repository.ts\` → \`export:2 A/sponsorship-commitments/repository.ts\`, \`export:7 A/sponsorship-commitments/notifications.ts\`, \`type:8 A/sponsorship-commitments/notifications.ts\`

\- \`A/contributions-write.repository.ts\` → \`import:7 A/sponsorship-commitments.repository.ts\`

\- \`A/fund-contributions.repository.ts\` → \`export:13 A/contributions-write.repository.ts\`, \`type:18 A/contributions-write.repository.ts\`, \`export:41 A/sponsorship-admin-read.repository.ts\`, \`type:49 A/sponsorship-admin-read.repository.ts\`, \`export:55 A/public-sponsorships.repository.ts\`, \`export:56 A/sponsorship-decisions.repository.ts\`, \`type:63 A/sponsorship-decisions.repository.ts\`, \`export:73 A/sponsorship-followup.repository.ts\`, \`type:78 A/sponsorship-followup.repository.ts\`

\- \`A/business-helpers/request-validation.ts\` → \`import:12 A/fund-contributions.repository.ts\`



**\*\*Groupe 3\*\*** (2)



\- \`W/services/funding-admin-identity-key.ts\` → \`type:1 W/services/funding-admin-session.ts\`

\- \`W/services/funding-admin-session.ts\` → \`import:4 W/services/funding-admin-identity-key.ts\`



**\*\*Groupe 4\*\*** (2)



\- \`W/components/engine-supervision/engine-sandbox-publications.component.ts\` → \`import:74 W/components/engine-supervision/engine-sandbox-decision.component.ts\`

\- \`W/components/engine-supervision/engine-sandbox-decision.component.ts\` → \`type:43 W/components/engine-supervision/engine-sandbox-publications.component.ts\`



**## Aucun import entrant hors tests détecté**



Un point de démarrage peut être lancé par un manifeste, un conteneur ou un serveur. Cette sélection est un point de départ pour la revue.



\<!-- prettier-ignore -->

\| Fichier | Repère | Tests directs |

\| --- | --- | --- |

\| \`A/database-backup/health.ts\` | \`pool\@6\` | — |

\| \`A/database-backup/worker.ts\` | \`runBackupWorker\@143-284\` | \`T/identity/admin-backup-request-journey.spec.ts\`, \`T/integration/database-backup.integration.mjs\` |

\| \`A/email-test.cli.ts\` | \`runEmailTestCli\@44-95\` | \`T/email-smtp.test.mjs\` |

\| \`A/main.ts\` | \`adminHandlers\@474-524\` | — |

\| \`A/preflight-health.ts\` | \`checkPreflightWorkerHealth\@7-29\` | — |

\| \`A/preflight-worker.ts\` | \`runWorker\@76-148\` | \`T/integration/preflight-connector.integration.mjs\`, \`T/preflight-worker-diagnostics.test.mjs\`, \`T/publication-workshop.test.mjs\` |

\| \`A/private-data-backfill.cli.ts\` | \`run\@8-69\` | — |

\| \`A/stripe-backfill.cli.ts\` | \`parseArgs\@93-275\` | \`T/playwright/historical-payment-recovery-acceptance.spec.ts\` |

\| \`W/models/admin-sponsorship-publication-navigation.ts\` | \`publicationJourneySelection\@17-43\` | \`T/admin-campaigns-navigation.test.mjs\`, \`T/admin-sponsorship-publication-navigation.test.mjs\` |

\| \`W/models/funding-visual.utils.ts\` | \`computeGlowIntensity\@4-7\` | \`T/funding-visuals.test.mjs\` |

\| \`V/main.server.ts\` | \`bootstrap\@9-10\` | — |

\| \`V/main.ts\` | \`module\` | — |

\| \`packages/funding-ui/src/index.ts\` | \`fundingDesignTokens\@1-8\` | — |
