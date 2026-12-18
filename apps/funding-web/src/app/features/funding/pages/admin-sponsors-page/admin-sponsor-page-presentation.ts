import type { AdminSponsorshipRecord } from '@openg7/funding-core';

export interface AdminSponsorPagePresentationPorts {
  translate(key: string): string;
  language(): string;
}

/** Route-level sponsorship status messages and locale formatting. */
export class AdminSponsorPagePresentation {
  constructor(private readonly ports: AdminSponsorPagePresentationPorts) {}

  reviewStatusLabel(
    status: AdminSponsorshipRecord['sponsor_review_status']
  ): string {
    if (status === 'approved')
      return this.ports.translate('admin.messages.approuvee');
    if (status === 'rejected')
      return this.ports.translate('admin.messages.refusee');
    return this.ports.translate('admin.legacy.en_attente');
  }

  paymentStatusLabel(status: string): string {
    if (status === 'paid') return this.ports.translate('admin.legacy.paye');
    if (status === 'refunded')
      return this.ports.translate('admin.legacy.rembourse');
    if (status === 'disputed')
      return this.ports.translate('admin.legacy.litige');
    if (status === 'failed')
      return this.ports.translate('admin.messages.echec_de_paiement');
    return this.ports.translate('admin.legacy.en_attente');
  }

  paymentEligibilityMessage(sponsorship: AdminSponsorshipRecord): string {
    if (sponsorship.sponsorship_refund_status === 'requested')
      return this.ports.translate(
        'admin.messages.remboursement_demande_traitez_le_dossier_ou_lancez_le_remboursement_stripe_guide'
      );
    if (sponsorship.sponsorship_refund_status === 'processing')
      return this.ports.translate(
        'admin.messages.remboursement_en_cours_attendez_la_confirmation_stripe_avant_de_relancer'
      );
    if (sponsorship.sponsorship_refund_status === 'completed')
      return this.ports.translate(
        sponsorship.payment_status === 'refunded'
          ? 'admin.messages.remboursement_complet_les_nouvelles_approbations_et_publications_publiques_sont_bloquees'
          : 'admin.messages.dernier_remboursement_complete_le_paiement_demeure_actif_pour_la_commandite'
      );
    if (sponsorship.sponsorship_refund_status === 'failed')
      return this.ports.translate(
        'admin.messages.derniere_tentative_de_remboursement_en_echec_le_remboursement_stripe_peut_etre_relance_apres_ve'
      );
    if (sponsorship.payment_status === 'refunded')
      return this.ports.translate(
        'admin.messages.paiement_rembourse_les_nouvelles_approbations_et_publications_publiques_sont_bloquees'
      );
    if (sponsorship.payment_status === 'disputed')
      return this.ports.translate(
        'admin.messages.paiement_conteste_la_visibilite_et_les_nouvelles_publications_sont_bloquees_jusqu_a_resolution'
      );
    return '';
  }

  formatAmount(amount: number, currency: string): string {
    return new Intl.NumberFormat(this.ports.language(), {
      currency: currency || 'CAD',
      style: 'currency'
    }).format(amount);
  }

  dateOnlyLabel(value: string | null): string {
    const date = this.validDate(value);
    return date
      ? new Intl.DateTimeFormat(this.ports.language(), {
          dateStyle: 'medium'
        }).format(date)
      : this.ports.translate('admin.dashboard.notAvailable');
  }

  dateTimeLabel(value: string | null): string {
    const date = this.validDate(value);
    return date
      ? new Intl.DateTimeFormat(this.ports.language(), {
          dateStyle: 'medium',
          timeStyle: 'short'
        }).format(date)
      : this.ports.translate('admin.dashboard.notAvailable');
  }

  private validDate(value: string | null): Date | null {
    if (!value) return null;
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? date : null;
  }
}
