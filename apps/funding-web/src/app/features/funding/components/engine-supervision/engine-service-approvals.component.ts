import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  untracked,
  inject,
  input,
  output,
  signal,
  viewChild,
  type OnInit,
  type Signal
} from '@angular/core';
import type {
  AdminCampaignItem,
  AdminPreflightWorkSession,
  AdminServiceApprovalBatch,
  AdminServicePreparationReceipt
} from '@openg7/funding-core';

import { fundingAdminIdentityKey } from '../../services/funding-admin-identity-key.js';
import { matchesDraft } from '../../services/funding-admin-preflight-examination.client.js';
import { AdminDashboardRequestError } from '../../services/funding-admin-session.js';
import { FundingAdminService } from '../../services/funding-admin.service.js';
import { FundingI18nService } from '../../services/funding-i18n.service.js';

export type SandboxApprovalItem = Pick<
  AdminCampaignItem,
  'id' | 'channel' | 'target' | 'ordinal' | 'format' | 'content'
> & {
  sourceVersion?: string;
  mediaReady: boolean;
  mediaVersion?: string;
  proposal: { id: string; title: string; body: string } | null;
};

function matchesProposal(
  item: SandboxApprovalItem,
  receipt: AdminServicePreparationReceipt
) {
  const proposal = receipt.sandboxProposal;
  return (
    !!proposal &&
    !!item.proposal &&
    !receipt.draft &&
    !item.content &&
    proposal.proposalId === item.proposal.id &&
    proposal.title === item.proposal.title &&
    proposal.body === item.proposal.body &&
    !!proposal.disclosureText?.trim() &&
    /^[a-f0-9]{64}$/.test(proposal.version)
  );
}

interface Review {
  item: SandboxApprovalItem;
  receipt: AdminServicePreparationReceipt;
  ready: boolean;
}

type ApprovalSelection = AdminServiceApprovalBatch['services'];
export type SessionBlock = {
  readonly reason: 'inactiveSession' | 'pendingDecision' | 'staleSession';
  readonly id: string;
  readonly revision: number;
};

