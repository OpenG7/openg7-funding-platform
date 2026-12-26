import { fundingAdminIdentityKey } from './funding-admin-identity-key.js';

export type SandboxSync = 'connecting' | 'live' | 'fallback';

/** Fetch uses the same authenticated transport as the snapshot, including token sessions. */
export function watchSandbox(
  connect: (signal: AbortSignal) => Promise<Response>,
  refresh: (topics?: readonly string[]) => void,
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
          else if (
            ready &&
            /^data: (worker|calendar|publication|journey|contribution|backup)(,(worker|calendar|publication|journey|contribution|backup))*$/.test(
              frame
            )
          )
            refresh(frame.slice(6).split(','));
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

export type Topic =
  'contribution' | 'backup' | 'worker' | 'calendar' | 'publication' | 'journey';
type Client = Parameters<typeof fundingAdminIdentityKey>[0] & {
  openSandboxEvents(signal: AbortSignal): Promise<Response>;
};
type Listener = {
  topics: readonly Topic[];
  read: (topics?: readonly string[]) => void;
  status?: (state: SandboxSync) => void;
};
type Channel = {
  generation: string;
  listeners: Set<Listener>;
  stop: () => void;
  state: SandboxSync;
};
const channels = new WeakMap<Client, Channel>();

/** Share a transport within one authenticated browser session. */
export function observeSandbox(client: Client, listener: Listener) {
  const generation = fundingAdminIdentityKey(client);
  let channel = channels.get(client);
  if (channel?.generation !== generation) {
    channel?.stop();
    const current: Channel = {
      generation,
      listeners: new Set(),
      stop: () => {},
      state: 'connecting'
    };
    channels.set(client, current);
    channel = current;
    current.stop = watchSandbox(
      (signal) => client.openSandboxEvents(signal),
      (topics) => {
        if (fundingAdminIdentityKey(client) !== generation) return;
        for (const item of current.listeners)
          if (!topics || item.topics.some((t) => topics.includes(t)))
            item.read(topics);
      },
      (state) => {
        current.state = state;
        for (const item of current.listeners) item.status?.(state);
      }
    );
  }
  channel.listeners.add(listener);
  listener.status?.(channel.state);
  if (channel.state !== 'connecting') listener.read();
  return () => {
    channel.listeners.delete(listener);
    if (!channel.listeners.size && channels.get(client) === channel) {
      channel.stop();
      channels.delete(client);
    }
  };
}
