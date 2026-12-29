export const preflightWorkspacePath = '/admin/fundraiser/preflight';

/** Ordered tabs shared by the turbine and its full-page workspace. */
export const preflightWorkspaceViews = [
  'desk',
  'rehearsal',
  'proposals',
  'evidence'
] as const;

export type PreflightWorkspaceView = (typeof preflightWorkspaceViews)[number];

export const preflightViewIcons = {
  desk: 'invoices',
  rehearsal: 'settings',
  proposals: 'transparency',
  evidence: 'clock'
} as const satisfies Record<PreflightWorkspaceView, string>;
