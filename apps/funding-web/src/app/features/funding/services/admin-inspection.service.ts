import { Injectable, inject, signal, type Signal } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import type {
  AdminAuditLogEntry,
  AdminExpenseRecord,
  AdminSponsorshipRecord
} from '@openg7/funding-core';

import type { EmailDeliveryDetail } from '../models/admin-email-delivery.js';

export interface InspectionField {
  readonly label: string;
  readonly value: string | number | null;
  readonly currency?: string;
}

interface InspectionTarget {
  readonly id: string;
  readonly fullUrl: string;
  readonly history?: readonly AdminAuditLogEntry[];
  readonly externalUrl?: string | null;
  readonly alt?: string;
  readonly contributionId?: string;
}

// An email inspection must track the current row instead of retaining a copy of its fields.
export type AdminInspection = InspectionTarget &
  (
    | {
        readonly kind: 'email';
        readonly delivery: Signal<EmailDeliveryDetail | null>;
        readonly fields?: never;
      }
    | {
        readonly kind:
          'invoice' | 'audit' | 'proof' | 'media' | 'history' | 'stripe';
        readonly fields?: readonly InspectionField[];
        readonly delivery?: never;
      }
  );

/** Transient admin inspection context; never stored in a URL or browser storage. */
@Injectable({ providedIn: 'root' })
export class AdminInspectionService {
  private readonly router = inject(Router);
  readonly current = signal<AdminInspection | null>(null);
  constructor() {
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationStart) this.close();
    });
  }
  close(): void {
    this.current.set(null);
  }
  invoice(id: string, contributionId: string): void {
    this.current.set({
      kind: 'invoice',
      id,
      contributionId,
      fullUrl: '/admin/fundraiser/invoices?contributionId=' + contributionId
    });
  }
  stripe(id: string, fullUrl: string): void {
    this.current.set({ kind: 'stripe', id, fullUrl });
  }
  email(id: string, delivery: Signal<EmailDeliveryDetail | null>): void {
    this.current.set({
      kind: 'email',
      id,
      fullUrl:
        '/admin/fundraiser/email-queue?messageId=' + encodeURIComponent(id),
      delivery
    });
  }
  audit(entry: AdminAuditLogEntry): void {
    this.current.set({
      kind: 'audit',
      id: entry.id,
      fullUrl: '/admin/fundraiser/audit?entryId=' + entry.id,
      history: [entry]
    });
  }
  history(sponsorship: AdminSponsorshipRecord): void {
    this.current.set({
      kind: 'history',
      id: sponsorship.id,
      fullUrl:
        '/admin/fundraiser/sponsors?sponsorshipId=' +
        sponsorship.id +
        '&tab=audit',
      history: sponsorship.admin_audit_entries
    });
  }
  proof(expense: AdminExpenseRecord): void {
    this.current.set({
      kind: 'proof',
      id: expense.id,
      fullUrl: '/admin/fundraiser/expenses?expenseId=' + expense.id,
      externalUrl: this.safeExternalUrl(expense.proof_url),
      fields: [
        { label: 'project', value: expense.project_name },
        { label: 'description', value: expense.public_description },
        { label: 'source', value: expense.proof_source },
        { label: 'publishedAt', value: expense.proof_published_at },
        {
          label: 'amount',
          value: expense.amount_allocated,
          currency: expense.currency
        },
        { label: 'currency', value: expense.currency }
      ]
    });
  }
  media(id: string, contributionId: string, alt: string): void {
    this.current.set({
      kind: 'media',
      id,
      contributionId,
      alt,
      fullUrl:
        '/admin/fundraiser/sponsors?sponsorshipId=' +
        contributionId +
        '&tab=media'
    });
  }
  private safeExternalUrl(value: string | null): string | null {
    if (!value) return null;
    try {
      const url = new URL(value);
      return ['https:', 'http:'].includes(url.protocol) &&
        !url.username &&
        !url.password
        ? url.href
        : null;
    } catch {
      return null;
    }
  }
}
