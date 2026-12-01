/** Funding projection of Preflight repair protocol 1.0; business authority stays local. */
export interface PreflightRepairCapability {
  readonly available: boolean;
  readonly canPrepare: boolean;
  readonly consoleUrl: string | null;
}
export interface PreflightRepairPreparation {
  readonly schemaVersion: '1.0';
  readonly caseId: string;
  readonly state: string;
  readonly consoleUrl: string | null;
}
