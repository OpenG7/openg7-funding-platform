import { signal } from '@angular/core';

interface PilotageSessionPorts {
  actorId(): string;
  storage(): Pick<Storage, 'getItem' | 'setItem'> | null;
}

/** Session-only operator counters, kept separate from durable command receipts. */
export class AdminPilotageSession {
  readonly startedAt = signal(0);
  readonly decisions = signal(0);
  readonly elapsedMinutes = signal(0);

  constructor(private readonly ports: PilotageSessionPorts) {}

  reset(): void {
    this.startedAt.set(0);
    this.decisions.set(0);
    this.elapsedMinutes.set(0);
  }

  restore(now = Date.now()): void {
    try {
      const saved = JSON.parse(
        this.ports.storage()?.getItem(this.storageKey()) ?? 'null'
      ) as { start?: unknown; decisions?: unknown } | null;
      if (
        saved &&
        typeof saved.start === 'number' &&
        Number.isFinite(saved.start) &&
        saved.start > now - 86400000 &&
        saved.start <= now
      ) {
        this.startedAt.set(saved.start);
        this.decisions.set(
          Number.isSafeInteger(saved.decisions) &&
            typeof saved.decisions === 'number' &&
            saved.decisions >= 0
            ? saved.decisions
            : 0
        );
        this.tick(now);
      }
    } catch {
      // Session counters are optional and never affect command receipts.
    }
  }

  start(now = Date.now()): void {
    if (!this.startedAt()) {
      this.startedAt.set(now);
      this.decisions.set(0);
      this.elapsedMinutes.set(0);
    }
    this.save();
  }

  stop(): void {
    this.startedAt.set(0);
    this.save();
  }

  recordDecision(): void {
    if (!this.startedAt()) return;
    this.decisions.update((count) => count + 1);
    this.save();
  }

  tick(now = Date.now()): void {
    this.elapsedMinutes.set(
      this.startedAt() ? Math.floor((now - this.startedAt()) / 60000) : 0
    );
  }

  private storageKey(): string {
    return 'og7-pilot-session:' + this.ports.actorId();
  }

  private save(): void {
    try {
      this.ports.storage()?.setItem(
        this.storageKey(),
        JSON.stringify({
          start: this.startedAt(),
          decisions: this.decisions()
        })
      );
    } catch {
      // Storage is optional; command execution does not depend on these counters.
    }
  }
}
