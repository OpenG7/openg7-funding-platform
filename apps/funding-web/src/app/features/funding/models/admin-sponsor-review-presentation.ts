import type {
  AdminSponsorshipRefundWorkflowStatus,
  AdminSponsorshipRejectionRefundHandling,
  AdminSponsorshipReviewResult,
  SponsorshipReviewStatus
} from '@openg7/funding-core';

type Translate = (key: string, params?: Record<string, unknown>) => string;

export function sponsorReviewActionName(
  t: Translate,
  status: SponsorshipReviewStatus
): string {
  return t(
    status === 'approved'
      ? 'admin.messages.acceptation'
      : status === 'rejected'
        ? 'admin.messages.refus'
        : 'admin.messages.remise_en_attente'
  );
}

export function sponsorReviewSuccessMessage(
  t: Translate,
  status: SponsorshipReviewStatus
): string {
  return t(
    status === 'approved'
      ? 'admin.messages.action_confirmee_commandite_acceptee'
      : status === 'rejected'
        ? 'admin.messages.action_confirmee_commandite_refusee'
        : 'admin.messages.action_confirmee_commandite_remise_en_attente'
  );
}

export function sponsorRejectionNotificationResultLabel(
  t: Translate,
  result: AdminSponsorshipReviewResult
): string {
  if (!result.notification) return t('admin.messages.aucun_courriel_envoye');
  if (result.notification.sent)
    return t('admin.messages.courriel_envoye_au_commanditaire');
  if (result.notification.queued)
    return t('admin.messages.courriel_mis_en_file');
  return result.notification.error
    ? t('admin.messages.courriel_non_envoye_p0', {
        p0: result.notification.error
      })
    : t('admin.messages.courriel_non_envoye_');
}

export function sponsorRejectionRefundResultLabel(
  t: Translate,
  refundWorkflowStatusLabel: (
    status: AdminSponsorshipRefundWorkflowStatus
  ) => string,
  handling: AdminSponsorshipRejectionRefundHandling | undefined,
  workflowStatus?: AdminSponsorshipRefundWorkflowStatus
): string {
  const workflow = workflowStatus
    ? ` Suivi: ${refundWorkflowStatusLabel(workflowStatus)}.`
    : '';
  if (handling === 'manual_required')
    return t('admin.messages.remboursement_a_traiter_manuellement_p0', {
      p0: workflow
    });
  if (handling === 'manual_completed')
    return t('admin.messages.remboursement_marque_comme_deja_traite_p0', {
      p0: workflow
    });
  return '';
}

export function sponsorReviewNoteStateLabel(
  t: Translate,
  message: string,
  dirty: boolean,
  savedNote: string | null
): string {
  return (
    message ||
    t(
      'admin.dossier.noteEditor.' +
        (dirty ? 'unsaved' : savedNote?.trim() ? 'saved' : 'empty')
    )
  );
}