/** Approve existing drafts and exact social proposals in one private transaction. */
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
  readonly cohereCalendar = input(false);
  readonly trackingInterrupted = input(false);
  // Read the current projection synchronously, including media errors that
  // arrived between two network responses before the next render.
  readonly serviceSource =
    input.required<Signal<readonly SandboxApprovalItem[]>>();
  private readonly services = computed(() => this.serviceSource()());
  readonly changed = output<{ approvedWebsiteId?: string }>();
  readonly accessDenied = output<void>();
  readonly activeId = input.required<string>();
  readonly previews = signal<
    ReadonlyMap<string, AdminServicePreparationReceipt>
  >(new Map());
  readonly failed = signal<ReadonlySet<string>>(new Set());
  private readonly inspecting = signal<readonly SandboxApprovalItem[]>([]);
  readonly checkingIds = computed(
    () =>
      new Set(
        this.inspecting()
          .filter(
            ({ id }) => !this.previews().has(id) && !this.failed().has(id)
          )
          .map(({ id }) => id)
      )
  );
  private readonly reload = signal(0);
  private readonly previewSession = signal<AdminPreflightWorkSession | null>(
    null
  );
  readonly preview = computed(() => this.previews().get(this.activeId()));
  readonly checking = computed(
    () =>
      !this.preview() &&
      !this.failed().has(this.activeId()) &&
      this.services().some((item) => item.id === this.activeId())
  );
  readonly sessionBlock = computed(() => {
    const receipt = this.preview();
    return receipt ? this.blockFor(this.previewSession(), receipt) : null;
  });
  readonly readyIds = computed(() => {
    const ids = new Set<string>();
    for (const item of this.services()) {
      const receipt = this.previews().get(item.id);
      if (receipt && this.ready(item, receipt, this.previewSession()))
        ids.add(item.id);
    }
    return ids;
  });
  // A completed read may still be waiting for the social draft.
  readonly awaitingTextIds = computed(() => {
    const ids = new Set<string>();
    for (const item of this.services()) {
      const receipt = this.previews().get(item.id);
      if (
        item.channel !== 'website' &&
        item.mediaReady &&
        receipt &&
        !receipt.draft &&
        !receipt.decision &&
        !this.readyIds().has(item.id) &&
        !this.blockFor(this.previewSession(), receipt) &&
        receipt.blockers.length > 0 &&
        receipt.blockers.every((code) => code === 'service_draft_missing')
      )
        ids.add(item.id);
    }
    return ids;
  });
  readonly readyTotal = computed(() => {
    const rows = this.services();
    if (!rows.every((item) => this.previews().has(item.id))) return null;
    return this.readyIds().size;
  });
  private ready(
    item: SandboxApprovalItem,
    receipt: AdminServicePreparationReceipt,
    session: AdminPreflightWorkSession | null
  ): boolean {
    return (
      item.mediaReady &&
      !this.blockFor(session, receipt) &&
      !receipt.decision &&
      ((receipt.canApprove &&
        receipt.canDecide &&
        !!receipt.draft &&
        !receipt.blockers.length) ||
        (receipt.sandboxProposal?.canApprove === true &&
          matchesProposal(item, receipt))) &&
      (receipt.service.obligationState === 'pending' ||
        (receipt.service.obligationState === 'blocked' &&
          receipt.sandboxSponsorReviewSkipped === true))
    );
  }
  // Ignore refreshes that only change monitoring timestamps. For large orders read on selection.
  private readonly sources = computed(() => {
    const items = this.services();
    return JSON.stringify([
      this.contributionId(),
      this.reload(),
      fundingAdminIdentityKey(this.admin),
      items,
      items.length > 8 ? this.activeId() : null
    ]);
  });
  refreshPreview(): void {
    this.reload.update((value) => value + 1);
  }
  private async readItem(item: SandboxApprovalItem, signal: AbortSignal) {
    const receipt = await this.admin.preflightExamination.read(
      this.contributionId(),
      item.id,
      signal,
      'sandbox'
    );
    const { service, draft } = receipt;
    if (
      service.channel !== item.channel ||
      service.target !== item.target ||
      service.ordinal !== item.ordinal ||
      (item.format && service.format !== item.format) ||
      (draft &&
        (draft.channel !== item.channel || draft.target !== item.target))
    ) {
      throw new Error('PREPARATION_RESPONSE_MISMATCH');
    }
    if (receipt.sandboxProposal && !matchesProposal(item, receipt))
      return { ...receipt, sandboxProposal: undefined };
    return receipt;
  }
  private async inspect(
    items: readonly SandboxApprovalItem[],
    signal: AbortSignal
  ) {
    if (!items.length || !this.current()) return;
    this.inspecting.set(items);
    try {
      const session = await this.readSession(signal);
      if (signal.aborted || !this.current()) return;
      this.previewSession.set(session);
    } catch (error) {
      if (!signal.aborted && this.current() && !this.handleAccessDenied(error))
        this.failed.set(new Set(items.map((item) => item.id)));
      return;
    }
    for (let i = 0; i < items.length; i += 3) {
      if (signal.aborted || !this.current()) return;
      await Promise.all(
        items.slice(i, i + 3).map(async (item) => {
          try {
            const receipt = await this.readItem(item, signal);
            if (!signal.aborted && this.current())
              this.previews.update((previous) =>
                new Map(previous).set(item.id, receipt)
              );
          } catch (error) {
            if (signal.aborted || !this.current()) return;
            if (this.handleAccessDenied(error)) return;
            this.failed.update((previous) => new Set(previous).add(item.id));
          }
        })
      );
    }
  }
  private readonly admin = inject(FundingAdminService);
  private readonly i18n = inject(FundingI18nService);
  private readonly identity = fundingAdminIdentityKey(this.admin);
  private readonly controller = new AbortController();
  private readonly injector = inject(Injector);
  private readonly feedback = viewChild<ElementRef<HTMLElement>>('feedback');
  readonly phase = signal<'loading' | 'saving' | null>(null);
  readonly busy = computed(() => !!this.phase());
  readonly confirmed = signal(0);
  readonly sponsorReviewSkipped = signal(false);
  readonly summary = signal<
    'sponsorReview' | 'missing' | 'none' | 'summary' | null
  >(null);
  readonly readyCount = signal(0);
  readonly total = signal(0);
  readonly error = signal<
    | 'readError'
    | 'interrupted'
    | 'conflict'
    | 'inactive'
    | 'sessionChanged'
    | 'forbidden'
    | null
  >(null);

  constructor() {
    effect((onCleanup) => {
      this.sources();
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      untracked(() => {
        this.inspecting.set([]);
        this.previews.set(new Map());
        this.previewSession.set(null);
        this.failed.set(new Set());
        const items = this.services();
        // An absent variant or desk excerpt is not a service diagnosis.
        if (this.error() !== 'forbidden')
          void this.inspect(
            items.length > 8
              ? items.filter((item) => item.id === this.activeId())
              : items,
            controller.signal
          ).finally(() => {
            if (!controller.signal.aborted) this.inspecting.set([]);
          });
      });
    });
    inject(DestroyRef).onDestroy(() => this.controller.abort());
  }
  ngOnInit(): void {
    if (this.admin.preflightExamination.pendingApproval(this.contributionId()))
      this.error.set('interrupted');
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
      this.error() !== 'forbidden' &&
      this.admin.hasValidAdminSession() &&
      this.admin.identity()?.role !== 'reader' &&
      fundingAdminIdentityKey(this.admin) === this.identity
    );
  }
  private async readSession(signal = this.controller.signal) {
    const { current } = await this.admin.preflightWorkSessions.read(
      undefined,
      undefined,
      signal
    );
    return current;
  }
  private blockFor(
    session: AdminPreflightWorkSession | null,
    receipt: AdminServicePreparationReceipt
  ): SessionBlock | null {
    if (!session) return null;
    const { id, revision } = session;
    if (session.status !== 'active')
      return { id, revision, reason: 'inactiveSession' };
    const item = session.items.find(
      (entry) =>
        entry.contributionId === receipt.contributionId &&
        entry.obligationId === receipt.service.id
    );
    if (!item) return null;
    if (item.checkpoint.pendingDecision)
      return { id, revision, reason: 'pendingDecision' };
    return item.obsolete || item.observedVersion !== receipt.version
      ? { id, revision, reason: 'staleSession' }
      : null;
  }
  private handleAccessDenied(error: unknown): boolean {
    if (
      !(error instanceof AdminDashboardRequestError) ||
      (error.status !== 403 && error.status !== 401)
    )
      return false;
    this.denyAccess();
    return true;
  }
  denyAccess(): void {
    if (
      this.controller.signal.aborted ||
      this.identity !== fundingAdminIdentityKey(this.admin)
    )
      return;
    const client = this.admin.preflightExamination;
    const pending = client.pendingApproval(this.contributionId());
    if (pending && fundingAdminIdentityKey(this.admin) === this.identity)
      client.forgetApproval(this.contributionId(), pending);
    this.previews.set(new Map());
    this.previewSession.set(null);
    this.failed.set(new Set());
    this.error.set('forbidden');
    this.accessDenied.emit();
  }
  approveOne(receipt: AdminServicePreparationReceipt): Promise<void> {
    return this.run('approve', receipt);
  }
  approveAll(): Promise<void> {
    return this.run('approve');
  }
  refresh(): Promise<void> {
    return this.run('refresh');
  }
  private async run(
    intent: 'approve' | 'refresh',
    single?: AdminServicePreparationReceipt
  ): Promise<void> {
    if (
      this.busy() ||
      !this.current() ||
      this.trackingInterrupted() ||
      (intent === 'approve' && (this.error() || !this.services().length))
    )
      return;
    const viewed = this.previews();
    const pending = this.admin.preflightExamination.pendingApproval(
      this.contributionId()
    );
    // A lost individual response is reconciled against its own selection.
    // Other ready services must not cause its request id to be discarded.
    const pendingIds =
      intent === 'refresh' && pending
        ? new Set(pending.map((item) => item.obligationId))
        : null;
    const items = single
      ? this.services().filter((item) => item.id === single.service.id)
      : pendingIds
        ? this.services().filter((item) => pendingIds.has(item.id))
        : this.services();
    if (
      single &&
      (single.contributionId !== this.contributionId() ||
        single.service.id !== this.activeId() ||
        !items.length)
    )
      return;
    this.phase.set('loading');
    this.confirmed.set(0);
    this.sponsorReviewSkipped.set(false);
    this.summary.set(null);
    this.total.set(pendingIds?.size ?? items.length);
    this.error.set(null);
    let approvedWebsiteId: string | undefined;
    try {
      const current = await this.readSession();
      if (!this.current()) return;
      const paused = current && current.status !== 'active';
      if (paused && !pending) return this.error.set('inactive');
      const rows = await this.readRows(items, current);
      if (!this.current()) return;
      const retry = pending && (await this.reconcile(rows, pending));
      if (
        !this.current() ||
        this.trackingInterrupted() ||
        this.error() ||
        this.confirmed()
      )
        return;
      if (paused) return this.error.set('inactive');
      if (
        intent === 'approve' &&
        !pending &&
        rows.some(({ item, receipt }) => {
          const displayed = single ?? viewed.get(item.id);
          if (!displayed && item.proposal && receipt.draft) return true;
          return (
            displayed &&
            (displayed.version !== receipt.version ||
              displayed.sandboxProposal?.version !==
                receipt.sandboxProposal?.version)
          );
        })
      ) {
        this.error.set('conflict');
        return;
      }
      const selected = rows.filter((row) => row.ready);
      this.readyCount.set(selected.length);
      if (!selected.length) {
        const blockers = new Set(
          rows.flatMap(({ receipt }) => receipt.blockers)
        );
        this.summary.set(
          blockers.has('sponsor_review_required')
            ? 'sponsorReview'
            : blockers.has('service_draft_missing')
              ? 'missing'
              : 'none'
        );
        return;
      }
      // Refresh only reconciles. A changed selection needs another explicit click.
      if (intent === 'refresh' || (pending && !retry)) {
        this.summary.set('summary');
        return;
      }
      if (
        selected.some(
          ({ item, receipt }) =>
            item.content &&
            (item.content.title !== receipt.draft?.title ||
              item.content.body !== receipt.draft?.body)
        )
      ) {
        this.error.set('conflict');
        return;
      }
      const approved = await this.confirm(selected, current, retry);
      // Only a verified batch can lead to a new visibility decision. A receipt
      // recovered by refresh or an individual approval stays private.
      if (!single && approved)
        approvedWebsiteId = approved.find(
          (item) => item.channel === 'website'
        )?.id;
    } catch (error) {
      if (!this.handleAccessDenied(error) && this.current())
        this.error.set('readError');
    } finally {
      this.phase.set(null);
      if (this.current()) {
        this.refreshPreview();
        afterNextRender(
          () => {
            if (!this.current()) return;
            this.feedback()?.nativeElement.focus({ preventScroll: true });
            this.changed.emit({ approvedWebsiteId });
          },
          { injector: this.injector }
        );
      }
    }
  }

  private async readRows(
    items: readonly SandboxApprovalItem[],
    current: AdminPreflightWorkSession | null
  ): Promise<Review[]> {
    const rows: Review[] = [];
    // Keep reads bounded and never add cards arriving after the shortcut was clicked.
    for (let i = 0; i < items.length; i += 4) {
      const group = await Promise.all(
        items.slice(i, i + 4).map(async (item): Promise<Review> => {
          const receipt = await this.readItem(item, this.controller.signal);
          const ready = this.ready(item, receipt, current);
          return { item, receipt, ready };
        })
      );
      if (!this.current()) return [];
      rows.push(...group);
    }
    return rows;
  }

  private async reconcile(
    rows: readonly Review[],
    pending: ApprovalSelection
  ): Promise<ApprovalSelection | undefined> {
    const client = this.admin.preflightExamination;
    const id = this.contributionId();
    const byId = new Map(rows.map((row) => [row.item.id, row]));
    let recorded = 0;
    let current = 0;
    for (const item of pending) {
      // A refreshed card may no longer offer approval after a lost response.
      const receipt =
        byId.get(item.obligationId)?.receipt ??
        (await client.read(
          id,
          item.obligationId,
          this.controller.signal,
          'sandbox'
        ));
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
      ) {
        current++;
        if (receipt.sandboxSponsorReviewSkipped)
          this.sponsorReviewSkipped.set(true);
      }
    }
    if ((recorded || current) && recorded !== pending.length) {
      this.error.set('interrupted');
      return;
    }
    if (
      !recorded &&
      rows.filter((row) => row.ready).length === pending.length &&
      pending.every((item) => {
        const row = byId.get(item.obligationId);
        return (
          row?.ready &&
          row.receipt.version === item.expectedVersion &&
          row.receipt.sandboxProposal?.version === item.proposalVersion
        );
      })
    ) {
      return pending;
    }
    client.forgetApproval(id, pending);
    if (current === pending.length) this.confirmed.set(current);
  }

  private async confirm(
    selected: readonly Review[],
    reviewedSession: AdminPreflightWorkSession | null,
    retry?: ApprovalSelection
  ): Promise<readonly SandboxApprovalItem[] | void> {
    let submitted: ApprovalSelection | undefined;
    try {
      const session = await this.readSession();
      if (!this.current() || this.trackingInterrupted()) return;
      if (session && session.status !== 'active') {
        this.error.set('inactive');
        return;
      }
      if (
        session?.id !== reviewedSession?.id ||
        session?.revision !== reviewedSession?.revision ||
        selected.some(({ receipt }) => this.blockFor(session, receipt))
      ) {
        this.error.set('sessionChanged');
        return;
      }
      const latest = new Map(this.services().map((item) => [item.id, item]));
      if (
        selected.some(({ item, receipt }) => {
          const live = latest.get(item.id);
          return (
            !live ||
            !this.ready(live, receipt, session) ||
            live.sourceVersion !== item.sourceVersion ||
            live.mediaVersion !== item.mediaVersion ||
            live.channel !== item.channel ||
            live.format !== item.format ||
            live.ordinal !== item.ordinal ||
            live.target !== item.target ||
            live.proposal?.id !== item.proposal?.id ||
            live.content?.title !== item.content?.title ||
            live.content?.body !== item.content?.body
          );
        })
      ) {
        this.error.set('conflict');
        return;
      }
      const services =
        retry ??
        selected.map(({ item, receipt }) => ({
          obligationId: item.id,
          expectedVersion: receipt.version,
          ...(receipt.sandboxProposal && {
            proposalVersion: receipt.sandboxProposal.version
          }),
          requestId: crypto.randomUUID()
        }));
      submitted = services;
      this.phase.set('saving');
      const skipReview = selected.some(
        ({ receipt }) => receipt.sandboxSponsorReviewSkipped
      );
      const { decisions } = await this.admin.preflightExamination.approveAll(
        {
          contributionId: this.contributionId(),
          confirmed: true,
          workSession: session && {
            id: session.id,
            revision: session.revision
          },
          services
        },
        this.cohereCalendar() ||
          skipReview ||
          services.some((service) => service.proposalVersion)
          ? 'sandbox'
          : undefined
      );
      if (!this.current()) return;
      for (const { item, receipt } of selected) {
        const decision = decisions.find(
          (entry) => entry.obligationId === item.id
        );
        const proposal = receipt.sandboxProposal;
        const saved = proposal
          ? await this.readItem(item, this.controller.signal)
          : receipt;
        if (!this.current()) return;
        if (
          !decision ||
          !matchesDraft(saved, decision) ||
          (proposal &&
            (saved.decision?.requestId !== decision.requestId ||
              saved.draft?.title !== proposal.title ||
              saved.draft.body !== proposal.body ||
              saved.draft.disclosureText !== proposal.disclosureText))
        )
          throw new Error('PREPARATION_DECISION_UNVERIFIED');
      }
      this.admin.preflightExamination.forgetApproval(
        this.contributionId(),
        services
      );
      this.sponsorReviewSkipped.set(skipReview);
      this.confirmed.set(services.length);
      return selected.map(({ item }) => item);
    } catch (error) {
      if (this.handleAccessDenied(error) || !this.current()) return;
      if (!submitted) {
        this.error.set('readError');
        return;
      }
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
    }
  }
}
