import { Injectable, inject, signal } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';

import type { AdminIconName } from '../components/admin-ui/admin-icon.component.js';

export interface ConfirmationSchedule {
  readonly title: string;
  readonly acceptLabel: string;
  readonly notice?: string;
  readonly entries: readonly {
    readonly icon: AdminIconName;
    readonly name: string;
    readonly account: string;
    readonly reference: string;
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
    target: string | ConfirmationSchedule = ''
  ): Promise<boolean> {
    if (this.pending()) return Promise.resolve(false);
    this.pending.set(
      typeof target === 'string'
        ? { message, target }
        : { message, target: '', schedule: target }
    );
    return new Promise((resolve) => {
      this.resolve = resolve;
    });
  }

  answer(accepted: boolean): void {
    const resolve = this.resolve;
    this.resolve = null;
    this.pending.set(null);
    resolve?.(accepted);
  }
}
