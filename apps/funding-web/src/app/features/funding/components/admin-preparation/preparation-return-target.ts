import {
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  type Signal,
  type WritableSignal
} from '@angular/core';
import type { AdminPreparationReceiptData } from '@openg7/funding-core';

import { projectPreparationPilot } from './preparation-pilot.projection.js';
import {
  PreparationReturnService,
  type PreparationReturnRequest
} from './preparation-return.service.js';

interface PreparationReturnView {
  readonly receipt: Signal<AdminPreparationReceiptData | null>;
  readonly loading: Signal<boolean>;
  readonly selectedIssueId: WritableSignal<string | null>;
}

/** Tracks the return accepted by this receipt view until it can restore focus. */
export class PreparationReturnTarget {
  private readonly navigation = inject(PreparationReturnService);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  readonly restoreRequest = this.navigation.restoreRequest;
  private sequence = 0;
  private pending: PreparationReturnRequest | null = null;

  constructor(private readonly view: PreparationReturnView) {}

  begin(request: PreparationReturnRequest): boolean {
    if (this.sequence === request.sequence || !this.navigation.current(request))
      return false;
    this.sequence = request.sequence;
    this.pending = request;
    return true;
  }

  finish(receipt?: AdminPreparationReceiptData): void {
    const request = this.pending;
    if (
      !request ||
      this.destroyRef.destroyed ||
      !this.navigation.current(request) ||
      (receipt && receipt.contributionId !== request.origin.contributionId)
    )
      return;
    if (
      receipt &&
      projectPreparationPilot(receipt).issues.some(
        (issue) => issue.id === request.origin.issueId
      )
    )
      this.view.selectedIssueId.set(request.origin.issueId);

    afterNextRender(
      () => {
        if (
          this.pending !== request ||
          this.destroyRef.destroyed ||
          this.view.loading() ||
          (receipt && this.view.receipt() !== receipt)
        )
          return;
        this.pending = null;
        this.navigation.finish(request, this.element.nativeElement);
      },
      { injector: this.injector }
    );
  }
}
