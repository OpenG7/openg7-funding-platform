import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
  type OnInit
} from '@angular/core';
import type {
  AdminPreflightWorkSession,
  AdminServiceApprovalBatch,
  AdminServicePreparationDecision,
  AdminServicePreparationReceipt
} from '@openg7/funding-core';

import { fundingAdminIdentityKey } from '../../services/funding-admin-identity-key.js';
import { AdminDashboardRequestError } from '../../services/funding-admin-session.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';

import type { SandboxApprovalItem } from './engine-sandbox-publications.component.js';

interface Review {
  item: SandboxApprovalItem;
  receipt: AdminServicePreparationReceipt;
  status:
    'ready' | 'missing' | 'blocked' | 'decided' | 'confirmed' | 'unverified';
}

type ApprovalSelection = AdminServiceApprovalBatch['services'];

function matchesDraft(
  receipt: AdminServicePreparationReceipt,
  decision: AdminServicePreparationDecision | null
) {
  return (
    decision?.decision === 'approved' &&
    decision.contributionId === receipt.contributionId &&
    decision.obligationId === receipt.service.id &&
    decision.contentVersion === receipt.contentVersion &&
    decision.draftId === receipt.draft?.id &&
    decision.draftVersion === receipt.draft.version
  );
}

/** Explicit review of a fixed set of private service versions in one sandbox order. */
@Component({
  selector: 'openg7-engine-service-approvals',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './engine-service-approvals.component.html',
  styleUrls: [
    '../admin-ui/admin-controls.css',
    './engine-service-approvals.component.css'
  ]
})
export class EngineServiceApprovalsComponent implements OnInit {
  readonly contributionId = input.required<string>();
  readonly services = input.required<readonly SandboxApprovalItem[]>();
  readonly examine = output<string>();
  readonly changed = output<void>();
  private readonly admin = inject(FundingAdminService);
  private readonly i18n = inject(FundingI18nService);
  private readonly identity = fundingAdminIdentityKey(this.admin);
  private readonly controller = new AbortController();
  private retry?: ApprovalSelection;
  private reviewedSession: Pick<
    AdminPreflightWorkSession,
    'id' | 'revision'
  > | null = null;
  private readonly injector = inject(Injector);
  private readonly feedback = viewChild<ElementRef<HTMLElement>>('feedback');
  readonly rows = signal<readonly Review[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<
    | 'readError'
    | 'interrupted'
    | 'conflict'
    | 'inactive'
    | 'sessionChanged'
    | 'forbidden'
    | null
  >(null);
  readonly ready = computed(() =>
    this.rows().filter((row) => row.status === 'ready')
  );
  readonly confirmed = computed(
    () => this.rows().filter((row) => row.status === 'confirmed').length
  );
  readonly canConfirm = computed(
    () =>
      !this.loading() &&
      !this.saving() &&
      !this.error() &&
      this.ready().length > 0
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.controller.abort());
  }
  ngOnInit(): void {
    void this.load();
  }
  t(key: string, params?: Record<string, number>): string {
    return this.i18n.t(
      'admin.engineRoom.cockpit.simulation.publications.approval.' + key,
      params
    );
  }
  private current(): boolean {
    return (
      !this.controller.signal.aborted &&
      this.admin.hasValidAdminSession() &&
      this.admin.identity()?.role !== 'reader' &&
      fundingAdminIdentityKey(this.admin) === this.identity
    );
  }
  private async readSession() {
    const { current } = await this.admin.preflightWorkSessions.read(
      undefined,
      undefined,
      this.controller.signal
    );
    return current;
  }
  private checkpointAllows(
    session: AdminPreflightWorkSession | null,
    receipt: AdminServicePreparationReceipt
  ): boolean {
    const item = session?.items.find(
      (entry) =>
        entry.contributionId === receipt.contributionId &&
        entry.obligationId === receipt.service.id
    );
    return (
      !item ||
      (!item.checkpoint.pendingDecision &&
        item.observedVersion === receipt.version)
    );
  }
  private handleAccessDenied(error: unknown): boolean {
    if (
      !(error instanceof AdminDashboardRequestError) ||
      (error.status !== 403 && error.status !== 401)
    )
      return false;
    const client = this.admin.preflightExamination;
    const pending = client.pendingApproval(this.contributionId());
    if (pending && fundingAdminIdentityKey(this.admin) === this.identity)
      client.forgetApproval(this.contributionId(), pending);
    this.retry = undefined;
    this.rows.set([]);
    this.reviewedSession = null;
    this.error.set('forbidden');
    return true;
  }
  async load(): Promise<void> {
    if (this.loading() || this.saving() || !this.current()) return;
    this.loading.set(true);
    this.retry = undefined;
    this.rows.set([]);
    this.error.set(null);
    try {
      const current = await this.readSession();
      if (!this.current()) return;
      this.reviewedSession = current && {
        id: current.id,
        revision: current.revision
      };
      if (current && current.status !== 'active') this.error.set('inactive');
      const rows: Review[] = [];
      // Keep reads bounded and never add cards arriving after the shortcut was clicked.
      const items = this.services();
      for (let i = 0; i < items.length; i += 4) {
        const group = await Promise.all(
          items.slice(i, i + 4).map(async (item): Promise<Review> => {
            const receipt = await this.admin.preflightExamination.read(
              this.contributionId(),
              item.id,
              this.controller.signal
            );
            const { service, draft } = receipt;
            if (
              service.channel !== item.channel ||
              service.target !== item.target ||
              service.ordinal !== item.ordinal ||
              (item.format && service.format !== item.format) ||
              (draft &&
                (draft.channel !== item.channel ||
                  draft.target !== item.target))
            ) {
              throw new Error('PREPARATION_RESPONSE_MISMATCH');
            }
            const ready =
              receipt.canApprove &&
              receipt.canDecide &&
              draft &&
              !receipt.blockers.length &&
              service.obligationState === 'pending' &&
              this.checkpointAllows(current, receipt);
            return {
              item,
              receipt,
              status: receipt.decision
                ? 'decided'
                : ready
                  ? 'ready'
                  : receipt.blockers.includes('service_draft_missing')
                    ? 'missing'
                    : 'blocked'
            };
          })
        );
        if (!this.current()) return;
        rows.push(...group);
      }
      await this.reconcile(rows);
      if (this.current()) this.rows.set(rows);
    } catch (error) {
      if (!this.handleAccessDenied(error) && this.current())
        this.error.set('readError');
    } finally {
      this.loading.set(false);
    }
  }

