/** Bounded synthetic data preparation. No review, visibility or publication authority is granted. */
export interface SandboxFixtureRequest {
  readonly contributionId: string;
  readonly requestId: string;
  readonly expectedVersion: string;
  readonly confirmation: string;
}
export interface SandboxFixtureReceipt {
  readonly contributionId: string;
  readonly requestId: string;
  readonly status: 'requested' | 'complete' | 'incomplete';
  readonly fields: readonly string[];
  readonly assets: readonly {
    readonly kind: 'logo' | 'supporting_image';
    readonly assetId: string;
  }[];
  readonly skipped: number;
}
export interface SandboxFixtureObservation {
  readonly canFill: boolean;
  readonly version: string | null;
  readonly receipt: SandboxFixtureReceipt | null;
}
