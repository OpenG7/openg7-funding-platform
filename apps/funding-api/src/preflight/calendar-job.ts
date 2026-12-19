import type { PoolClient } from 'pg';
import type {
  CalendarAiContext,
  CalendarAiConfirmRequest,
  CalendarAiPlan,
  CalendarAiProvenance
} from '@openg7/funding-core';

import type { PreflightMission } from './contracts.js';
import type { CalendarSourceBasis } from './calendar-basis.js';
import { requireWorkshop, workshopDigest } from './workshop-source.js';

export type CalendarDb = Pick<PoolClient, 'query'>;
export interface CalendarJob {
  id: string;
  tenant_id: string;
  parent_mission_id: string;
  contribution_id: string;
  source_version: number;
  source_digest: string;
  origin: 'connector' | 'workshop';
  state: string;
  payload: PreflightMission | null;
  plan: CalendarAiPlan | null;
  simulated: boolean | null;
  provider?: string | null;
  model?: string | null;
  estimated_cost_usd?: string | number | null;
  attempts: number;
  claim_token: string;
  error_code: string | null;
  basis_digest?: string | null;
  source_basis?: CalendarSourceBasis | null;
  requires_confirmation?: boolean;
  remote_mission_id?: string | null;
  replan_payload?: PreflightMission | null;
  replan_request_id?: string | null;
  replan_obligation_id?: string | null;
  replan_excluded_starts_at?: Date | string | null;
  updated_at?: Date;
}

export class CalendarError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}
export const requireCalendar = (value: unknown, code: string): void => {
  if (!value) throw new CalendarError(code);
};

export function calendarProvenance(job: CalendarJob): CalendarAiProvenance {
  return {
    simulated: job.simulated,
    provider: job.provider ?? (job.simulated === true ? 'mock' : null),
    model: job.model ?? (job.simulated === true ? 'deterministic-v1' : null),
    estimatedCostUsd:
      job.estimated_cost_usd == null
        ? job.simulated === true
          ? 0
          : null
        : Number(job.estimated_cost_usd)
  };
}
export const calendarPlanDigest = (job: CalendarJob): string =>
  workshopDigest({
    id: job.id,
    ...(job.remote_mission_id && job.remote_mission_id !== job.id
      ? { remoteMissionId: job.remote_mission_id }
      : {}),
    basis: job.basis_digest ?? job.source_digest,
    plan: job.plan,
    settings: job.payload?.input.calendarFeedDigest
  });

export function calendarContext(payload: PreflightMission): CalendarAiContext {
  return payload.input.calendarContext as unknown as CalendarAiContext;
}

/** Resolve only the exact option selected in the reviewed plan. */
export function calendarProposalOption(
  job: CalendarJob,
  request: CalendarAiConfirmRequest
) {
  requireWorkshop(job.plan && job.payload, 'CALENDAR_PROPOSAL_NOT_READY');
  requireWorkshop(
    calendarPlanDigest(job) === request.planDigest,
    'CALENDAR_PLAN_CHANGED'
  );
  const choice = job.plan.selections.find(
    (selection) =>
      selection.itemId === request.obligationId &&
      selection.optionId === request.optionId
  );
  const option = calendarContext(job.payload)
    .items.find((item) => item.id === request.obligationId)
    ?.options.find((candidate) => candidate.id === choice?.optionId);
  requireWorkshop(option, 'CALENDAR_OPTION_NOT_ALLOWED');
  return option;
}
