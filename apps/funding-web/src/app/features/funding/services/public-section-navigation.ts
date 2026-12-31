import { DOCUMENT } from '@angular/common';
import { DestroyRef, afterNextRender, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

export function isUnmodifiedLinkClick(event: MouseEvent): boolean {
  return (
    event.button === 0 &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

/** Bind a page's public fragments to their focus targets on first render. */
export function bindPublicSectionFocus(
  targets: Readonly<Record<string, string>>
): void {
  const route = inject(ActivatedRoute);
  const { fragment } = route.snapshot;
  if (!fragment || !Object.hasOwn(targets, fragment)) return;
  // Leave Back and Forward to the router's scroll restoration.
  if (inject(Router).currentNavigation()?.trigger === 'popstate') return;

  const document = inject(DOCUMENT);
  const destroyRef = inject(DestroyRef);
  afterNextRender(() => {
    const browser = document.defaultView;
    if (!browser) return;
    // The mobile header collapses on hydration, moving the native anchor.
    const frame = browser.requestAnimationFrame(() => {
      if (route.snapshot.fragment !== fragment) return;
      const target = document.getElementById(targets[fragment]);
      const active = document.activeElement;
      if (!target || (active && active !== document.body && active !== target))
        return;
      document
        .getElementById(fragment)
        ?.scrollIntoView({ behavior: 'instant' });
      target.focus({ preventScroll: true });
    });
    destroyRef.onDestroy(() => browser.cancelAnimationFrame(frame));
  });
}
