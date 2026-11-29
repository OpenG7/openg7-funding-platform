/** Administrative activation only; no editorial or publication authority. */
export interface PreflightConnectorControlRequest {
  readonly requestId: string;
  readonly target: string;
  readonly expectedVersion: number;
  readonly enabled: boolean;
  readonly confirmation:
    'ACTIVATE_PREFLIGHT_CONNECTOR' | 'SUSPEND_PREFLIGHT_CONNECTOR';
}
export type PreflightConnectorBlocker =
  | 'not_configured'
  | 'schema_required'
  | 'relay_unavailable'
  | 'connection_unavailable';
export interface PreflightConnectorControlStatus {
  readonly enabled: boolean | null;
  readonly version: number;
  readonly target: string | null;
  readonly observedAt: string;
  readonly canChange: boolean;
  readonly blockers: readonly PreflightConnectorBlocker[];
  readonly receipt: {
    readonly requestId: string;
    readonly enabled: boolean;
    readonly version: number;
  } | null;
}
