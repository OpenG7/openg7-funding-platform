export type SandboxSync = 'connecting' | 'live' | 'fallback';

/** Fetch uses the same authenticated transport as the snapshot, including token sessions. */
export function watchSandbox(
  connect: (signal: AbortSignal) => Promise<Response>,
  refresh: () => void,
  status: (state: SandboxSync) => void
): () => void {
  let stopped = false;
  let controller: AbortController;
  let retry: ReturnType<typeof setTimeout>;
  let poll: ReturnType<typeof setInterval> | undefined;
  let delay = 1000;

  async function open() {
    controller = new AbortController();
    let deadline = setTimeout(() => controller.abort(), 4000);
    let renewed = false;
    let ready = false;
    try {
      const response = await connect(controller.signal);
      if (
        stopped ||
        !response.ok ||
        !response.body ||
        !response.headers.get('content-type')?.startsWith('text/event-stream')
      )
        return;
      const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();
      let buffer = '';
      while (!stopped) {
        const { value, done } = await reader.read();
        if (done || stopped) break;
        buffer += value;
        const frames = buffer.split(/\r?\n\r?\n/);
        buffer = frames.pop()!;
        if (buffer.length > 1024) return;
        for (const frame of frames) {
          if (frame === 'data: ready' && !ready) {
            ready = true;
            clearTimeout(deadline);
            deadline = setTimeout(() => controller.abort(), 26000);
            clearInterval(poll);
            poll = undefined;
            status('live');
            refresh();
          } else if (ready && frame === 'data: changed') refresh();
          else if (ready && frame === 'data: renew') {
            renewed = true;
            delay = 1000;
            return;
          }
        }
      }
    } catch {
      // Reconcile through ordinary GETs during transport failures.
    } finally {
      clearTimeout(deadline);
      controller.abort();
      if (!stopped) {
        if (!renewed && !poll) {
          status('fallback');
          refresh();
          poll = setInterval(refresh, 5000);
        }
        retry = setTimeout(open, renewed ? 0 : delay);
        if (!renewed) delay = Math.min(30000, delay * 2);
      }
    }
  }
  status('connecting');
  void open();
  return () => {
    stopped = true;
    controller.abort();
    clearTimeout(retry);
    clearInterval(poll);
  };
}
