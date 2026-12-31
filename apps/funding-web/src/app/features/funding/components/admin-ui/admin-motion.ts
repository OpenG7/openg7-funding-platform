/** Only subscribe to the OS when local preferences allow motion. */
export function adminMotionQuery(
  view: Window | null | undefined
): MediaQueryList | undefined {
  if (
    !view ||
    view.document.documentElement.hasAttribute('data-og7-reduce-motion')
  )
    return undefined;
  return view.matchMedia('(prefers-reduced-motion: reduce)');
}
