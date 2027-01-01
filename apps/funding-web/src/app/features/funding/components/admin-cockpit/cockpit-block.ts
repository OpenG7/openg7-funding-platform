import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  DestroyRef,
  PLATFORM_ID,
  effect,
  inject,
  signal,
  untracked,
  type Signal
} from '@angular/core';
import { Router } from '@angular/router';
import type { AdminCockpitBlocks } from '@openg7/funding-core';

import { adminLiveRead } from '../../services/admin-live-read.js';
import {
  AdminDashboardRequestError,
  FundingAdminService
} from '../../services/funding-admin.service.js';

import { createJourneyClock } from './platform-journey-state.js';

export type CockpitBlockState =
  'loading' | 'ready' | 'error' | 'forbidden' | 'unavailable';

/** Local state per block. A failed source does not hide the other cockpit blocks. */

export const createCockpitBlock = <K extends keyof AdminCockpitBlocks>(
  kind: K,
  refresh: Signal<number>,
  enabled: () => boolean = () => true,
  options: { autoRefreshMs?: number } = {}
) => {
  const admin = inject(FundingAdminService);
  const router = inject(Router);
  const browser = isPlatformBrowser(inject(PLATFORM_ID));
  const document = inject(DOCUMENT);
  const destroy = inject(DestroyRef);
  const data = signal<AdminCockpitBlocks[K] | null>(null);
  const lastReadAt = signal<string | null>(null);
  const state = signal<CockpitBlockState>('loading');
  // Loading a retry must not validate the snapshot kept after a failed read.
  const failed = signal(false);
  const journeyClock = kind === 'journeys' ? createJourneyClock() : null;
  const clock = signal(journeyClock ? Number.NaN : Date.now());
  const now = () =>
    journeyClock ? journeyClock.now(performance.now()) : Date.now();
  const updateClock = () => clock.set(now());
  let generation = 0;
  let destroyed = false;
  let pending = false;
  const load = async (): Promise<void> => {
    if (
      !browser ||
      destroyed ||
      !enabled() ||
      (options.autoRefreshMs && pending)
    )
      return;
    const request = ++generation;
    const identity = admin.identityKey();
    pending = true;
    state.set('loading');
    const token = admin.getSavedAdminToken();
    try {
      if (!token) throw new AdminDashboardRequestError(401);
      const requestStarted = journeyClock ? performance.now() : 0;
      const result = await admin.getCockpit(kind, token);
      if (
        destroyed ||
        request !== generation ||
        identity !== admin.identityKey()
      )
        return;
      if (!admin.getSavedAdminToken())
        throw new AdminDashboardRequestError(401);
      clock.set(
        journeyClock
          ? journeyClock.observe(
              result.generatedAt,
              requestStarted,
              performance.now()
            )
          : Date.now()
      );
      failed.set(false);
      lastReadAt.set(result.generatedAt);
      if ('available' in result && !result.available) {
        data.set(null);
        state.set('unavailable');
      } else {
        data.set(result);
        state.set('ready');
      }
    } catch (error) {
      if (
        destroyed ||
        request !== generation ||
        identity !== admin.identityKey()
      )
        return;
      if (error instanceof AdminDashboardRequestError && error.status === 401) {
        data.set(null);
        lastReadAt.set(null);
        failed.set(false);
        admin.clearAdminSession();
        await router.navigate(['/admin/login'], {
          queryParams: { returnUrl: router.url }
        });
      } else if (
        error instanceof AdminDashboardRequestError &&
        error.status === 403
      ) {
        data.set(null);
        lastReadAt.set(null);
        failed.set(false);
        state.set('forbidden');
      } else {
        failed.set(true);
        state.set('error');
      }
    } finally {
      if (request === generation) pending = false;
    }
  };
  let context = admin.identityKey();
  effect(() => {
    refresh();
    const identity = admin.identityKey();
    if (context !== identity) {
      context = identity;
      generation++;
      pending = false;
      data.set(null);
      lastReadAt.set(null);
      failed.set(false);
    }
    if (
      !enabled() ||
      (browser && !untracked(() => admin.hasValidAdminSession()))
    ) {
      generation++;
      pending = false;
      data.set(null);
      lastReadAt.set(null);
      failed.set(false);
      state.set('loading');
      return;
    }
    untracked(() => {
      void load();
    });
  });
  const timer = browser ? setInterval(updateClock, 30_000) : undefined;
  const autoLoad = () => {
    if (document.visibilityState !== 'hidden') void load();
  };
  const live =
    kind === 'journeys'
      ? adminLiveRead(
          ['contribution', 'journey', 'publication', 'calendar'],
          autoLoad,
          enabled
        )
      : undefined;
  const autoTimer =
    browser && options.autoRefreshMs
      ? setInterval(() => {
          if (!live?.()) autoLoad();
        }, options.autoRefreshMs)
      : undefined;
  if (autoTimer) document.addEventListener('visibilitychange', autoLoad);
  destroy.onDestroy(() => {
    destroyed = true;
    generation++;
    if (timer) clearInterval(timer);
    if (autoTimer) {
      clearInterval(autoTimer);
      document.removeEventListener('visibilitychange', autoLoad);
    }
  });
  const stale = () =>
    failed() ||
    Boolean(
      data() &&
      ((journeyClock && !Number.isFinite(clock())) ||
        clock() - Date.parse(data()!.generatedAt) > 300_000)
    );
  return {
    data,
    lastReadAt: lastReadAt.asReadonly(),
    state,
    clock,
    now,
    updateClock,
    failed: failed.asReadonly(),
    stale,
    load
  };
};
