/** Only the isolated Preflight launcher advertises this same-origin route. */
export function observePublicFunding(
  available: () => boolean,
  refresh: () => Promise<void>,
  interval: number,
  initial: Promise<void>
) {
  let source: EventSource | undefined;
  let stopped = false,
    enabled = false,
    reading = true,
    dirty = false;
  const read = async () => {
    if (stopped || (typeof document !== 'undefined' && document.hidden)) return;
    if (reading) {
      dirty = true;
      return;
    }
    reading = true;
    try {
      await refresh();
      enable();
    } finally {
      reading = false;
      if (dirty) {
        dirty = false;
        void read();
      }
    }
  };
  void initial.finally(() => {
    reading = false;
    enable();
    if (dirty) {
      dirty = false;
      void read();
    }
  });
  let lastCheck = Date.now();
  const timer = setInterval(() => {
    if (source?.readyState !== 1 || Date.now() - lastCheck >= 180000) {
      lastCheck = Date.now();
      void read();
    }
  }, interval);
  const sync = () => {
    source?.close();
    source = undefined;
    if (!enabled || stopped || document.hidden) return;
    source = new EventSource('/api/public/fund-events');
    source.onmessage = (event) => {
      if (event.data === 'changed') void read();
    };
  };
  function enable() {
    if (
      stopped ||
      enabled ||
      typeof window === 'undefined' ||
      typeof EventSource === 'undefined' ||
      !available()
    )
      return;
    enabled = true;
    document.addEventListener('visibilitychange', sync);
    sync();
  }
  return () => {
    stopped = true;
    clearInterval(timer);
    source?.close();
    if (enabled) document.removeEventListener('visibilitychange', sync);
  };
}
