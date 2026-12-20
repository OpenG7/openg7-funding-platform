import type {
  AdminCampaignItem,
  AdminDossierPreparationReceipt,
  AdminServicePreparationReceipt,
  AdminPreparationReceipt,
  SponsorshipOfferSnapshot
} from '@openg7/funding-core';

/** Synthetic immutable terms and private preparation; no real provider or payment. */
export const runId = '10000000-0000-4000-8000-000000001101';
export const observedAt = '2026-10-17T12:00:00.000Z';
export const approvedAt = '2026-10-17T12:05:00.000Z';
export const actor = 'synthetic-preparation-owner';
export const contributionId = (position: number) =>
  `10000000-0000-4000-8000-${String(1101 + position).padStart(12, '0')}`;

export function receipt(position: number): AdminPreparationReceipt {
  const id = contributionId(position);
  const website = position === 1;
  const amountMinor = [2500, 5000, 12500, 7500, 10000, 15000][position - 1]!;
  const acceptedOffer: SponsorshipOfferSnapshot = {
    version: 'synthetic-historical-offer-v1',
    amountMinor,
    currency: 'CAD',
    benefits: [
      website
        ? {
            id: 'website_mention',
            channel: 'website',
            target: 'openg7',
            quantity: 1,
            requiredElements: ['company_name', 'approved_presentation'],
            deadlineDays: null,
            durationDays: null
          }
        : {
            id: 'facebook_batch',
            channel: 'facebook',
            target: 'openg7',
            quantity: 2,
            format: 'collective_text',
            requiredElements: ['company_name', 'approved_presentation'],
            deadlineDays: 14,
            durationDays: null
          }
    ]
  };
  const missingConsent = position === 2;
  const examined = position <= 3;
  const incomplete = missingConsent || !examined;
  return {
    runId,
    position,
    totalCount: 6,
    processedCount: 3,
    contributionId: id,
    reference: `DEMO-PREP-${String(position).padStart(3, '0')}`,
    version: String(position).repeat(64),
    status: incomplete ? 'incomplete' : 'ready',
    payment: {
      amountMinor,
      currency: 'CAD',
      status: 'paid',
      confirmedAt: observedAt
    },
    acceptedOffer,
    balance: {
      contributionId: id,
      reference: `DEMO-PREP-${String(position).padStart(3, '0')}`,
      contributionType: 'sponsorship_interest',
      amountMinor,
      currency: 'CAD',
      paymentStatus: 'paid',
      version: 'synthetic-current-balance',
      status: 'action_required',
      expected: website ? 1 : 2,
      fulfilled: 0,
      waived: 0,
      outstanding: website ? 1 : 2,
      unknown: 0,
      reasons: ['publication_pending'],
      promisedBenefits: acceptedOffer.benefits,
      obligations: Array.from({ length: website ? 1 : 2 }, (_, index) => ({
        id: `synthetic-obligation-${position}-${index + 1}`,
        benefitId: website ? 'website_mention' : 'facebook_batch',
        channel: website ? 'website' : 'facebook',
        target: 'openg7',
        ordinal: index + 1,
        state: 'pending',
        version: 1,
        ...(website ? {} : { format: 'collective_text' as const })
      })),
      next: {
        reason: 'publication_pending',
        adminUrl: `/admin/fundraiser/sponsors?sponsorshipId=${id}`,
        target: 'sponsorship-dossier'
      }
    },
    checks: [
      {
        code: 'dossier_examined',
        state: examined ? 'complete' : 'missing'
      },
      { code: 'payment_confirmed', state: 'complete' },
      { code: 'accepted_offer', state: 'complete' },
      {
        code: 'content_prepared',
        state: incomplete ? 'missing' : 'complete'
      }
    ],
    authorizations: [
      {
        code: 'public_consent',
        state: missingConsent ? 'missing' : 'complete'
      },
      { code: 'sponsor_review', state: 'complete' },
      { code: 'moderation_review', state: 'complete' }
    ],
    drafts: incomplete
      ? []
      : [
          {
            id: `synthetic-private-draft-${position}`,
            kind: website ? 'website' : 'publication',
            version: website ? '1' : 'synthetic-draft-v1',
            title: `Texte exact synthétique ${position}`,
            body: `Présentation privée du dossier synthétique ${position}.`,
            disclosureText: website ? '' : 'Mention de commandite synthétique.',
            channel: website ? 'website' : 'facebook',
            target: 'openg7',
            status: website ? 'private' : 'draft',
            adminUrl: website
              ? `/admin/fundraiser/sponsors?sponsorshipId=${id}&tab=publication`
              : `/admin/fundraiser/publications/automation?sponsorshipId=${id}`
          }
        ],
    blockers: incomplete
      ? [
          {
            code: missingConsent
              ? 'public_consent_missing'
              : 'dossier_not_examined',
            adminUrl: `/admin/fundraiser/sponsors?sponsorshipId=${id}`
          }
        ]
      : [],
    canApprove: !incomplete,
    approval: null,
    approvalHistory: []
  };
}

