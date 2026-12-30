**# Écarts, contradictions et arbitrages**



Révision \`f18d82c0130b\`, identique à celle de l’audit. [Préfixes]\(README.md). P0 indique un impact potentiel sur les droits, les engagements ou la fiabilité financière. Les risques ne sont pas des incidents observés.



**## Décisions à obtenir avant transfert**



\| Priorité | Fait et confrontation avec la cible                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Risque et arbitrage recommandé                                                                                                                                                                  |

\| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |

\| P0       | L’audit \`3 relie Prestations au registre financier. \`R/admin.routes.ts:197–210\`fournit un store propre à la Console.\`W/components/admin-nav/admin-nav.component.ts:282–294\` rattache déjà campaigns et attention au pilotage.                                                                                                                                                                                                                                                                                                                                                                                                            | Conserver la décision dans P04. P07 expose pièces et preuves avec lien ciblé. Valider le libellé « Registres financiers » pour inclure contributions, dépenses et allocations.                  |

\| P0       | La formule « l’opérateur traite les publications » du [runbook]\(../../operations/admin-pilotage.md#autorité-droits-et-reçus) dépend de l’entrée. \`A/admin-identity/policy.ts:4–74,141–153\` permet le POST pilotage à operator. Le POST direct publication-automation reste owner. Les actions project sont de nouveau contrôlées dans \`A/admin-pilotage/receipts.ts:95–105\`.                                                                                                                                                                                                                                                             | Maintenir ces seuils distincts. Décider si l’asymétrie est intentionnelle avant toute unification. Vérifier le refus depuis chaque commande, y compris après navigation depuis P07.             |

\| P0       | Publication est encore un espace de travail. \`A/admin-publication-batches.http.ts:436–450,479–492\` et \`A/admin-publication-slots.http.ts:530–544\` conservent trois POST de publication qui rendent 409 après contrôle. \`A/legacy-sponsorship-details.http.ts:23–38\` renvoie 410.                                                                                                                                                                                                                                                                                                                                                         | Ne pas ressusciter ces mutations en recréant des boutons. Préserver les refus et le lien vers l’autorisation exacte. Valider P07 pour l’historique, P03 pour l’édition et P04 pour la décision. |

\| P0       | L’audit \`5 sépare réservation et autorisation. \`A/preflight/workshop-routes.ts:193–211\`et\`A/preflight/calendar-confirmation.ts:392–411\`prévoient aussi un digest de diffusion sandbox explicitement demandé.\`A/sponsorship-fulfilment/evidence.ts:19–32\` exclut le mode simulé de la preuve sociale.                                                                                                                                                                                                                                                                                                                                     | Conserver cette exception bornée, la distinguer du live et tester un refus sans capacité sandbox. La réservation seule ne suffit jamais.                                                        |

\| P1       | Le menu à trois groupes contredit la navigation à quatre groupes encore décrite dans [l’ADR]\(../../decisions/2026-12-27-admin-pilotage.md#navigation-cible). L’ADR cite Accès et sessions. La liste de 14 liens n’a pas de lien Access autonome. \`R/admin.routes.ts:108–118\` le maintient. Le pied de la navigation affiche un lien pour le propriétaire identifié (W/components/admin-nav/admin-nav.component.ts:165–176). Le panneau identité intégré à Configuration offre aussi un lien (W/pages/admin-setup-page/admin-setup-page.component.html:158 et W/components/admin-identity-setup/admin-identity-setup.component.html:222). | Faire approuver la modification de l’ADR et l’accès de groupe à P09. Maintenir le diagnostic OIDC et les liens historiques, y compris l’accès depuis Configuration.                             |

\| P1       | L’audit \`3 mentionne filtres et pagination de l’audit. \`W/pages/admin-audit-page/admin-audit-page.component.ts:54–89\`pagine localement par 20.\`A/admin-audit.http.ts:39–54\`accepte entryId et\`A/fund-admin-audit.repository.ts:129–145\` limite la requête à 100.                                                                                                                                                                                                                                                                                                                                                                         | Présenter la portée exacte. Une recherche exhaustive sur toute la rétention demanderait un contrat supplémentaire à valider.                                                                    |

\| P1       | \`A/admin-assistant/config.ts:12–45\` prévoit disabled ou mock. \`A/sponsor-media-analysis/cohere.ts:8–33\` prouve un autre adaptateur. \`A/preflight/calendar-options.ts:30–68\` borne les options et peut refuser faute de place.                                                                                                                                                                                                                                                                                                                                                                                                            | Afficher séparément disponibilité, type de fournisseur, fraîcheur et portée. Aucune promesse de chatbot actif ni de quatre choix systématiques.                                                 |

\| P2       | L’audit \`7 suggère une fusion des Royaumes, le prompt la réserve à une confirmation. \`W/services/pilot-appearance.service.ts:10–36\`ne connaît que trois palettes. Les contenus autonomes P22 à P24 ne sont pas établis dans\`R/app.routes.ts\`.                                                                                                                                                                                                                                                                                                                                                                                            | Conserver Graphite et les politiques acceptées. Arbitrer les noms, le nombre de thèmes et le contenu juridique. Valider indépendamment la délégation du compte à l’IdP.                         |



**## Doublons et propriété**



**\*\*Constat financier.\*\*** \`calculateCurrentAvailableEstimate\` est identique dans \`A/fund-transparency-summary.repository.ts:106–112\` et \`A/stripe-transparency/projection.ts:25–31\`. Les deux soustraient les remboursements du net et arrondissent la projection à deux décimales. Les virements ne sont pas déduits comme dépenses. Ce constat porte sur la projection. Il ne permet pas de conclure sur toutes les écritures comptables. Avant extraction, vérifier unités, devise et arrondis avec \`T/integration/payout-transparency.integration.mjs\` et \`T/funding-transparency-calculation.test.mjs\`.



**\*\*Constat technique.\*\*** Les fonctions \`check\` de \`A/admin-automatic-runs.service.ts:38–44\` et \`A/admin-preparation.service.ts:43–49\` sont identiques et lancent \`AdminAutomaticRunError\`. Évaluer une fonction commune uniquement si le contrat d’erreur reste partagé. La comparaison portait sur les fonctions de premier niveau d’au moins six lignes des applications, espaces retirés. Les similitudes sémantiques nécessitent une revue distincte.



**\*\*Chevauchements déduits.\*\*** Le cockpit et Configuration présentent des informations système, la page Assistant et le guide offrent des entrées contextuelles, le moteur et publications exposent les mêmes livraisons. Les lectures \`A/admin-insights.http.ts:205–244\`, \`A/admin-setup.http.ts:36–45\` et \`A/http-composition/admin-engine-room-composition.ts:89–105\` ont des filtres différents. Mutualiser les vues en conservant les contrôles et la provenance des mesures. Aucun doublon de transaction démontré.



**## Couplage et orphelins**



\- Le [graphe]\(DEPENDENCY-GRAPH.md) isole **\*\*17 fichiers API\*\*** dans une composante statique. Le passage incluant types et lazy donne quatre groupes de 40, 2, 2 et 2. Les relations retour typées concernent notamment offres et bénéfices, session et clé d’identité, ainsi que deux composants sandbox. Extraire les dépendances de validation avant de fractionner les façades de persistance.

\- En cibles locales distinctes de DEPENDS_ON, \`F84fc456336\` (page commanditaires) en compte 70, \`A/http-composition/admin-handlers.ts\` 62, \`A/main.ts\` 60 et la page pilotage 40. Les deux racines API assemblent volontairement des ports. Pour la page commanditaires, isoler d’abord les présentations de fiche. \`F1b1c008929\` (façade admin) a 135 sources entrantes distinctes, tests inclus. Conserver un adaptateur pendant l’extraction.

\- Sur 13 entrées TS sans import entrant hors tests, \`W/models/admin-sponsorship-publication-navigation.ts:17–69\` et \`W/models/funding-visual.utils.ts:1–14\` méritent une revue. Les tests \`T/admin-campaigns-navigation.test.mjs:8\`, \`T/admin-sponsorship-publication-navigation.test.mjs:8\` et \`T/funding-visuals.test.mjs:11\` les utilisent. Les points de démarrage, CLI et exports publics demandent un contrôle indépendant. Aucune suppression recommandée.

\- \`packages/funding-ui/src/index.ts:1–8\` reste un export de tokens sans import Web direct identifié. Quatre clés anglaises supplémentaires et les responsabilités de la confirmation sont détaillées dans le [relevé visuel]\(DESIGN-SYSTEM-MAPPING.md).



**## Limites et preuves manquantes**



Les associations par nom, les appels par injection, les gabarits dynamiques, l’accès via réexports et les scénarios avec doublures sont des sources d’incertitude. La présence d’un test et un scénario proposé ne suffisent pas à établir une lacune absolue. Les 268 fichiers non attribués sont dans la section review de la [matrice]\(MIGRATION-MATRIX.md). Les questions ouvertes portent aussi sur la fréquentation des anciennes URL, les droits réellement configurés, la parité du rendu et les capacités IdP disponibles. Aucun journal d’usage ou environnement externe consulté.



**## Fonctions non reliées à un client**



**\*\*14 couples HTTP sur 227\*\*** restent sans rapprochement de chemin Web dans ce relevé. Les 213 rapprochements incluent les chemins à méthodes multiples et ne prouvent pas 213 appels distincts. Le détail par opération, notamment les lignes de déclaration, est dans le [registre]\(SECURITY-MAPPING.md).



\- \`GET /health\`, \`GET /admin/auth/callback\` et \`POST /stripe/webhook\` sont respectivement une sonde, un retour d’identité et un appel fournisseur. Les deux ressources publiques de média et logo peuvent être chargées par URL. \`POST /sponsorship-details\` est retiré.

\- Les huit autres méritent une revue des consommateurs. Il s’agit de \`POST /admin/automatic-runs/prepare-bounded\` (\`A/admin-automatic-runs.http.ts:194–201\`), \`GET /admin/preflight/status\` (\`A/preflight/routes.ts:32–46\`) et des GET de modération assistance, metrics, adoption-preview, retention-preview, remote-removals et charter-preview (\`A/moderation/admin-http.ts:65–77,115–182\`). Vérifier accès par autres outils et tests avant tout retrait.

\- À l’inverse, \`W/services/funding-admin-publications.client.ts:421–426,541–546,588–593\` et \`W/services/funding-admin.service.ts:1005–1058\` portent toujours les méthodes de publication des lots et créneaux renvoyant 409. Aucun autre appel nominal trouvé dans \`V/\`. Conserver le refus serveur et examiner ces wrappers au lot 8.
