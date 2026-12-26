import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { effect, inject, PLATFORM_ID, signal, untracked } from '@angular/core';

import { AdminSandboxService } from './admin-sandbox.service.js';
import { FundingAdminService } from './funding-admin.service.js';
import { observeSandbox, type Topic } from './sandbox-events.js';

/** Attach foreground readers only in stacks advertising the authenticated stream. */
export function adminLiveRead(
  topics: readonly Topic[],
  read: () => void,
  enabled: () => boolean = () => true
) {
  const admin = inject(FundingAdminService);
  const sandbox = inject(AdminSandboxService);
  const document = inject(DOCUMENT);
  const browser = isPlatformBrowser(inject(PLATFORM_ID));
  const live = signal(false);
  effect((cleanup) => {
    admin.sessionGeneration();
    admin.identity();
    if (
      !browser ||
      !sandbox.preflightAvailable() ||
      !enabled() ||
      !admin.hasValidAdminSession()
    )
      return;
    let stop: (() => void) | undefined;
    const sync = () => {
      stop?.();
      stop = undefined;
      live.set(false);
      if (document.hidden) return;
      stop = observeSandbox(admin, {
        topics,
        status: (state) => live.set(state === 'live'),
        read: () => {
          if (live() && !document.hidden) read();
        }
      });
    };
    untracked(sync);
    document.addEventListener('visibilitychange', sync);
    cleanup(() => {
      document.removeEventListener('visibilitychange', sync);
      stop?.();
      live.set(false);
    });
  });
  return live.asReadonly();
}
