import { Injectable, inject, signal } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';

import type { AdminIconName } from '../components/admin-ui/admin-icon.component.js';

export interface ConfirmationSubject {
  readonly title: string;
  readonly acceptLabel: string;
  readonly icon: AdminIconName;
  readonly label: string;
  readonly name: string;
  readonly notice: string;
}

export interface ConfirmationSchedule {
  readonly title: string;
  readonly acceptLabel: string;
  readonly notice?: string;
  readonly entries: readonly {
    readonly icon: AdminIconName;
    readonly name: string;
    readonly account: string;
    readonly reference: string;
    readonly destinationLabel?: string;
    readonly at: string;
    readonly date: string;
    readonly time: string;
    readonly timezone: string;
  }[];
}

/** One explicit decision at a time. Navigation always cancels pending actions. */
@Injectable({ providedIn: 'root' })
export class AdminConfirmationService {
  readonly pending = signal<{
    message: string;
    target: string;
    subject?: ConfirmationSubject;
    schedule?: ConfirmationSchedule;
  } | null>(null);
  private resolve: ((accepted: boolean) => void) | null = null;

  constructor() {
    inject(Router).events.subscribe((event) => {
      if (event instanceof NavigationStart) this.answer(false);
    });
  }

  confirm(
    message: string,
    target: string | ConfirmationSchedule | ConfirmationSubject = '',
    signal?: AbortSignal
  ): Promise<boolean> {
    if (this.pending() || signal?.aborted) return Promise.resolve(false);
    if (typeof target === 'string') this.pending.set({ message, target });
    else if ('entries' in target)
      this.pending.set({ message, target: '', schedule: target });
    else this.pending.set({ message, target: target.name, subject: target });
    return new Promise((resolve) => {
      const cancel = () => this.answer(false);
      signal?.addEventListener('abort', cancel, { once: true });
      this.resolve = (accepted) => {
        signal?.removeEventListener('abort', cancel);
        resolve(accepted);
      };
    });
  }

  answer(accepted: boolean): void {
    const resolve = this.resolve;
    this.resolve = null;
    this.pending.set(null);
    resolve?.(accepted);
  }
}
