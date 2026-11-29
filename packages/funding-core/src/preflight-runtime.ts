/** Operational state is independent from connector configuration and publication. */
export interface PreflightRuntimeStatus {
  readonly environment: 'development' | 'production';
  readonly target: 'preflight' | 'funding-connector';
  readonly state: 'running' | 'stopped' | 'unknown';
  readonly observedAt: string;
  readonly operation: {
    readonly requestId: string;
    readonly state: 'starting' | 'succeeded' | 'failed' | 'uncertain';
    readonly startedAt: string;
    readonly finishedAt: string | null;
  } | null;
}

export interface PreflightRuntimeStartRequest {
  readonly requestId: string;
  readonly confirmation: 'START_PREFLIGHT';
  readonly environment: PreflightRuntimeStatus['environment'];
  readonly target: PreflightRuntimeStatus['target'];
}
