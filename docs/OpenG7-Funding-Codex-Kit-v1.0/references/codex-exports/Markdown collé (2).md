**# Autorisations et responsabilités**



Lecture statique à \`f18d82c0130b\`. [Préfixes]\(README.md) et [parcours]\(BUSINESS-JOURNEYS.md). Le tableau donne le seuil de rôle **\*\*nécessaire pour atteindre la branche\*\***, dans le mode OIDC. Même au-dessus de ce seuil, une opération peut être refusée par son domaine. Les entrées \`409\` et \`410\` restent des refus. Aucune session n’a été créée.



**## Chaîne de décision**



1\. \`R/admin.routes.ts:32–77\` restaure la session et protège la sortie. \`W/components/admin-nav/admin-nav.component.ts:302–361\` masque notamment Qualité et Configuration selon \`ownerOnly\`. La visibilité dans Angular ne donne aucun droit serveur.

2\. \`A/http-composition/dispatcher.ts:88–112\` distingue configuration d’authentification, résolution OIDC et handlers. \`A/admin-identity/oidc.ts:106–210\` vérifie le retour OIDC avec état et challenge, puis l’assurance MFA selon politique, avec chemin local distinct. \`A/admin-identity/http.ts:26\` pose HttpOnly, SameSite=Lax et Secure selon contexte. \`safeAdminReturnPath\` limite le retour au périmètre fundraiser (\`A/admin-identity/policy.ts:155–162\`).

3\. \`AdminIdentityService.permits\` (\`A/admin-identity.ts:105–116\`) contrôle identité, origine hors GET et rôle. \`adminRoleAllows\` (\`A/admin-identity/policy.ts:74–153\`) normalise le préfixe. Les seuils ont été établis en évaluant localement cette fonction pure pour les trois rôles avec des chemins synthétiques, puis en examinant les restrictions de gestionnaires. Ce calcul ne simule ni requête réseau ni état de session.

4\. \`A/admin-authorization.ts:52–128\` distingue absence d’authentification (401), accès refusé (403) et indisponibilité (503). \`ensureAdminAccess\` ajoute la condition PostgreSQL à \`ensureAdminAuthorization\`. Certains chemins spéciaux répondent directement, notamment \`/admin/access\` dans \`A/admin-identity.ts:149–200\`.

5\. En mode token, \`A/admin-session.http.ts:40–93\` échange le secret configuré hors production contre une session limitée. \`A/admin-identity.ts:125–148\` refuse cet échange en mode OIDC et contrôle l’origine de la déconnexion. La grille nominative ci-dessous ne s’applique pas telle quelle au mode token.



**## Capacités et exceptions**



\| Surface et action                                                    | reader | operator     | owner | Restriction à conserver                                                                                                                                           |

\| -------------------------------------------------------------------- | ------ | ------------ | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |

\| P01, P02, shell · recherche, interrogation, marqueur de présentation | oui    | oui          | oui   | Trois POST explicitement admis, \`policy.ts:141–153\`                                                                                                               |

\| P02 · préparer avec l’Assistant                                      | non    | oui          | oui   | \`operatorActions\` inclut prepare. Provider distinct du droit.                                                                                                     |

\| P04 · demander une commande                                          | non    | oui          | oui   | Sauf \`project.publish\` et \`project.hide\` réservés au propriétaire. Consultation du reçu bornée à son auteur, \`A/admin-pilotage/receipts.ts:33–104\`.               |

\| P03 · commande directe d’automatisation                              | non    | non          | oui   | POST absent de \`operatorActions\`. Les lectures ne donnent pas ce droit.                                                                                           |

\| P06 · examiner l’historique et qualifier                             | non    | non          | oui   | GET adoption et historique resserrés par \`A/sponsorship-commitments/admin-http.ts:52–65\`.                                                                         |

\| P06 · consulter le reçu d’analyse média                              | non    | oui          | oui   | \`A/sponsor-media-analysis.http.ts:52–64\` impose \`canReview\` même en GET.                                                                                          |

\| P06 · modérer                                                        | non    | selon action | oui   | Aperçus d’adoption, rétention, charte et affectation réservés au propriétaire. \`A/moderation/admin-http.ts:80–101\`. L’indépendance des acteurs reste à contrôler. |

\| P06, P07 · rembourser, exporter le CSV privé, modifier les dépenses  | non    | non          | oui   | Confirmation exacte et validation du domaine, notamment \`A/admin-sponsorship-refund.http.ts:162–205,364\` et \`A/admin-contributions.http.ts:159–175\`.              |

\| P08 · relancer ou rapprocher un courriel                             | non    | oui          | oui   | Test SMTP et accès de suivi réservés au propriétaire. \`A/admin-identity/policy.ts:128–141\`.                                                                       |

\| P11 · état de réparation Preflight                                   | oui    | oui          | oui   | Avec \`requestId\`, propriétaire requis (\`A/preflight/repair-http.ts:85–102\`).                                                                                      |

\| P12, P13 · comptes, sauvegardes et setup                             | non    | non          | oui   | Confirmation compte ou session, dernier propriétaire, disponibilité DB selon chemin.                                                                              |



Les projections \`sandbox-flow\` et la capacité d’agir diffèrent. \`A/http-composition/admin-engine-room-composition.ts:54–73\` exige les conditions de simulation et le propriétaire pour \`canRun\`. La fixture est intégralement restreinte (\`A/sandbox-fixture.http.ts:39\`). Pour le calendrier, le chemin supplémentaire \`authorizeSandboxDispatch\` exige \`canUseSandbox\` (\`A/preflight/workshop-routes.ts:193–211\` et \`A/http-composition/admin-sponsorship-preparation-composition.ts:59–69\`). Aucun transfert vers une livraison réelle.



**\*\*Lecture des colonnes.\*\*** \`reader\` inclut les trois rôles, \`operator\` inclut aussi owner, \`owner\` est exclusif. \`auth\` suit le protocole d’identité. \`suivi\` signale une référence, récupération ou opération privée dont les justificatifs varient. \`public\` signifie hors rôle admin, avec validations de corps ou filtrage propres. \`signature\` désigne Stripe, \`dev\` le développement. Les routes sont normalisées sans \`/api\` et regroupées hors paramètres de requête. \`:id\` et \`:filename\` représentent les valeurs dynamiques. OPTIONS global, URL externes, serveurs d’essai et sondes hors dispatcher ne sont pas comptés. Le seuil ne constitue pas une attestation d’accès effectif.



**\*\*Vérifications futures.\*\*** Pour chaque opération, tester les deux formes d’URL admises, les trois rôles, l’origine, la session expirée, la révocation, les paramètres spécifiques et les modes désactivés. Pour les écritures, couvrir confirmation erronée, version périmée, rejeu identique, collision de payload, trace sans secret et reprise après incertitude. Points de départ dans \`T/playwright/admin-access-ui.spec.ts\`, \`T/admin-pilotage-receipts.test.mjs\` et \`T/identity/admin-campaigns-journey.spec.ts\`.



**\*\*Colonnes Web / tests.\*\*** Le premier nombre compte les fichiers Web qui référencent le chemin, même si plusieurs méthodes partagent la ressource. Le second compte les tests citant le chemin unique ou le fichier de traitement. Une référence peut couvrir une autre branche du même handler. Pour voir les identifiants, consulter \`endpoints[].references\` et \`endpoints[].tests\`. Le rôle est évalué sur la méthode indiquée.



**## Les 13 commandes de pilotage**



Les lignes renvoient à \`A/admin-pilotage/command-policy.ts\` (actions). Les droits complémentaires viennent de \`A/admin-pilotage/receipts.ts:95–125\`.



\<!-- prettier-ignore -->

\| PilotAction | Seuil OIDC | Ligne |

\| --- | --- | --- |

\| \`programme.apply\` | operator | 11 |

\| \`editorial.preferences\` | operator | 12 |

\| \`publication.repair\` | operator | 13 |

\| \`publication.approve\` | operator | 14 |

\| \`publication.reject\` | operator | 15 |

\| \`publication.edit\` | operator | 16 |

\| \`feed.pause\` | operator | 17 |

\| \`feed.resume\` | operator | 18 |

\| \`sponsor.approve\` | operator | 19 |

\| \`sponsor.reject\` | operator | 20 |

\| \`email.retry\` | operator | 21 |

\| \`project.publish\` | owner | 22 |

\| \`project.hide\` | owner | 23 |



**## Registre HTTP**



**### Authentification (6)**



\<!-- prettier-ignore -->

\| Méthode et chemin logique | Seuil ou contexte | État | Surface | Déclaration | Gestionnaire | Web / tests |

\| --- | --- | --- | --- | --- | --- | --- |

\| \`GET /admin/auth/config\` | auth | mode | core | \`A/http-composition/dispatcher.ts:91\` | \`createHttpDispatcher\` | 1 / 25 |

\| \`GET /admin/auth/start\` | auth | mode | P12 | \`A/admin-identity/oidc.ts:106\` | \`createAdminOidcHandler\` | 1 / 6 |

\| \`GET /admin/auth/callback\` | auth | mode | P12 | \`A/admin-identity/oidc.ts:140\` | \`createAdminOidcHandler\` | 0 / 7 |

\| \`GET /admin/auth/current\` | auth | mode | P12 | \`A/admin-identity.ts:130\` | \`AdminIdentityService.handle\` | 1 / 66 |

\| \`POST /admin/auth/logout\` | auth | mode | P12 | \`A/admin-identity.ts:138\` | \`AdminIdentityService.handle\` | 1 / 37 |

\| \`POST /admin/session\` | auth | mode | P12 | \`A/admin-session.http.ts:41\` | \`createAdminSessionHttpHandler\` | 1 / 20 |



**### Accès publics, privés par référence et fournisseur (36)**



\<!-- prettier-ignore -->

\| Méthode et chemin logique | Seuil ou contexte | État | Surface | Déclaration | Gestionnaire | Web / tests |

\| --- | --- | --- | --- | --- | --- | --- |

\| \`GET /health\` | public | déclaré | core | \`A/http-composition/dispatcher.ts:152\` | \`createHttpDispatcher\` | 0 / 17 |

\| \`GET /dev/stripe-setup-status\` | dev | déclaré | core | \`A/http-composition/dispatcher.ts:162\` | \`createHttpDispatcher\` | 1 / 4 |

\| \`POST /sponsorship-details\` | public | 410 | public | \`A/legacy-sponsorship-details.http.ts:26\` | \`createLegacySponsorshipDetailsHttpHandler\` | 0 / 5 |

\| \`GET /sponsorship-charter\` | public | déclaré | public | \`A/moderation/public-http.ts:40\` | \`createPublicModerationHttpHandler\` | 1 / 5 |

\| \`GET /sponsorship-followup/moderation\` | suivi | déclaré | public | \`A/moderation/public-http.ts:41\` | \`createPublicModerationHttpHandler\` | 1 / 2 |

\| \`POST /sponsorship-followup/reconsideration\` | suivi | déclaré | public | \`A/moderation/public-http.ts:42\` | \`createPublicModerationHttpHandler\` | 1 / 2 |

\| \`POST /sponsorship-followup/correction\` | suivi | déclaré | public | \`A/moderation/public-http.ts:43\` | \`createPublicModerationHttpHandler\` | 1 / 2 |

\| \`GET /public/sponsorships\` | public | déclaré | public | \`A/public-funding.http.ts:65\` | \`createPublicFundingHttpHandler\` | 1 / 26 |

\| \`GET /public/publication-schedule\` | public | déclaré | public | \`A/public-funding.http.ts:94\` | \`createPublicFundingHttpHandler\` | 1 / 2 |

\| \`GET /public/builders\` | public | déclaré | public | \`A/public-funding.http.ts:111\` | \`createPublicFundingHttpHandler\` | 1 / 6 |

\| \`GET /public/sponsorship-batches/availability\` | public | déclaré | public | \`A/public-funding.http.ts:138\` | \`createPublicFundingHttpHandler\` | 1 / 6 |

\| \`GET /public/funding-config\` | public | déclaré | public | \`A/public-funding.http.ts:161\` | \`createPublicFundingHttpHandler\` | 1 / 13 |

\| \`GET /public/fund-transparency\` | public | déclaré | P21 | \`A/public-funding.http.ts:173\` | \`createPublicFundingHttpHandler\` | 1 / 35 |

\| \`GET /sponsorship-offer\` | public | déclaré | public | \`A/public-payments.http.ts:138\` | \`createPublicPaymentsHttpHandler\` | 1 / 7 |

\| \`POST /checkout-sessions\` | public | déclaré | public | \`A/public-payments.http.ts:195\` | \`createPublicPaymentsHttpHandler\` | 1 / 20 |

\| \`GET /public/fund-events\` | public | sandbox | P21 | \`A/public-projection-events.ts:65\` | \`publicProjectionEvents\` | 1 / 1 |

\| \`POST /reference-lookup\` | suivi | déclaré | public | \`A/public-references.http.ts:66\` | \`createPublicReferencesHttpHandlers\` | 1 / 10 |

\| \`POST /reference-recovery\` | suivi | déclaré | public | \`A/public-references.http.ts:129\` | \`createPublicReferencesHttpHandlers\` | 1 / 9 |

\| \`GET /public/sponsor-media/:id\` | public | déclaré | public | \`A/public-sponsor-media.http.ts:64\` | \`createPublicSponsorMediaHttpHandler\` | 0 / 4 |

\| \`GET /public/sponsor-logos/:filename\` | public | déclaré | public | \`A/public-sponsor-media.http.ts:96\` | \`createPublicSponsorMediaHttpHandler\` | 0 / 4 |

\| \`POST /sponsorship-followup/media/usage\` | suivi | déclaré | public | \`A/sponsor-media-usage.http.ts:69\` | \`createSponsorMediaUsageHttpHandler\` | 1 / 1 |

\| \`POST /sponsorship-followup/media/preference\` | suivi | déclaré | public | \`A/sponsor-media-usage.http.ts:74\` | \`createSponsorMediaUsageHttpHandler\` | 1 / 1 |

\| \`POST /sponsorship-followup/media/organize\` | suivi | déclaré | public | \`A/sponsor-media-usage.http.ts:83\` | \`createSponsorMediaUsageHttpHandler\` | 1 / 0 |

\| \`POST /sponsorship-followup/organization\` | suivi | déclaré | public | \`A/sponsor-organizations/http.ts:31\` | \`createOrganizationHandler\` | 1 / 1 |

\| \`POST /sponsorship-followup/organization/access\` | suivi | déclaré | public | \`A/sponsor-organizations/http.ts:35\` | \`createOrganizationHandler\` | 1 / 1 |

\| \`POST /sponsorship-followup/media\` | suivi | déclaré | public | \`A/sponsorship-followup-media-upload.http.ts:79\` | \`createSponsorshipFollowupMediaUploadHttpHandler\` | 1 / 0 |

\| \`GET /sponsorship-followup/media/upload-receipt\` | suivi | déclaré | public | \`A/sponsorship-followup-media.http.ts:58\` | \`createSponsorshipFollowupMediaHttpHandler\` | 1 / 3 |

\| \`GET /sponsorship-followup/media\` | suivi | déclaré | public | \`A/sponsorship-followup-media.http.ts:102\` | \`createSponsorshipFollowupMediaHttpHandler\` | 1 / 1 |

\| \`GET /sponsorship-followup/media/content/:id\` | suivi | déclaré | public | \`A/sponsorship-followup-media.http.ts:159\` | \`createSponsorshipFollowupMediaHttpHandler\` | 1 / 1 |

\| \`POST /sponsorship-followup/media/delete\` | suivi | déclaré | public | \`A/sponsorship-followup-media.http.ts:215\` | \`createSponsorshipFollowupMediaHttpHandler\` | 1 / 4 |

\| \`POST /sponsorship-followup/recover\` | suivi | déclaré | public | \`A/sponsorship-followup.http.ts:120\` | \`createSponsorshipFollowupHttpHandler\` | 1 / 10 |

\| \`GET /sponsorship-followup/draft\` | suivi | déclaré | public | \`A/sponsorship-followup.http.ts:166\` | \`createSponsorshipFollowupHttpHandler\` | 1 / 2 |

\| \`POST /sponsorship-followup/draft\` | suivi | déclaré | public | \`A/sponsorship-followup.http.ts:166\` | \`createSponsorshipFollowupHttpHandler\` | 1 / 2 |

\| \`GET /sponsorship-followup\` | suivi | déclaré | public | \`A/sponsorship-followup.http.ts:230\` | \`createSponsorshipFollowupHttpHandler\` | 1 / 15 |

\| \`POST /sponsorship-followup/details\` | suivi | déclaré | public | \`A/sponsorship-followup.http.ts:311\` | \`createSponsorshipFollowupHttpHandler\` | 1 / 13 |

\| \`POST /stripe/webhook\` | signature | déclaré | P07 | \`A/stripe-webhook.http.ts:39\` | \`createStripeWebhookHttpHandler\` | 0 / 22 |



**### Session OIDC et opérations (185)**



\<!-- prettier-ignore -->

\| Méthode et chemin logique | Seuil ou contexte | État | Surface | Déclaration | Gestionnaire | Web / tests |

\| --- | --- | --- | --- | --- | --- | --- |

\| \`GET /admin/access\` | owner | déclaré | P12 | \`A/admin-identity.ts:149\` | \`AdminIdentityService.handle\` | 1 / 34 |

\| \`POST /admin/access\` | owner | déclaré | P12 | \`A/admin-identity.ts:160\` | \`AdminIdentityService.handle\` | 1 / 34 |

\| \`GET /admin/expenses/create-receipt\` | owner | déclaré | P07 | \`A/admin-accounting.http.ts:135\` | \`createAdminAccountingHttpHandler\` | 1 / 2 |

\| \`GET /admin/expenses\` | reader | déclaré | P07 | \`A/admin-accounting.http.ts:182\` | \`createAdminAccountingHttpHandler\` | 1 / 1 |

\| \`POST /admin/expenses\` | owner | déclaré | P07 | \`A/admin-accounting.http.ts:222\` | \`createAdminAccountingHttpHandler\` | 1 / 1 |

\| \`POST /admin/expenses/update\` | owner | déclaré | P07 | \`A/admin-accounting.http.ts:383\` | \`createAdminAccountingHttpHandler\` | 1 / 5 |

\| \`GET /admin/transparency\` | reader | déclaré | P05 | \`A/admin-accounting.http.ts:571\` | \`createAdminAccountingHttpHandler\` | 1 / 6 |

\| \`GET /admin/assistant/context\` | reader | déclaré | P02 | \`A/admin-assistant.http.ts:81\` | \`createAdminAssistantHttpHandler\` | 1 / 9 |

\| \`GET /admin/assistant/summary\` | reader | déclaré | P02 | \`A/admin-assistant.http.ts:126\` | \`createAdminAssistantHttpHandler\` | 1 / 8 |

\| \`POST /admin/assistant/query\` | reader | déclaré | P02 | \`A/admin-assistant.http.ts:175\` | \`createAdminAssistantHttpHandler\` | 1 / 8 |

\| \`POST /admin/assistant/prepare\` | operator | déclaré | P02 | \`A/admin-assistant.http.ts:246\` | \`createAdminAssistantHttpHandler\` | 1 / 8 |

\| \`GET /admin/audit-log\` | reader | déclaré | P10 | \`A/admin-audit.http.ts:40\` | \`createAdminAuditHttpHandler\` | 1 / 16 |

\| \`GET /admin/automatic-runs\` | reader | déclaré | P03 | \`A/admin-automatic-runs.http.ts:73\` | \`createAdminAutomaticRunsHttpHandler\` | 2 / 5 |

\| \`POST /admin/automatic-runs\` | operator | déclaré | P03 | \`A/admin-automatic-runs.http.ts:73\` | \`createAdminAutomaticRunsHttpHandler\` | 2 / 5 |

\| \`POST /admin/automatic-runs/advance\` | operator | déclaré | P03 | \`A/admin-automatic-runs.http.ts:77\` | \`createAdminAutomaticRunsHttpHandler\` | 1 / 7 |

\| \`POST /admin/automatic-runs/prepare-bounded\` | operator | déclaré | P03 | \`A/admin-automatic-runs.http.ts:78\` | \`createAdminAutomaticRunsHttpHandler\` | 0 / 6 |

\| \`POST /admin/automatic-runs/control\` | operator | déclaré | P03 | \`A/admin-automatic-runs.http.ts:79\` | \`createAdminAutomaticRunsHttpHandler\` | 1 / 7 |

\| \`GET /admin/automatic-runs/report\` | reader | déclaré | P03 | \`A/admin-automatic-runs.http.ts:80\` | \`createAdminAutomaticRunsHttpHandler\` | 1 / 9 |

\| \`GET /admin/automatic-runs/preparation\` | reader | déclaré | P03 | \`A/admin-automatic-runs.http.ts:81\` | \`createAdminAutomaticRunsHttpHandler\` | 1 / 6 |

\| \`GET /admin/automatic-runs/preparation-plan\` | reader | déclaré | P03 | \`A/admin-automatic-runs.http.ts:82\` | \`createAdminAutomaticRunsHttpHandler\` | 1 / 5 |

\| \`POST /admin/automatic-runs/preparation/approve\` | operator | déclaré | P03 | \`A/admin-automatic-runs.http.ts:83\` | \`createAdminAutomaticRunsHttpHandler\` | 1 / 5 |

\| \`GET /admin/backups\` | owner | déclaré | P13 | \`A/admin-backups.http.ts:63\` | \`createAdminBackupsHttpHandler\` | 1 / 1 |

\| \`POST /admin/backups\` | owner | déclaré | P13 | \`A/admin-backups.http.ts:63\` | \`createAdminBackupsHttpHandler\` | 1 / 1 |

\| \`GET /admin/campaigns\` | reader | déclaré | P04 | \`A/admin-campaigns.http.ts:33\` | \`createAdminCampaignsHttpHandler\` | 1 / 9 |

\| \`POST /admin/contribution-activity/present\` | reader | déclaré | shell | \`A/admin-contribution-activity.http.ts:45\` | \`createAdminContributionActivityHttpHandler\` | 1 / 9 |

\| \`GET /admin/contribution-activity\` | reader | déclaré | shell | \`A/admin-contribution-activity.http.ts:76\` | \`createAdminContributionActivityHttpHandler\` | 1 / 14 |

\| \`GET /admin/payment-journey\` | reader | déclaré | P07 | \`A/admin-contributions.http.ts:66\` | \`createAdminContributionsHttpHandler\` | 1 / 7 |

\| \`GET /admin/contributions\` | reader | déclaré | P07 | \`A/admin-contributions.http.ts:116\` | \`createAdminContributionsHttpHandler\` | 1 / 18 |

\| \`POST /admin/contributions.csv\` | owner | déclaré | P07 | \`A/admin-contributions.http.ts:161\` | \`createAdminContributionsHttpHandler\` | 1 / 7 |

\| \`GET /admin/sponsorship-documents/resend-receipt\` | operator | déclaré | P07 | \`A/admin-documents.http.ts:129\` | \`createAdminDocumentsHttpHandler\` | 1 / 4 |

\| \`GET /admin/sponsorship-invoices\` | reader | déclaré | P07 | \`A/admin-documents.http.ts:184\` | \`createAdminDocumentsHttpHandler\` | 1 / 23 |

\| \`POST /admin/sponsorship-invoices/backfill\` | owner | déclaré | P07 | \`A/admin-documents.http.ts:220\` | \`createAdminDocumentsHttpHandler\` | 1 / 8 |

\| \`GET /admin/sponsorship-invoices/pdf\` | reader | déclaré | P07 | \`A/admin-documents.http.ts:328\` | \`createAdminDocumentsHttpHandler\` | 1 / 14 |

\| \`POST /admin/sponsorship-invoices/resend\` | operator | déclaré | P07 | \`A/admin-documents.http.ts:383\` | \`createAdminDocumentsHttpHandler\` | 1 / 7 |

\| \`GET /admin/sponsorship-credit-notes/pdf\` | reader | déclaré | P07 | \`A/admin-documents.http.ts:491\` | \`createAdminDocumentsHttpHandler\` | 1 / 8 |

\| \`POST /admin/sponsorship-credit-notes/resend\` | operator | déclaré | P07 | \`A/admin-documents.http.ts:546\` | \`createAdminDocumentsHttpHandler\` | 1 / 6 |

\| \`GET /admin/sponsorships/preparation\` | reader | déclaré | P03 | \`A/admin-dossier-preparation.http.ts:64\` | \`createAdminDossierPreparationHttpHandler\` | 1 / 10 |

\| \`POST /admin/sponsorships/preparation/approve\` | operator | déclaré | P03 | \`A/admin-dossier-preparation.http.ts:69\` | \`createAdminDossierPreparationHttpHandler\` | 1 / 4 |

\| \`GET /admin/sponsorships/preparation/service\` | reader | déclaré | P03 | \`A/admin-dossier-preparation.http.ts:70\` | \`createAdminDossierPreparationHttpHandler\` | 1 / 4 |

\| \`POST /admin/sponsorships/preparation/service/decision\` | operator | déclaré | P03 | \`A/admin-dossier-preparation.http.ts:71\` | \`createAdminDossierPreparationHttpHandler\` | 1 / 1 |

\| \`POST /admin/sponsorships/preparation/service/approve-all\` | operator | déclaré | P03 | \`A/admin-dossier-preparation.http.ts:72\` | \`createAdminDossierPreparationHttpHandler\` | 1 / 1 |

\| \`GET /admin/email/test\` | owner | déclaré | P08 | \`A/admin-email.http.ts:110\` | \`createAdminEmailHttpHandler\` | 1 / 1 |

\| \`POST /admin/email/test\` | owner | déclaré | P08 | \`A/admin-email.http.ts:110\` | \`createAdminEmailHttpHandler\` | 1 / 1 |

\| \`GET /admin/email-queue\` | reader | déclaré | P08 | \`A/admin-email.http.ts:233\` | \`createAdminEmailHttpHandler\` | 1 / 17 |

\| \`POST /admin/email-queue/retry\` | operator | déclaré | P08 | \`A/admin-email.http.ts:273\` | \`createAdminEmailHttpHandler\` | 1 / 7 |

\| \`POST /admin/email-queue/reconcile\` | operator | déclaré | P08 | \`A/admin-email.http.ts:387\` | \`createAdminEmailHttpHandler\` | 1 / 3 |

\| \`GET /admin/engine-room/sandbox-flow\` | reader | sandbox | P03 | \`A/admin-engine-room.http.ts:29\` | \`createAdminEngineRoomHttpHandler\` | 1 / 2 |

\| \`GET /admin/engine-room\` | reader | déclaré | P03 | \`A/admin-engine-room.http.ts:73\` | \`createAdminEngineRoomHttpHandler\` | 1 / 4 |

\| \`GET /admin/cockpit/metrics\` | reader | déclaré | P01 | \`A/admin-insights.http.ts:208\` | \`createAdminInsightsHttpHandler\` | 1 / 2 |

\| \`GET /admin/cockpit/activity\` | reader | déclaré | P01 | \`A/admin-insights.http.ts:210\` | \`createAdminInsightsHttpHandler\` | 1 / 2 |

\| \`GET /admin/cockpit/journeys\` | reader | déclaré | P01 | \`A/admin-insights.http.ts:214\` | \`createAdminInsightsHttpHandler\` | 1 / 3 |

\| \`GET /admin/dashboard\` | reader | déclaré | P01 | \`A/admin-insights.http.ts:244\` | \`createAdminInsightsHttpHandler\` | 1 / 19 |

\| \`GET /admin/cockpit/systems\` | reader | déclaré | P14 | \`A/admin-insights.http.ts:212\` | \`createAdminInsightsHttpHandler\` | 1 / 2 |

\| \`GET /admin/stripe-event\` | reader | déclaré | P07 | \`A/admin-insights.http.ts:88\` | \`createAdminInsightsHttpHandler\` | 1 / 2 |

\| \`POST /admin/search\` | reader | déclaré | shell | \`A/admin-insights.http.ts:126\` | \`createAdminInsightsHttpHandler\` | 1 / 6 |

\| \`GET /admin/attention\` | reader | déclaré | P04 | \`A/admin-insights.http.ts:179\` | \`createAdminInsightsHttpHandler\` | 1 / 19 |

\| \`GET /admin/pilotage\` | reader | déclaré | P04 | \`A/admin-pilotage.http.ts:64\` | \`createAdminPilotageHttpHandler\` | 1 / 7 |

\| \`POST /admin/pilotage/command\` | operator | déclaré | P04 | \`A/admin-pilotage.http.ts:66\` | \`createAdminPilotageHttpHandler\` | 1 / 8 |

\| \`GET /admin/pilotage/receipt\` | reader | déclaré | P04 | \`A/admin-pilotage.http.ts:68\` | \`createAdminPilotageHttpHandler\` | 1 / 1 |

\| \`POST /admin/pilotage/receipt\` | operator | déclaré | P04 | \`A/admin-pilotage.http.ts:68\` | \`createAdminPilotageHttpHandler\` | 1 / 1 |

\| \`GET /admin/pilotage/programme\` | reader | déclaré | P03 | \`A/admin-pilotage.http.ts:70\` | \`createAdminPilotageHttpHandler\` | 1 / 1 |

\| \`POST /admin/pilotage/programme\` | operator | déclaré | P03 | \`A/admin-pilotage.http.ts:70\` | \`createAdminPilotageHttpHandler\` | 1 / 1 |

\| \`POST /admin/pilotage/variant\` | operator | déclaré | P03 | \`A/admin-pilotage.http.ts:72\` | \`createAdminPilotageHttpHandler\` | 1 / 3 |

\| \`GET /admin/preflight/work-sessions\` | reader | déclaré | P03 | \`A/admin-preflight-work-sessions.http.ts:45\` | \`createAdminPreflightWorkSessionsHttpHandler\` | 1 / 2 |

\| \`POST /admin/preflight/work-sessions\` | operator | déclaré | P03 | \`A/admin-preflight-work-sessions.http.ts:45\` | \`createAdminPreflightWorkSessionsHttpHandler\` | 1 / 2 |

\| \`POST /admin/preflight/work-sessions/:id/commands\` | operator | déclaré | P03 | \`A/admin-preflight-work-sessions.http.ts:47\` | \`createAdminPreflightWorkSessionsHttpHandler\` | 1 / 2 |

\| \`POST /admin/sponsorships/preparation/service/save-draft\` | operator | déclaré | P03 | \`A/admin-preflight-work-sessions.http.ts:50\` | \`createAdminPreflightWorkSessionsHttpHandler\` | 1 / 2 |

\| \`GET /admin/preparation-assistance\` | owner | déclaré | P03 | \`A/admin-preparation-assistance.http.ts:32\` | \`createAdminPreparationAssistanceHttpHandler\` | 1 / 4 |

\| \`GET /admin/preparation-assistance/summary\` | owner | déclaré | P03 | \`A/admin-preparation-assistance.http.ts:45\` | \`createAdminPreparationAssistanceHttpHandler\` | 1 / 2 |

\| \`POST /admin/preparation-assistance/source\` | owner | déclaré | P03 | \`A/admin-preparation-assistance.http.ts:33\` | \`createAdminPreparationAssistanceHttpHandler\` | 1 / 1 |

\| \`POST /admin/preparation-assistance/runs\` | owner | déclaré | P03 | \`A/admin-preparation-assistance.http.ts:33\` | \`createAdminPreparationAssistanceHttpHandler\` | 1 / 1 |

\| \`POST /admin/preparation-assistance/review\` | owner | déclaré | P03 | \`A/admin-preparation-assistance.http.ts:33\` | \`createAdminPreparationAssistanceHttpHandler\` | 1 / 1 |

\| \`POST /admin/preparation-assistance/apply\` | owner | déclaré | P03 | \`A/admin-preparation-assistance.http.ts:33\` | \`createAdminPreparationAssistanceHttpHandler\` | 1 / 1 |

\| \`GET /admin/publication-automation/incidents\` | reader | déclaré | P03 | \`A/admin-publication-automation.http.ts:61\` | \`createAdminPublicationAutomationHttpHandler\` | 1 / 3 |

\| \`GET /admin/publication-automation/image-preview\` | reader | déclaré | P03 | \`A/admin-publication-automation.http.ts:113\` | \`createAdminPublicationAutomationHttpHandler\` | 1 / 3 |

\| \`GET /admin/publication-automation\` | reader | déclaré | P03 | \`A/admin-publication-automation.http.ts:166\` | \`createAdminPublicationAutomationHttpHandler\` | 1 / 2 |

\| \`POST /admin/publication-automation\` | owner | déclaré | P03 | \`A/admin-publication-automation.http.ts:166\` | \`createAdminPublicationAutomationHttpHandler\` | 1 / 2 |

\| \`GET /admin/publication-automation/media\` | reader | déclaré | P03 | \`A/admin-publication-automation.http.ts:168\` | \`createAdminPublicationAutomationHttpHandler\` | 1 / 5 |

\| \`GET /admin/publication-batches\` | reader | déclaré | P03 | \`A/admin-publication-batches.http.ts:113\` | \`createAdminPublicationBatchesHttpHandler\` | 1 / 1 |

\| \`POST /admin/publication-batches\` | operator | déclaré | P03 | \`A/admin-publication-batches.http.ts:142\` | \`createAdminPublicationBatchesHttpHandler\` | 1 / 1 |

\| \`POST /admin/publication-batches/assign\` | operator | déclaré | P03 | \`A/admin-publication-batches.http.ts:223\` | \`createAdminPublicationBatchesHttpHandler\` | 1 / 4 |

\| \`POST /admin/publication-batches/unassign\` | operator | déclaré | P03 | \`A/admin-publication-batches.http.ts:301\` | \`createAdminPublicationBatchesHttpHandler\` | 1 / 2 |

\| \`POST /admin/publication-batches/schedule\` | operator | déclaré | P03 | \`A/admin-publication-batches.http.ts:363\` | \`createAdminPublicationBatchesHttpHandler\` | 1 / 3 |

\| \`POST /admin/publication-batches/publish\` | operator | 409 | P03 | \`A/admin-publication-batches.http.ts:439\` | \`createAdminPublicationBatchesHttpHandler\` | 1 / 3 |

\| \`GET /admin/social-publication-jobs\` | reader | déclaré | P03 | \`A/admin-publication-batches.http.ts:456\` | \`createAdminPublicationBatchesHttpHandler\` | 1 / 4 |

\| \`POST /admin/publication-batches/publish-social\` | operator | 409 | P03 | \`A/admin-publication-batches.http.ts:482\` | \`createAdminPublicationBatchesHttpHandler\` | 1 / 3 |

\| \`POST /admin/publication-batches/cancel\` | operator | déclaré | P03 | \`A/admin-publication-batches.http.ts:499\` | \`createAdminPublicationBatchesHttpHandler\` | 1 / 3 |

\| \`GET /admin/publication-drafts\` | reader | déclaré | P03 | \`A/admin-publication-drafts.http.ts:90\` | \`createAdminPublicationDraftsHttpHandler\` | 1 / 1 |

\| \`POST /admin/publication-drafts\` | operator | déclaré | P03 | \`A/admin-publication-drafts.http.ts:119\` | \`createAdminPublicationDraftsHttpHandler\` | 1 / 1 |

\| \`POST /admin/publication-drafts/update\` | operator | déclaré | P03 | \`A/admin-publication-drafts.http.ts:200\` | \`createAdminPublicationDraftsHttpHandler\` | 1 / 10 |

\| \`POST /admin/publication-series\` | operator | déclaré | P03 | \`A/admin-publication-slots.http.ts:111\` | \`createAdminPublicationSlotsHttpHandler\` | 1 / 2 |

\| \`GET /admin/publication-slots\` | reader | déclaré | P03 | \`A/admin-publication-slots.http.ts:152\` | \`createAdminPublicationSlotsHttpHandler\` | 1 / 2 |

\| \`POST /admin/publication-slots\` | operator | déclaré | P03 | \`A/admin-publication-slots.http.ts:181\` | \`createAdminPublicationSlotsHttpHandler\` | 1 / 2 |

\| \`POST /admin/publication-slots/update\` | operator | déclaré | P03 | \`A/admin-publication-slots.http.ts:293\` | \`createAdminPublicationSlotsHttpHandler\` | 1 / 4 |

\| \`POST /admin/publication-slots/assign-batch\` | operator | déclaré | P03 | \`A/admin-publication-slots.http.ts:413\` | \`createAdminPublicationSlotsHttpHandler\` | 1 / 3 |

\| \`POST /admin/publication-slots/assign-draft\` | operator | déclaré | P03 | \`A/admin-publication-slots.http.ts:473\` | \`createAdminPublicationSlotsHttpHandler\` | 1 / 3 |

\| \`POST /admin/publication-slots/publish\` | operator | 409 | P03 | \`A/admin-publication-slots.http.ts:534\` | \`createAdminPublicationSlotsHttpHandler\` | 1 / 4 |

\| \`POST /admin/publication-slots/cancel\` | operator | déclaré | P03 | \`A/admin-publication-slots.http.ts:550\` | \`createAdminPublicationSlotsHttpHandler\` | 1 / 4 |

\| \`GET /admin/setup-status\` | owner | déclaré | P13 | \`A/admin-setup.http.ts:39\` | \`createAdminSetupHttpHandler\` | 1 / 12 |

\| \`GET /admin/sponsorships/followup-access\` | owner | déclaré | P06 | \`A/admin-sponsorship-access.http.ts:62\` | \`createAdminSponsorshipAccessHttpHandler\` | 1 / 1 |

\| \`POST /admin/sponsorships/followup-access\` | owner | déclaré | P06 | \`A/admin-sponsorship-access.http.ts:62\` | \`createAdminSponsorshipAccessHttpHandler\` | 1 / 1 |

\| \`POST /admin/sponsorships/consent/record\` | operator | déclaré | P06 | \`A/admin-sponsorship-consent.http.ts:35\` | \`createAdminSponsorshipConsentHttpHandler\` | 1 / 1 |

\| \`GET /admin/sponsorships/consent/receipt\` | operator | déclaré | P06 | \`A/admin-sponsorship-consent.http.ts:35\` | \`createAdminSponsorshipConsentHttpHandler\` | 1 / 1 |

\| \`GET /admin/sponsorships/logo\` | reader | déclaré | P06 | \`A/admin-sponsorship-logo.http.ts:114\` | \`createAdminSponsorshipLogoHttpHandler\` | 1 / 1 |

\| \`POST /admin/sponsorships/logo/delete\` | operator | déclaré | P06 | \`A/admin-sponsorship-logo.http.ts:178\` | \`createAdminSponsorshipLogoHttpHandler\` | 1 / 7 |

\| \`POST /admin/sponsorships/logo\` | operator | déclaré | P06 | \`A/admin-sponsorship-logo.http.ts:279\` | \`createAdminSponsorshipLogoHttpHandler\` | 1 / 1 |

\| \`GET /admin/sponsorships/media\` | reader | déclaré | P06 | \`A/admin-sponsorship-media.http.ts:142\` | \`createAdminSponsorshipMediaHttpHandler\` | 2 / 21 |

\| \`GET /admin/sponsorships/media/content/:id\` | reader | déclaré | P06 | \`A/admin-sponsorship-media.http.ts:185\` | \`createAdminSponsorshipMediaHttpHandler\` | 2 / 2 |

\| \`POST /admin/sponsorships/media/metadata\` | operator | déclaré | P06 | \`A/admin-sponsorship-media.http.ts:286\` | \`createAdminSponsorshipMediaHttpHandler\` | 1 / 4 |

\| \`POST /admin/sponsorships/media/review\` | operator | déclaré | P06 | \`A/admin-sponsorship-media.http.ts:349\` | \`createAdminSponsorshipMediaHttpHandler\` | 1 / 4 |

\| \`POST /admin/sponsorships/media/delete\` | operator | déclaré | P06 | \`A/admin-sponsorship-media.http.ts:480\` | \`createAdminSponsorshipMediaHttpHandler\` | 1 / 5 |

\| \`POST /admin/sponsorships/publication\` | operator | déclaré | P06 | \`A/admin-sponsorship-publication.http.ts:79\` | \`createAdminSponsorshipPublicationHttpHandler\` | 1 / 6 |

\| \`GET /admin/sponsorships/progress\` | reader | déclaré | P06 | \`A/admin-sponsorship-records.http.ts:176\` | \`createAdminSponsorshipRecordsHttpHandler\` | 1 / 12 |

\| \`GET /admin/sponsorships/information-request-receipt\` | operator | déclaré | P06 | \`A/admin-sponsorship-records.http.ts:211\` | \`createAdminSponsorshipRecordsHttpHandler\` | 1 / 4 |

\| \`POST /admin/sponsorships/request-information\` | operator | déclaré | P06 | \`A/admin-sponsorship-records.http.ts:262\` | \`createAdminSponsorshipRecordsHttpHandler\` | 1 / 5 |

\| \`GET /admin/sponsorships\` | reader | déclaré | P06 | \`A/admin-sponsorship-records.http.ts:306\` | \`createAdminSponsorshipRecordsHttpHandler\` | 1 / 38 |

\| \`POST /admin/sponsorships/details\` | operator | déclaré | P06 | \`A/admin-sponsorship-records.http.ts:358\` | \`createAdminSponsorshipRecordsHttpHandler\` | 1 / 7 |

\| \`GET /admin/sponsorships/interventions\` | reader | déclaré | P06 | \`A/admin-sponsorship-records.http.ts:402\` | \`createAdminSponsorshipRecordsHttpHandler\` | 1 / 1 |

\| \`POST /admin/sponsorships/interventions\` | operator | déclaré | P06 | \`A/admin-sponsorship-records.http.ts:402\` | \`createAdminSponsorshipRecordsHttpHandler\` | 1 / 1 |

\| \`POST /admin/sponsorships/refund\` | owner | déclaré | P06 | \`A/admin-sponsorship-refund.http.ts:158\` | \`createAdminSponsorshipRefundHttpHandler\` | 1 / 19 |

\| \`POST /admin/sponsorships/review\` | operator | déclaré | P06 | \`A/admin-sponsorship-review\.http.ts:68\` | \`createAdminSponsorshipReviewHttpHandler\` | 1 / 13 |

\| \`POST /admin/sponsorships/website-visibility\` | operator | déclaré | P06 | \`A/admin-sponsorship-website-visibility.http.ts:31\` | \`createAdminSponsorshipWebsiteVisibilityHttpHandler\` | 1 / 4 |

\| \`GET /admin/stripe-backfill\` | owner | déclaré | P07 | \`A/admin-stripe-backfill.http.ts:53\` | \`createAdminStripeBackfillHttpHandler\` | 1 / 1 |

\| \`POST /admin/stripe-backfill\` | owner | déclaré | P07 | \`A/admin-stripe-backfill.http.ts:53\` | \`createAdminStripeBackfillHttpHandler\` | 1 / 1 |

\| \`GET /admin/moderation/content\` | operator | déclaré | P06 | \`A/moderation/admin-http.ts:65\` | \`createAdminModerationHttpHandler\` | 1 / 8 |

\| \`GET /admin/moderation/assistance\` | operator | déclaré | P06 | \`A/moderation/admin-http.ts:66\` | \`createAdminModerationHttpHandler\` | 0 / 1 |

\| \`POST /admin/moderation/assignment\` | owner | déclaré | P06 | \`A/moderation/admin-http.ts:67\` | \`createAdminModerationHttpHandler\` | 1 / 3 |

\| \`GET /admin/moderation/cases\` | operator | déclaré | P06 | \`A/moderation/admin-http.ts:68\` | \`createAdminModerationHttpHandler\` | 1 / 1 |

\| \`GET /admin/moderation/decisions\` | operator | déclaré | P06 | \`A/moderation/admin-http.ts:69\` | \`createAdminModerationHttpHandler\` | 1 / 1 |

\| \`POST /admin/moderation/decisions\` | operator | déclaré | P06 | \`A/moderation/admin-http.ts:69\` | \`createAdminModerationHttpHandler\` | 1 / 1 |

\| \`POST /admin/moderation/independent-review\` | operator | déclaré | P06 | \`A/moderation/admin-http.ts:70\` | \`createAdminModerationHttpHandler\` | 1 / 1 |

\| \`GET /admin/moderation/reconsiderations\` | operator | déclaré | P06 | \`A/moderation/admin-http.ts:71\` | \`createAdminModerationHttpHandler\` | 1 / 2 |

\| \`POST /admin/moderation/reconsiderations/resolve\` | operator | déclaré | P06 | \`A/moderation/admin-http.ts:72\` | \`createAdminModerationHttpHandler\` | 1 / 3 |

\| \`GET /admin/moderation/metrics\` | operator | déclaré | P06 | \`A/moderation/admin-http.ts:73\` | \`createAdminModerationHttpHandler\` | 0 / 1 |

\| \`GET /admin/moderation/adoption-preview\` | owner | déclaré | P06 | \`A/moderation/admin-http.ts:74\` | \`createAdminModerationHttpHandler\` | 0 / 1 |

\| \`GET /admin/moderation/retention-preview\` | owner | déclaré | P06 | \`A/moderation/admin-http.ts:75\` | \`createAdminModerationHttpHandler\` | 0 / 1 |

\| \`GET /admin/moderation/remote-removals\` | operator | déclaré | P06 | \`A/moderation/admin-http.ts:76\` | \`createAdminModerationHttpHandler\` | 0 / 1 |

\| \`GET /admin/moderation/charter-preview\` | owner | déclaré | P06 | \`A/moderation/admin-http.ts:77\` | \`createAdminModerationHttpHandler\` | 0 / 1 |

\| \`GET /admin/engine-room/preflight-runtime\` | reader | déclaré | P11 | \`A/preflight-runtime.http.ts:98\` | \`createPreflightRuntimeHttpHandler\` | 1 / 1 |

\| \`POST /admin/engine-room/preflight-runtime\` | owner | déclaré | P11 | \`A/preflight-runtime.http.ts:98\` | \`createPreflightRuntimeHttpHandler\` | 1 / 1 |

\| \`GET /admin/engine-room/preflight-connector\` | reader | déclaré | P11 | \`A/preflight/activation-http.ts:30\` | \`createConnectorControlHttpHandler\` | 1 / 2 |

\| \`POST /admin/engine-room/preflight-connector\` | owner | déclaré | P11 | \`A/preflight/activation-http.ts:30\` | \`createConnectorControlHttpHandler\` | 1 / 2 |

\| \`GET /admin/preflight/desk\` | reader | déclaré | P03 | \`A/preflight/desk-routes.ts:32\` | \`createPreflightDeskHttpHandler\` | 1 / 5 |

\| \`GET /admin/preflight/inbox\` | reader | déclaré | P03 | \`A/preflight/inbox-routes.ts:52\` | \`createPreflightInboxHttpHandler\` | 1 / 8 |

\| \`GET /admin/preflight/rehearsals\` | reader | déclaré | P03 | \`A/preflight/rehearsal-routes.ts:51\` | \`createPreflightRehearsalHttpHandler\` | 1 / 1 |

\| \`POST /admin/preflight/rehearsals\` | operator | déclaré | P03 | \`A/preflight/rehearsal-routes.ts:51\` | \`createPreflightRehearsalHttpHandler\` | 1 / 1 |

\| \`GET /admin/preflight/rehearsals/:id\` | reader | déclaré | P03 | \`A/preflight/rehearsal-routes.ts:51\` | \`createPreflightRehearsalHttpHandler\` | 1 / 1 |

\| \`POST /admin/preflight/rehearsals/:id/resume\` | operator | déclaré | P03 | \`A/preflight/rehearsal-routes.ts:51\` | \`createPreflightRehearsalHttpHandler\` | 1 / 1 |

\| \`GET /admin/engine-room/preflight-repair\` | reader | déclaré | P11 | \`A/preflight/repair-http.ts:78\` | \`createPreflightRepairHttpHandler\` | 1 / 1 |

\| \`POST /admin/engine-room/preflight-repair\` | owner | déclaré | P11 | \`A/preflight/repair-http.ts:78\` | \`createPreflightRepairHttpHandler\` | 1 / 1 |

\| \`GET /admin/preflight/preparations\` | reader | déclaré | P03 | \`A/preflight/routes.ts:32\` | \`createPreflightHttpHandler\` | 1 / 2 |

\| \`GET /admin/preflight/status\` | reader | déclaré | P03 | \`A/preflight/routes.ts:32\` | \`createPreflightHttpHandler\` | 0 / 1 |

\| \`GET /admin/sponsorships/publication-workshop\` | reader | déclaré | P03 | \`A/preflight/workshop-routes.ts:121\` | \`createPublicationWorkshopHttpHandler\` | 1 / 4 |

\| \`POST /admin/sponsorships/publication-workshop/prepare\` | operator | déclaré | P03 | \`A/preflight/workshop-routes.ts:123\` | \`createPublicationWorkshopHttpHandler\` | 1 / 2 |

\| \`POST /admin/sponsorships/publication-workshop/adopt\` | operator | déclaré | P03 | \`A/preflight/workshop-routes.ts:125\` | \`createPublicationWorkshopHttpHandler\` | 1 / 4 |

\| \`POST /admin/sponsorships/publication-workshop/calendar/confirm\` | operator | déclaré | P03 | \`A/preflight/workshop-routes.ts:127\` | \`createPublicationWorkshopHttpHandler\` | 1 / 2 |

\| \`POST /admin/sponsorships/publication-workshop/calendar/replan\` | operator | déclaré | P03 | \`A/preflight/workshop-routes.ts:129\` | \`createPublicationWorkshopHttpHandler\` | 1 / 3 |

\| \`GET /admin/sandbox-events\` | reader | sandbox | dev | \`A/sandbox-events.ts:128\` | \`createSandboxEvents\` | 1 / 4 |

\| \`GET /admin/engine-room/sandbox-fixture\` | owner | sandbox | dev | \`A/sandbox-fixture.http.ts:30\` | \`createSandboxFixtureHttpHandler\` | 1 / 1 |

\| \`POST /admin/engine-room/sandbox-fixture\` | owner | sandbox | dev | \`A/sandbox-fixture.http.ts:30\` | \`createSandboxFixtureHttpHandler\` | 1 / 1 |

\| \`GET /admin/sponsorships/media/analyses\` | operator | déclaré | P06 | \`A/sponsor-media-analysis.http.ts:33\` | \`createSponsorMediaAnalysisHttpHandler\` | 1 / 1 |

\| \`POST /admin/sponsorships/media/analyses\` | operator | déclaré | P06 | \`A/sponsor-media-analysis.http.ts:33\` | \`createSponsorMediaAnalysisHttpHandler\` | 1 / 1 |

\| \`POST /admin/sponsorships/media/analyses/review\` | operator | déclaré | P06 | \`A/sponsor-media-analysis.http.ts:47\` | \`createSponsorMediaAnalysisHttpHandler\` | 1 / 1 |

\| \`GET /admin/sponsorships/media/analyses/receipt\` | operator | déclaré | P06 | \`A/sponsor-media-analysis.http.ts:48\` | \`createSponsorMediaAnalysisHttpHandler\` | 1 / 1 |

\| \`POST /admin/sponsorships/media/upload\` | operator | déclaré | P06 | \`A/sponsor-media-upload.http.ts:45\` | \`createSponsorMediaUploadHttpHandler\` | 1 / 3 |

\| \`POST /admin/sponsorships/media/usage\` | operator | déclaré | P06 | \`A/sponsor-media-usage.http.ts:69\` | \`createSponsorMediaUsageHttpHandler\` | 1 / 1 |

\| \`POST /admin/sponsorships/media/preference-review\` | operator | déclaré | P06 | \`A/sponsor-media-usage.http.ts:74\` | \`createSponsorMediaUsageHttpHandler\` | 1 / 1 |

\| \`GET /admin/sponsorships/media/workspace\` | reader | déclaré | P06 | \`A/sponsor-media-workspace/http.ts:90\` | \`createSponsorMediaWorkspaceHttpHandler\` | 1 / 6 |

\| \`GET /admin/sponsorships/media/workspace/history\` | operator | déclaré | P06 | \`A/sponsor-media-workspace/http.ts:91\` | \`createSponsorMediaWorkspaceHttpHandler\` | 1 / 3 |

\| \`GET /admin/sponsorships/media/receipt\` | operator | déclaré | P06 | \`A/sponsor-media-workspace/http.ts:92\` | \`createSponsorMediaWorkspaceHttpHandler\` | 1 / 3 |

\| \`GET /admin/sponsorships/media/approve-all/receipt\` | operator | déclaré | P06 | \`A/sponsor-media-workspace/http.ts:93\` | \`createSponsorMediaWorkspaceHttpHandler\` | 1 / 3 |

\| \`POST /admin/sponsorships/media/rules\` | operator | déclaré | P06 | \`A/sponsor-media-workspace/http.ts:35\` | \`createSponsorMediaWorkspaceHttpHandler\` | 1 / 4 |

\| \`POST /admin/sponsorships/media/batches\` | operator | déclaré | P06 | \`A/sponsor-media-workspace/http.ts:47\` | \`createSponsorMediaWorkspaceHttpHandler\` | 1 / 3 |

\| \`POST /admin/sponsorships/media/batch/plan\` | operator | déclaré | P06 | \`A/sponsor-media-workspace/http.ts:54\` | \`createSponsorMediaWorkspaceHttpHandler\` | 1 / 4 |

\| \`POST /admin/sponsorships/media/batch/execute\` | operator | déclaré | P06 | \`A/sponsor-media-workspace/http.ts:69\` | \`createSponsorMediaWorkspaceHttpHandler\` | 1 / 5 |

\| \`POST /admin/sponsorships/media/approve-all/plan\` | operator | déclaré | P06 | \`A/sponsor-media-workspace/http.ts:70\` | \`createSponsorMediaWorkspaceHttpHandler\` | 1 / 5 |

\| \`POST /admin/sponsorships/media/approve-all/execute\` | operator | déclaré | P06 | \`A/sponsor-media-workspace/http.ts:71\` | \`createSponsorMediaWorkspaceHttpHandler\` | 1 / 3 |

\| \`POST /admin/sponsorships/media/export\` | operator | déclaré | P06 | \`A/sponsor-media-workspace/export.ts:157\` | \`createSponsorMediaExportHttpHandler\` | 1 / 2 |

\| \`GET /admin/sponsorship-commitments\` | reader | déclaré | P06 | \`A/sponsorship-commitments/admin-http.ts:44\` | \`createSponsorshipCommitmentsHttpHandler\` | 1 / 7 |

\| \`POST /admin/sponsorship-commitments/qualify\` | owner | déclaré | P06 | \`A/sponsorship-commitments/admin-http.ts:45\` | \`createSponsorshipCommitmentsHttpHandler\` | 1 / 4 |

\| \`GET /admin/sponsorship-commitments/adoption-preview\` | owner | déclaré | P06 | \`A/sponsorship-commitments/admin-http.ts:46\` | \`createSponsorshipCommitmentsHttpHandler\` | 1 / 3 |

\| \`GET /admin/sponsorship-commitments/historical-audit\` | owner | déclaré | P06 | \`A/sponsorship-commitments/admin-http.ts:47\` | \`createSponsorshipCommitmentsHttpHandler\` | 1 / 2 |

\| \`POST /admin/sponsorship-commitments/historical-audit/review\` | owner | déclaré | P06 | \`A/sponsorship-commitments/admin-http.ts:48\` | \`createSponsorshipCommitmentsHttpHandler\` | 1 / 2 |

\| \`POST /admin/sponsorship-commitments/adjust\` | owner | déclaré | P06 | \`A/sponsorship-commitments/admin-http.ts:49\` | \`createSponsorshipCommitmentsHttpHandler\` | 1 / 3 |

\| \`POST /admin/sponsorship-commitments/timing\` | owner | déclaré | P06 | \`A/sponsorship-timing/admin-http.ts:26\` | \`createSponsorshipTimingHttpHandler\` | 1 / 1 |