const base = '/admin/fundraiser/preflight';
const at = '2026-11-05T14:00:00.000Z';
export const webBody = 'Présentation privée proposée pour le site Web.';

function service(
  index: number,
  dossierId: string,
  obligationIds: readonly string[]
): AdminCampaignItem {
  const channel = index === 0 ? 'website' : 'facebook';
  return {
    id: obligationIds[index]!,
    contributionId: dossierId,
    reference: 'SYNTHETIC-EXAM-001',
    companyName: 'Atelier synthétique de la Rivière',
    paidAt: at,
    channel,
    target: 'openg7',
    ordinal: 1,
    quantity: 1,
    format: channel === 'facebook' ? 'collective_text' : null,
    obligationState: 'pending',
    timing: null,
    preparation: {
      status: 'ready',
      version: '1'.repeat(64),
      approvedAt: null,
      blockers: []
    },
    workflow: {
      obligationId: obligationIds[index]!,
      channel,
      target: 'openg7',
      ordinal: 1,
      state: 'action_required',
      responsibility: 'admin',
      reason: 'publication_preparation_required',
      deliveryId: null,
      scheduledAt: null
    },
    content: {
      title: index === 0 ? 'SYNTHETIC WEB TITLE' : 'SYNTHETIC FACEBOOK TITLE',
      body: index === 0 ? webBody : 'Publication privée proposée pour Facebook.'
    },
    proof: null,
    adminUrl: `${base}?view=desk&sponsorshipId=${dossierId}&obligationId=${obligationIds[index]}`
  };
}

export function serviceReceipt(
  index: number,
  dossierId: string,
  obligationIds: readonly string[]
): AdminServicePreparationReceipt {
  const source = receipt(1);
  const services = [0, 1].map((i) => service(i, dossierId, obligationIds));
  const drafts = services.map((item) => ({
    id: 'synthetic-private-draft-' + item.channel,
    kind:
      item.channel === 'website'
        ? ('website' as const)
        : ('publication' as const),
    version: 'synthetic-content-v1',
    title: item.content!.title,
    body: item.content!.body,
    disclosureText: item.channel === 'website' ? '' : 'Commandite synthétique.',
    channel: item.channel,
    target: item.target,
    status: 'private',
    adminUrl: `/admin/fundraiser/sponsors?sponsorshipId=${dossierId}&tab=publication`
  }));
  const dossier: AdminDossierPreparationReceipt = {
    context: 'dossier',
    contributionId: dossierId,
    reference: services[0]!.reference,
    version: source.version,
    status: 'ready',
    payment: source.payment,
    acceptedOffer: {
      ...source.acceptedOffer!,
      benefits: [
        ...source.acceptedOffer!.benefits,
        {
          id: 'facebook_batch',
          channel: 'facebook',
          target: 'openg7',
          quantity: 1,
          format: 'collective_text',
          requiredElements: ['company_name', 'approved_presentation'],
          deadlineDays: 14,
          durationDays: null
        }
      ]
    },
    balance: {
      ...source.balance!,
      expected: 2,
      outstanding: 2,
      obligations: services.map((item) => ({
        id: item.id,
        benefitId:
          item.channel === 'website' ? 'website_mention' : 'facebook_batch',
        channel: item.channel,
        target: item.target,
        ordinal: 1,
        state: 'pending',
        version: 1,
        ...(item.format ? { format: item.format } : {})
      }))
    },
    checks: source.checks.filter((check) => check.code !== 'dossier_examined'),
    authorizations: source.authorizations,
    drafts,
    blockers: [],
    canApprove: true,
    approval: null,
    approvalHistory: []
  };
  return {
    context: 'service',
    generatedAt: at,
    contributionId: dossierId,
    reference: services[index]!.reference,
    companyName: services[index]!.companyName,
    version: 'a'.repeat(64),
    contentVersion: 'c'.repeat(64),
    status: 'ready',
    service: services[index]!,
    siblings: services,
    draft: drafts[index]!,
    dossier,
    checks: dossier.checks,
    blockers: [],
    canApprove: true,
    canDecide: true,
    decision: null,
    history: [],
    provenance: {
      origin: 'funding',
      preflightLink: 'unverified',
      preparedAt: at
    },
    links: {
      dossier: `/admin/fundraiser/sponsors?sponsorshipId=${dossierId}&tab=publication`,
      media: `/admin/fundraiser/sponsors?sponsorshipId=${dossierId}&tab=media`,
      edit: `/admin/fundraiser/sponsors?sponsorshipId=${dossierId}&tab=publication`,
      delivery: `/admin/fundraiser/campaigns?sponsorshipId=${dossierId}&obligationId=${obligationIds[index]}`,
      evidence: `/admin/fundraiser/campaigns?sponsorshipId=${dossierId}&obligationId=${obligationIds[index]}`
    }
  };
}
