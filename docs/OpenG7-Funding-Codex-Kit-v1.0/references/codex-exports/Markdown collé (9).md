**# Quinze parcours métier**



Révision \`f18d82c0130b\`. Les [préfixes]\(README.md) localisent le code. Les paragraphes décrivent les enchaînements déduits des branches et des contrats. Les listes indiquent les repères à inspecter, y compris les consommateurs de lecture et les variantes. Elles ne décrivent pas une pile d’appels unique. Les méthodes du [registre HTTP]\(SECURITY-MAPPING.md) portent les contrôles de rôle.



Les invariants reprennent les [règles financières]\(../../development/financial-rules.md) et les [règles de commandite]\(../../development/sponsorship-rules.md). Les tests sont des fichiers associés avec ligne de première déclaration détectée. Leur présence ne garantit pas chaque transition. Les scénarios « À démontrer » sont des exigences de parité proposées dont la couverture complète reste inconnue.



**## J01 · Contribution**



Choix, consentement et tentative → réponse mock ou redirection → retour en attente de confirmation. La recherche de référence constitue une lecture distincte.



**\*\*Entrées\*\*** \`/\`, \`/en\`. Surface de référence proposée \`public\`.



**\*\*Contrats HTTP\*\*** \`POST /checkout-sessions\` · \`POST /reference-lookup\`.



\- \`W/pages/funding-page/funding-page.component.ts:44–399\` \`FundingPageComponent\`

\- \`W/services/funding-public.client.ts:93–154\` \`FundingPublicClient.startCheckout\`

\- \`C/checkout.ts:19–27\` \`CheckoutRequest\`

\- \`A/public-payments.http.ts:101–605\` \`createPublicPaymentsHttpHandler\`

\- \`A/checkout-operations.service.ts:61–269\` \`createDurableCheckoutService\`

\- \`W/services/checkout-status-monitor.service.ts:9–123\` \`CheckoutStatusMonitor\`



**\*\*Invariant\*\*** Conserver clé de tentative et devise. La reprise depuis le navigateur ne crédite jamais le Fonds. Voir J03.



**\*\*Tests associés\*\*** \`T/checkout-attempts.test.mjs:85\`, \`T/integration/checkout-idempotency.integration.mjs:153\`, \`T/playwright/checkout-response-recovery-acceptance.spec.ts:35\`.



**\*\*À démontrer\*\*** Fermer deux onglets en cours de redirection, revenir en anglais et comparer les références.



**## J02 · Commandite**



Offre chiffrée et versionnée → acceptation et gel au Checkout → paiement confirmé → suivi des engagements. La reconnaissance publique attend ses décisions propres.



**\*\*Entrées\*\*** \`/fonds-des-batisseurs\`, \`/admin/fundraiser/sponsors\`. Surface de référence proposée \`P06\`.



**\*\*Contrats HTTP\*\*** \`GET /sponsorship-offer\` · \`POST /checkout-sessions\` · \`GET /admin/sponsorships\`.



\- \`W/pages/funding-page/funding-page.component.ts:44–399\` \`FundingPageComponent\`

\- \`W/services/funding-public.client.ts:31–73\` \`FundingPublicClient.sponsorshipOffer\`

\- \`C/sponsorship-offers.ts:33–38\` \`SponsorshipOfferSnapshot\`

\- \`A/sponsorship-commitments/offers.ts:60–78\` \`validateSponsorshipOfferAcceptance\`

\- \`A/sponsorship-commitments/offers.ts:81–105\` \`recordCheckoutSponsorshipOffer\`

\- \`A/stripe-webhook/sponsorship-payment-finalization.ts:32–122\` \`finalizeSponsorshipPayment\`

\- \`W/pages/admin-sponsors-page/admin-sponsors-page.component.ts:1428–1437\` \`AdminSponsorsPageComponent\`



**\*\*Invariant\*\*** Préserver empreinte, format, bénéficiaire, canal et occurrence à la reprise, y compris si le tarif courant change.



**\*\*Tests associés\*\*** \`T/integration/sponsorship-commitments.integration.mjs:29\`, \`T/integration/sponsorship-invoice-benefits.integration.mjs:52\`.



**\*\*À démontrer\*\*** Changer la politique affichée entre devis, reprise et webhook puis comparer les engagements.



**## J03 · Paiement Stripe**



Stripe.Event signé → contrôle du périmètre → traitement durable. checkout.session.completed et les événements asynchrones empruntent le chemin Checkout. payment_intent.succeeded et charge.updated alimentent les faits financiers.



**\*\*Entrées\*\*** \`/\`, \`/admin/fundraiser/contributions\`. Surface de référence proposée \`P07\`.



**\*\*Contrats HTTP\*\*** \`POST /stripe/webhook\` · \`GET /admin/payment-journey\`.



\- \`W/services/checkout-status-monitor.service.ts:9–123\` \`CheckoutStatusMonitor\`

\- \`A/stripe-webhook.service.ts:67–144\` \`processStripeWebhook\`

\- \`A/stripe-events.repository.ts:21–146\` \`withStripeEventProcessing\`

\- \`A/stripe-webhook/checkout-handlers.ts:53–100\` \`handleStripeCheckoutEvent\`

\- \`A/stripe-webhook/financial-handlers.ts:32–263\` \`handleStripeFinancialEvent\`

\- \`C/checkout.ts:41\` \`CheckoutResult\`

\- \`W/pages/admin-contributions-page/admin-contributions-page.component.ts:44–345\` \`AdminContributionsPageComponent\`



**\*\*Invariant\*\*** Ignoré, doublon, traitement déjà en cours (503) et erreur de signature (400) ont des sens différents. Ne pas déduire les frais définitifs du retour.



**\*\*Tests associés\*\*** \`T/stripe-webhook-http.test.mjs:73\`, \`T/stripe-webhook-recovery.test.mjs:22\`, \`T/integration/stripe-reconciliation-regressions.integration.mjs:239\`.



**\*\*À démontrer\*\*** Rapprocher une tentative reprise et des événements retardés avec les deux vues du registre.



**## J04 · Facturation**



Commandite admissible → recherche de pièce existante ou émission → consultation, PDF et renvoi distincts.



**\*\*Entrées\*\*** \`/admin/fundraiser/invoices\`. Surface de référence proposée \`P07\`.



**\*\*Contrats HTTP\*\*** \`GET /admin/sponsorship-invoices\` · \`GET /admin/sponsorship-invoices/pdf\` · \`POST /admin/sponsorship-invoices/resend\`.



\- \`A/stripe-webhook/sponsorship-payment-finalization.ts:32–122\` \`finalizeSponsorshipPayment\`

\- \`A/sponsorship-documents/invoices.write.ts:242–252\` \`createSponsorshipInvoiceForStripeSession\`

\- \`A/sponsorship-documents/invoices.write.ts:75–240\` \`issueSponsorshipInvoice\`

\- \`C/sponsorship-documents.ts:39–68\` \`AdminSponsorshipInvoiceRecord\`

\- \`W/services/funding-admin-documents.client.ts:23–204\` \`FundingAdminDocumentsClient\`

\- \`W/pages/admin-invoices-page/admin-invoices-page.component.ts:40–513\` \`AdminInvoicesPageComponent\`



**\*\*Invariant\*\*** Conserver numéro, instantané et lien de paiement. Séparer renvoi, backfill et remboursement. Un échec de courriel ne crée aucune nouvelle pièce.



**\*\*Tests associés\*\*** \`T/sponsorship-invoices-write.test.mjs:115\`, \`T/integration/sponsorship-invoice-benefits.integration.mjs:52\`.



**\*\*À démontrer\*\*** Comparer numéro et contenu après renvoi, changement de langue et reprise du backfill.



**## J05 · Qualification des engagements**



accepted_offer ou historical_unverified → qualification documentée qualified_historical pour le cas historique. États des occurrences distincts (pending, blocked, fulfilled, adjusted).



**\*\*Entrées\*\*** \`/admin/fundraiser/sponsors/quality\`, \`/admin/fundraiser/campaigns\`. Surface de référence proposée \`P06\`.



**\*\*Contrats HTTP\*\*** \`GET /admin/sponsorship-commitments/adoption-preview\` · \`POST /admin/sponsorship-commitments/qualify\` · \`POST /admin/sponsorship-commitments/adjust\`.



\- \`W/pages/admin-sponsors-quality-page/admin-sponsors-quality-page.component.ts:17–87\` \`AdminSponsorsQualityPageComponent\`

\- \`W/services/funding-admin-commitments.client.ts:16–72\` \`FundingAdminCommitmentsClient\`

\- \`C/sponsorship-commitments.ts:10–11\` \`SponsorshipCommitmentProvenance\`

\- \`C/sponsorship-commitments.ts:14–29\` \`SponsorshipObligation\`

\- \`A/sponsorship-commitments/qualification.ts:25–137\` \`qualifySponsorshipCommitment\`

\- \`A/sponsorship-commitments/adjustments.ts:23–168\` \`adjustSponsorshipObligation\`

\- \`W/pages/admin-campaigns-page/admin-campaigns-page.component.ts:60–471\` \`AdminCampaignsPageComponent\`



**\*\*Invariant\*\*** Le propriétaire qualifie ou ajuste. Préserver motif, version, audit et preuves. Une dispense ne constitue pas une livraison.



**\*\*Tests associés\*\*** \`T/sponsorship-historical-audit-http.test.mjs:24\`, \`T/integration/sponsorship-commitments.integration.mjs:29\`, \`T/admin-campaigns-store.test.mjs:174\`.



**\*\*À démontrer\*\*** Comparer les occurrences de même canal après adoption et retour depuis la Console.



**## J06 · Collecte des informations**



Demande opérateur → accès au suivi privé → brouillon ou envoi de détails. Les fichiers ont leur propre réception et leurs conditions d’usage.



**\*\*Entrées\*\*** \`/admin/fundraiser/sponsors\`, \`/fonds-des-batisseurs/suivi-commandite\`. Surface de référence proposée \`P06\`.



**\*\*Contrats HTTP\*\*** \`POST /admin/sponsorships/request-information\` · \`GET /sponsorship-followup\` · \`POST /sponsorship-followup/draft\` · \`POST /sponsorship-followup/details\` · \`POST /sponsorship-followup/media\`.



\- \`W/pages/admin-sponsors-page/admin-sponsors-page.component.ts:1428–1437\` \`AdminSponsorsPageComponent\`

\- \`W/services/funding-admin-sponsorships.client.ts:200–229\` \`FundingAdminSponsorshipsClient.requestSponsorshipInformation\`

\- \`W/pages/sponsorship-followup-page/sponsorship-followup-page.component.ts:33–141\` \`SponsorshipFollowupPageComponent\`

\- \`W/services/funding-sponsorship-followup.client.ts:19–337\` \`FundingSponsorshipFollowupClient\`

\- \`C/sponsorship-followup.ts:67–93\` \`SponsorshipFollowupResponse\`

\- \`A/sponsorship-followup.http.ts:84–502\` \`createSponsorshipFollowupHttpHandler\`



**\*\*Invariant\*\*** Ne jamais basculer vers le POST historique (410). Distinguer modification, consentement, validation du média et visibilité.



**\*\*Tests associés\*\*** \`T/sponsorship-followup-http.test.mjs:170\`, \`T/sponsorship-followup-media-http.test.mjs:288\`, \`T/playwright/sponsorship-followup.spec.ts:23\`.



**\*\*À démontrer\*\*** Expirer l’accès entre brouillon et pièce jointe puis reprendre sans dupliquer les fichiers.



**## J07 · Préparation Preflight**



Comptoir en lecture → demande explicite et mission en file → observation du transport et revue de proposition → adoption éventuelle. Le worker du connecteur et l’atelier ont des responsabilités distinctes.



**\*\*Entrées\*\*** \`/admin/fundraiser/preflight\`, \`/admin/fundraiser/engine-room\`. Surface de référence proposée \`P03\`.



**\*\*Contrats HTTP\*\*** \`GET /admin/preflight/desk\` · \`GET /admin/preflight/status\` · \`POST /admin/sponsorships/publication-workshop/prepare\` · \`POST /admin/sponsorships/publication-workshop/adopt\`.



\- \`W/pages/admin-preflight-page/admin-preflight-page.component.ts:47–521\` \`AdminPreflightPageComponent\`

\- \`W/services/funding-admin-publication-workshop.client.ts:18–123\` \`FundingAdminPublicationWorkshopClient\`

\- \`C/publication-workshop.ts:58–86\` \`PublicationWorkshopState\`

\- \`A/preflight/workshop.ts:58–702\` \`PublicationWorkshopService\`

\- \`A/preflight-worker.ts:56–74\` \`runPreflightWorker\`

\- \`W/pages/admin-engine-room-page/admin-engine-room-page.component.ts:86–972\` \`AdminEngineRoomPageComponent\`



**\*\*Invariant\*\*** Respecter source, droits, activation et évolution du dossier. Une mission obsolète peut devenir superseded. Aucune déduction de diffusion.



**\*\*Tests associés\*\*** \`T/integration/preflight-editorial-connector.integration.mjs:82\`, \`T/integration/admin-preflight-work-sessions.integration.mjs:206\`, \`T/playwright/admin-engine-room.spec.ts:141\`.



**\*\*À démontrer\*\*** Modifier le dossier pendant une mission puis rouvrir le même dossier par un lien historique.



**## J08 · Calendrier IA**



Contexte éligible → options bornées → relais de proposition → validation transactionnelle de la sélection → réservation ou replanification.



**\*\*Entrées\*\*** \`/admin/fundraiser/engine-room\`, \`/admin/fundraiser/publications/calendar\`. Surface de référence proposée \`P03\`.



**\*\*Contrats HTTP\*\*** \`GET /admin/engine-room\` · \`POST /admin/sponsorships/publication-workshop/calendar/confirm\` · \`POST /admin/sponsorships/publication-workshop/calendar/replan\`.



\- \`W/pages/admin-engine-room-page/admin-engine-room-page.component.ts:86–972\` \`AdminEngineRoomPageComponent\`

\- \`W/services/funding-admin-publication-workshop.client.ts:18–123\` \`FundingAdminPublicationWorkshopClient\`

\- \`C/calendar-ai.ts:79–90\` \`CalendarAiConfirmRequest\`

\- \`A/preflight/calendar-ai-queue.ts:14–62\` \`enqueueCalendarAi\`

\- \`A/preflight/calendar-options.ts:33–66\` \`allocateCalendarOptions\`

\- \`A/preflight/calendar-relay.ts:59–228\` \`createCalendarAiRelay\`

\- \`A/preflight/calendar-plan.ts:119–210\` \`validateSelectedSlots\`

\- \`A/preflight/calendar-confirmation.ts:52–460\` \`confirmCalendarReservation\`



**\*\*Invariant\*\*** Quatre options au maximum par obligation. Collisions et absence de place restent explicites. Le chemin de simulation avec autorisation explicite a des contrôles supplémentaires.



**\*\*Tests associés\*\*** \`T/calendar-ai.test.mjs:40\`, \`T/integration/calendar-ai.integration.mjs:37\`, \`T/integration/calendar-ai-handoff.integration.mjs:40\`.



**\*\*À démontrer\*\*** Faire concourir deux réservations sur le même instant avec décalage horaire et vérifier la source retenue.



**## J09 · Décision humaine**



Sélection et confirmation → executing → completed, failed ou uncertain. Examiner et reconnaître un incident ne relance aucune commande.



**\*\*Entrées\*\*** \`/admin/fundraiser/pilotage\`, \`/admin/fundraiser/attention\`, \`/admin/fundraiser/campaigns\`. Surface de référence proposée \`P04\`.



**\*\*Contrats HTTP\*\*** \`GET /admin/pilotage\` · \`POST /admin/pilotage/command\` · \`GET /admin/pilotage/receipt\` · \`POST /admin/pilotage/receipt\`.



\- \`W/components/admin-pilotage/admin-decision-console.component.ts:19–81\` \`AdminDecisionConsoleComponent\`

\- \`W/pages/admin-pilotage-page/admin-pilotage-page.component.ts:110–1367\` \`AdminPilotagePageComponent\`

\- \`W/services/funding-admin-pilotage.client.ts:15–119\` \`FundingAdminPilotageClient\`

\- \`C/admin-pilotage.ts:76–99\` \`PilotCommand\`

\- \`C/admin-pilotage.ts:100–107\` \`PilotReceipt\`

\- \`A/admin-pilotage/command-policy.ts:26–203\` \`parsePilotCommand\`

\- \`A/admin-pilotage/receipts.ts:95–178\` \`AdminPilotageReceipts.command\`

\- \`A/admin-pilotage/execution.ts:26–266\` \`AdminPilotageExecution\`



**\*\*Invariant\*\*** Préserver auteur, requestId, cible, version et confirmation. Chaque vue conserve également ses propres lectures et commandes de domaine.



**\*\*Tests associés\*\*** \`T/admin-pilotage-receipts.test.mjs:138\`, \`T/admin-pilotage-command-policy.test.mjs:47\`, \`T/playwright/admin-attention.spec.ts:217\`, \`T/identity/admin-campaigns-journey.spec.ts:61\`.



**\*\*À démontrer\*\*** Changer de session pendant une reprise et refuser le reçu d’un autre acteur.



**## J10 · Autorisation de publication**



Deux points de commande. Édition → draft et révocation. Approbation sur version courante → approved avec instantané des obligations. La revue conjointe peut garder la fiche masquée.



**\*\*Entrées\*\*** \`/admin/fundraiser/pilotage\`, \`/admin/fundraiser/publications/automation\`. Surface de référence proposée \`P04\`.



**\*\*Contrats HTTP\*\*** \`POST /admin/pilotage/command\` · \`POST /admin/publication-automation\` · \`POST /admin/sponsorships/website-visibility\`.



\- \`W/pages/admin-pilotage-page/admin-pilotage-page.component.ts:110–1367\` \`AdminPilotagePageComponent\`

\- \`W/pages/admin-publication-automation-page/admin-publication-automation-page.component.ts:41–422\` \`AdminPublicationAutomationPageComponent\`

\- \`W/services/funding-admin-publications.client.ts:36–638\` \`FundingAdminPublicationsClient\`

\- \`C/publication-automation.ts:341–419\` \`PublicationAutomationCommand\`

\- \`A/admin-pilotage/execution.ts:26–266\` \`AdminPilotageExecution\`

\- \`A/publication-automation/commands.ts:620–644\` \`command\`

\- \`A/publication-automation/preflight.ts:48–119\` \`ready\`



**\*\*Invariant\*\*** Conserver la différence de droits entre les deux entrées. Valider média, texte, source, modération, canal, compte, mode et date. Visibilité Web indépendante.



**\*\*Tests associés\*\*** \`T/publication-automation-commands.test.mjs:197\`, \`T/integration/publication-calendar-authorization.integration.mjs:20\`, \`T/admin-pilotage-execution.test.mjs:129\`.



**\*\*À démontrer\*\*** Comparer les droits du même opérateur depuis la Console et la commande directe, puis modifier le média.



**## J11 · Exécution**



Le worker prend une livraison éligible sous contrôle de version. approved → publishing → published après finalisation, avec chemins blocked ou uncertain. Les GET servent à superviser.



**\*\*Entrées\*\*** \`/admin/fundraiser/engine-room\`, \`/admin/fundraiser/publications/automation\`. Surface de référence proposée \`P03\`.



**\*\*Contrats HTTP\*\*** \`GET /admin/engine-room\` · \`GET /admin/publication-automation\`.



\- \`W/pages/admin-engine-room-page/admin-engine-room-page.component.ts:86–972\` \`AdminEngineRoomPageComponent\`

\- \`W/services/funding-admin-engine-room.client.ts:8–182\` \`FundingAdminEngineRoomClient\`

\- \`C/publication-automation.ts:41–49\` \`PublicationDeliveryStatus\`

\- \`A/api-background-workers.ts:169–177\` \`runPublicationWorker\`

\- \`A/publication-automation/service.ts:55–375\` \`PublicationAutomationService\`

\- \`A/publication-automation/delivery-execution.ts:24–89\` \`executeDelivery\`

\- \`A/publication-automation/delivery-outcomes.ts:153–236\` \`handleDeliveryFailure\`



**\*\*Invariant\*\*** Revérifier pause, possession, contenu et configuration avant envoi. Séparer observation du fournisseur et finalisation. Examiner toute ambiguïté.



**\*\*Tests associés\*\*** \`T/publication-automation-delivery-worker.test.mjs:422\`, \`T/integration/publication-automation.integration.mjs:38\`.



**\*\*À démontrer\*\*** Couper après observation externe et avant validation locale. Vérifier le compteur d’envois après redémarrage.



**## J12 · Preuve de livraison**



Reconnaissance sociale live avec lot et instantané → preuve par obligation → fulfilled et notification. Le Web possède un chemin distinct d’observation et de durée.



**\*\*Entrées\*\*** \`/admin/fundraiser/sponsors\`, \`/admin/fundraiser/campaigns\`. Surface de référence proposée \`P06\`.



**\*\*Contrats HTTP\*\*** \`GET /admin/sponsorships/progress\` · \`GET /admin/campaigns\`.



\- \`W/pages/admin-sponsors-page/admin-sponsors-page.component.ts:1428–1437\` \`AdminSponsorsPageComponent\`

\- \`W/services/funding-admin-sponsorships.client.ts:162–198\` \`FundingAdminSponsorshipsClient.getSponsorshipProgress\`

\- \`C/sponsorship-fulfilment.ts:7–19\` \`SponsorshipFulfilmentEvidence\`

\- \`A/sponsorship-fulfilment/evidence.ts:19–53\` \`recordSocialFulfilment\`

\- \`A/sponsorship-fulfilment/evidence-write.ts:32–121\` \`fulfil\`

\- \`A/sponsorship-fulfilment/website-evidence.ts:327–474\` \`recordWebsiteFulfilment\`

\- \`W/pages/admin-campaigns-page/admin-campaigns-page.component.ts:60–471\` \`AdminCampaignsPageComponent\`



**\*\*Invariant\*\*** Une simulation ou une publication sans lot libère les réservations dans recordSocialFulfilment. Préserver unicité et visibilité observée séparément.



**\*\*Tests associés\*\*** \`T/integration/sponsorship-fulfilment.integration.mjs:32\`, \`T/integration/publication-reconciliation-visibility.integration.mjs:14\`.



**\*\*À démontrer\*\*** Rendre une preuve visible depuis deux vues puis masquer la fiche sans perdre le fait historique.



**## J13 · Remboursement et note de crédit**



Demande propriétaire → opération tracée → réponse et événements Stripe à rapprocher → compensation et avoir liés au remboursement admissible.



**\*\*Entrées\*\*** \`/admin/fundraiser/sponsors\`, \`/admin/fundraiser/invoices\`. Surface de référence proposée \`P06\`.



**\*\*Contrats HTTP\*\*** \`POST /admin/sponsorships/refund\` · \`POST /stripe/webhook\` · \`GET /admin/sponsorship-credit-notes/pdf\`.



\- \`W/pages/admin-sponsors-page/admin-sponsors-page.component.ts:1428–1437\` \`AdminSponsorsPageComponent\`

\- \`W/services/funding-admin-sponsorships.client.ts:583–610\` \`FundingAdminSponsorshipsClient.refundSponsorship\`

\- \`C/sponsorship-contracts.ts:160–170\` \`AdminSponsorshipRefundRequest\`

\- \`A/admin-sponsorship-refund.http.ts:114–580\` \`createAdminSponsorshipRefundHttpHandler\`

\- \`A/sponsorship-refund-operations.ts:30–102\` \`beginSponsorshipRefundOperation\`

\- \`A/stripe-webhook/refund-handlers.ts:121–158\` \`handleStripeRefundEvent\`

\- \`A/sponsorship-documents/credit-notes.repository.ts:52–191\` \`createSponsorshipCreditNoteForRefund\`

\- \`C/sponsorship-documents.ts:8–37\` \`AdminSponsorshipCreditNoteRecord\`



**\*\*Invariant\*\*** Les notifications retardées nécessitent une relecture des faits. Séparer avoir, mouvement monétaire, état du dossier et courriel.



**\*\*Tests associés\*\*** \`T/admin-sponsorship-refund-http.test.mjs:228\`, \`T/integration/stripe-refund-events.integration.mjs:190\`, \`T/playwright/refund-status-recovery-acceptance.spec.ts:50\`.



**\*\*À démontrer\*\*** Simuler un remboursement partiel et un événement ancien après succès, vérifier les pièces et soldes par devise.



**## J14 · Transparence financière**



Faits financiers et allocations publiables → projection selon source → lecture publique. La mutation des dépenses reste séparée de cette projection et de Rapports.



**\*\*Entrées\*\*** \`/fonds-des-batisseurs/transparence\`, \`/admin/fundraiser/transparency\`, \`/admin/fundraiser/expenses\`. Surface de référence proposée \`P21\`.



**\*\*Contrats HTTP\*\*** \`GET /public/fund-transparency\` · \`GET /admin/transparency\` · \`POST /admin/expenses/update\`.



\- \`W/pages/funding-transparency-page/funding-transparency-page.component.ts:28–429\` \`FundingTransparencyPageComponent\`

\- \`W/services/fund-transparency.service.ts:10–32\` \`FundTransparencyService\`

\- \`C/public-funding.ts:72–89\` \`FundTransparencyPublicResponse\`

\- \`A/public-funding.http.ts:44–194\` \`createPublicFundingHttpHandler\`

\- \`A/fund-transparency-summary.repository.ts:483–510\` \`getPublicTransparencySummary\`

\- \`A/stripe-transparency/projection.ts:91–147\` \`projectStripeTransparency\`

\- \`W/pages/admin-transparency-page/admin-transparency-page.component.ts:27–125\` \`AdminTransparencyPageComponent\`

\- \`W/pages/admin-expenses-page/admin-expenses-page.component.ts:42–524\` \`AdminExpensesPageComponent\`



**\*\*Invariant\*\*** Préserver provenance, estimations, devise et filtres de publication. Ne pas compter un virement bancaire comme une dépense.



**\*\*Tests associés\*\*** \`T/integration/funding-transparency.integration.mjs:7\`, \`T/integration/payout-transparency.integration.mjs:30\`, \`T/playwright/funding-transparency-public.spec.ts:91\`.



**\*\*À démontrer\*\*** Rapprocher les deux projections avec frais retardés, remboursements et allocation privée.



**## J15 · Audit et réconciliation**



Incident → recherche d’entrée, reçu et observations → décision dans le domaine concerné → trace du résultat. La consultation du journal ne réalise aucune réparation.



**\*\*Entrées\*\*** \`/admin/fundraiser/audit\`, \`/admin/fundraiser/email-queue\`, \`/admin/fundraiser/publications/automation\`. Surface de référence proposée \`P10\`.



**\*\*Contrats HTTP\*\*** \`GET /admin/audit-log\` · \`POST /admin/email-queue/reconcile\` · \`GET /admin/publication-automation/incidents\` · \`POST /admin/publication-automation\`.



\- \`W/pages/admin-audit-page/admin-audit-page.component.ts:183–197\` \`AdminAuditPageComponent\`

\- \`W/services/funding-admin-diagnostics.client.ts:20–110\` \`FundingAdminDiagnosticsClient\`

\- \`C/admin-audit.ts:1–10\` \`AdminAuditLogEntry\`

\- \`A/admin-audit.http.ts:25–64\` \`createAdminAuditHttpHandler\`

\- \`A/fund-admin-audit.repository.ts:107–153\` \`listAdminAuditLog\`

\- \`A/publication-automation/reconciliation.ts:91–167\` \`reconcileDelivery\`

\- \`W/services/funding-admin-operations.client.ts:20–217\` \`FundingAdminOperationsClient\`



**\*\*Invariant\*\*** Conserver filtre local, entryId, acteur et raison. Courriel, Stripe et diffusion ont des reprises distinctes. Absence de preuve de succès ≠ autorisation de rejouer.



**\*\*Tests associés\*\*** \`T/admin-audit-http.test.mjs:57\`, \`T/playwright/admin-audit-ui.spec.ts:93\`, \`T/identity/email-uncertain-reconciliation-journey.spec.ts:19\`, \`T/integration/stripe-reconciliation-regressions.integration.mjs:239\`.



**\*\*À démontrer\*\*** Retrouver une entrée hors de la liste des cent dernières et vérifier la reprise dans le domaine source.
