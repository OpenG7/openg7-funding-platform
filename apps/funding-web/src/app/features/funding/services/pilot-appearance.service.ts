import { DOCUMENT } from '@angular/common';
import {
  DestroyRef,
  Injectable,
  afterNextRender,
  computed,
  inject,
  signal
} from '@angular/core';

export const pilotThemes = [
  'night',
  'mineral',
  'graphite',
  'builders',
  'samara',
  'kingdom'
] as const;
export type PilotTheme = (typeof pilotThemes)[number];
export interface PilotAppearance {
  theme: PilotTheme;
  system: boolean;
  density: 'comfortable' | 'compact';
  reduceMotion: boolean;
}

/** Shared local admin palette and pilotage density; no dossier or API state. */
@Injectable({ providedIn: 'root' })
export class PilotAppearanceService {
  private readonly document = inject(DOCUMENT);
  private readonly destroy = inject(DestroyRef);
  private readonly storageKey = 'openg7.pilotage.appearance.v1';
  readonly settings = signal<PilotAppearance>({
    theme: 'mineral',
    system: false,
    density: 'comfortable',
    reduceMotion: false
  });
  readonly storageUnavailable = signal(false);
  private readonly dark = signal(true);
  readonly resolved = computed(() =>
    this.settings().system
      ? this.dark()
        ? 'night'
        : 'mineral'
      : this.settings().theme
  );

  constructor() {
    afterNextRender(() => {
      const browser = this.document.defaultView!;
      const media = browser.matchMedia('(prefers-color-scheme: dark)');
      this.dark.set(media.matches);
      const synchronized = (event?: StorageEvent) => {
        if (event && event.key !== this.storageKey && event.key !== null)
          return;
        try {
          const storage = browser.localStorage;
          if (event && event.storageArea !== storage) return;
          // A queued event may predate a newer choice made in another tab.
          this.read(storage.getItem(this.storageKey));
        } catch {
          this.storageUnavailable.set(true);
        }
        this.apply();
      };
      synchronized();
      const changed = () => {
        this.dark.set(media.matches);
        this.apply();
      };
      media.addEventListener('change', changed);
      browser.addEventListener('storage', synchronized);
      this.destroy.onDestroy(() => {
        media.removeEventListener('change', changed);
        browser.removeEventListener('storage', synchronized);
      });
    });
  }
  update(change: Partial<PilotAppearance>): void {
    this.settings.update((value) => ({ ...value, ...change }));
    this.apply();
    try {
      this.document.defaultView!.localStorage.setItem(
        this.storageKey,
        JSON.stringify(this.settings())
      );
      this.storageUnavailable.set(false);
    } catch {
      this.storageUnavailable.set(true);
    }
  }
  private read(raw: string | null): void {
    try {
      const value = JSON.parse(raw || '{}');
      this.settings.set({
        theme: pilotThemes.includes(value?.theme) ? value.theme : 'mineral',
        system: value?.system === true,
        density: value?.density === 'compact' ? 'compact' : 'comfortable',
        reduceMotion: value?.reduceMotion === true
      });
    } catch {
      this.settings.set({
        theme: 'mineral',
        system: false,
        density: 'comfortable',
        reduceMotion: false
      });
    }
  }
  private apply(): void {
    this.document.documentElement.dataset['og7PilotTheme'] = this.resolved();
    this.document.documentElement.dataset['og7PilotDensity'] =
      this.settings().density;
    this.document.documentElement.toggleAttribute(
      'data-og7-reduce-motion',
      this.settings().reduceMotion
    );
  }
}