  private async reconcile(rows: Review[]): Promise<void> {
    const client = this.admin.preflightExamination;
    const id = this.contributionId();
    const pending = client.pendingApproval(id);
    if (!pending) return;
    const byId = new Map(rows.map((row) => [row.item.id, row]));
    let recorded = 0;
    let current = 0;
    for (const item of pending) {
      // A confirmed card may have disappeared since the panel was closed.
      const receipt =
        byId.get(item.obligationId)?.receipt ??
        (await client.read(id, item.obligationId, this.controller.signal));
      if (!this.current()) return;
      if (
        receipt.history.some(
          (entry) =>
            entry.requestId === item.requestId &&
            entry.contributionId === id &&
            entry.obligationId === item.obligationId &&
            entry.decision === 'approved'
        )
      )
        recorded++;
      if (
        receipt.decision?.requestId === item.requestId &&
        matchesDraft(receipt, receipt.decision)
      )
        current++;
    }
    if ((recorded || current) && recorded !== pending.length) {
      this.error.set('interrupted');
      return;
    }
    if (
      !recorded &&
      rows.filter((row) => row.status === 'ready').length === pending.length &&
      pending.every((item) => {
        const row = byId.get(item.obligationId);
        return (
          row?.status === 'ready' &&
          row.receipt.version === item.expectedVersion
        );
      })
    ) {
      this.retry = pending;
      return;
    }
    client.forgetApproval(id, pending);
    if (current === pending.length) {
      for (const item of pending) {
        const row = byId.get(item.obligationId);
        if (row) row.status = 'confirmed';
      }
    }
  }

  async confirm(): Promise<void> {
    if (!this.canConfirm() || !this.current()) return;
    const selected = this.ready();
    let submitted: ApprovalSelection | undefined;
    this.saving.set(true);
    try {
      const session = await this.readSession();
      if (!this.current()) return;
      if (session && session.status !== 'active') {
        this.error.set('inactive');
        return;
      }
      if (
        session?.id !== this.reviewedSession?.id ||
        session?.revision !== this.reviewedSession?.revision ||
        selected.some(({ receipt }) => !this.checkpointAllows(session, receipt))
      ) {
        this.error.set('sessionChanged');
        return;
      }
      const services =
        this.retry ??
        selected.map(({ item, receipt }) => ({
          obligationId: item.id,
          expectedVersion: receipt.version,
          requestId: crypto.randomUUID()
        }));
      submitted = services;
      const { decisions } = await this.admin.preflightExamination.approveAll({
        contributionId: this.contributionId(),
        confirmed: true,
        workSession: this.reviewedSession,
        services
      });
      if (!this.current()) return;
      if (
        !selected.every(({ receipt }) => {
          const decision = decisions.find(
            (entry) => entry.obligationId === receipt.service.id
          );
          return decision && matchesDraft(receipt, decision);
        })
      )
        throw new Error('PREPARATION_DECISION_UNVERIFIED');
      this.admin.preflightExamination.forgetApproval(
        this.contributionId(),
        services
      );
      this.retry = undefined;
      this.rows.update((rows) =>
        rows.map((row) =>
          row.status === 'ready' ? { ...row, status: 'confirmed' } : row
        )
      );
    } catch (error) {
      if (this.handleAccessDenied(error) || !this.current()) return;
      if (!submitted) {
        this.error.set('readError');
        return;
      }
      this.rows.update((rows) =>
        rows.map((row) =>
          row.status === 'ready' ? { ...row, status: 'unverified' } : row
        )
      );
      if (error instanceof AdminDashboardRequestError && error.status === 409) {
        this.admin.preflightExamination.forgetApproval(
          this.contributionId(),
          submitted
        );
        this.error.set(
          error.code === 'WORK_SESSION_VERSION_CONFLICT'
            ? 'sessionChanged'
            : 'conflict'
        );
      } else this.error.set('interrupted');
    } finally {
      this.saving.set(false);
      if (this.current()) {
        this.changed.emit();
        afterNextRender(() => this.feedback()?.nativeElement.focus(), {
          injector: this.injector
        });
      }
    }
  }
}
