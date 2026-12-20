import {
  calendarAiObligationState,
  type CalendarAiJobView,
  type CalendarAiObservation
} from '@openg7/funding-core';

export type CalendarSlot = CalendarAiJobView['slots'][number];

export function calendarDestination(feedId: CalendarSlot['feedId']) {
  const [account, channel] = feedId.split(':');
  const icon =
    channel === 'facebook' || channel === 'linkedin' ? channel : 'globe';
  return {
    account: account === 'openg20' ? 'OpenG20' : 'OpenG7',
    platform:
      channel === 'facebook'
        ? 'Facebook'
        : channel === 'linkedin'
          ? 'LinkedIn'
          : channel,
    icon
  } as const;
}

export interface CalendarCard {
  obligationId: string;
  position: number;
  job: CalendarAiJobView | null;
  slot: CalendarSlot | null;
  state:
    | ReturnType<typeof calendarAiObligationState>['state']
    | 'held'
    | 'replanning';
  error: boolean;
  origin: CalendarAiJobView['simulated'];
  target?: string;
}

/** Only continuous proposals carry an expiry flag. A reservation is final here. */
export function expiredCalendarProposal(
  item: Pick<CalendarCard, 'slot' | 'state'> | undefined,
  now: number
): boolean {
  const slot = item?.slot;
  return (
    item?.state === 'ready' &&
    !!slot &&
    (slot.expired === true ||
      (slot.expired === false && Date.parse(slot.startsAt) <= now))
  );
}

export function calendarCards(
  observation: CalendarAiObservation | null | undefined,
  previous: readonly CalendarCard[],
  targets: ReadonlyMap<string, string>
): CalendarCard[] {
  const ids = new Set(
    observation?.jobs.flatMap((job) => [
      ...(job.obligationIds ?? []),
      ...job.slots.flatMap((slot) =>
        slot.obligationId ? [slot.obligationId] : []
      )
    ])
  );
  const prior = new Map(previous.map((card) => [card.obligationId, card]));
  const cards = [...ids].map((obligationId, index): CalendarCard => {
    const current = calendarAiObligationState(observation, obligationId);
    const { job, state } = current;
    const old = prior.get(obligationId);
    const same = job && old?.job?.id === job.id ? old : null;
    const target =
      job?.replanObligationId ?? (job && (targets.get(job.id) ?? same?.target));
    const replacing =
      !!target && (state === 'processing' || state === 'waiting');
    // A previous date is only a visual reference. No action uses it while the plan is locked.
    const slot = current.slot ?? (replacing ? same?.slot : null) ?? null;
    return {
      obligationId,
      position: old?.position ?? index + 1,
      job,
      slot,
      origin:
        replacing && same?.slot
          ? same.origin
          : ((slot?.reservation?.provenance ?? job)?.simulated ?? null),
      target: target && (replacing || job?.errorCode) ? target : undefined,
      state: replacing
        ? target === obligationId
          ? 'replanning'
          : 'held'
        : state,
      error:
        !!job?.errorCode &&
        state !== 'reserved' &&
        (!target || target === obligationId)
    };
  });
  // Sort once dates arrive. Reordering a provider response must not move an existing card.
  const rank = new Map(
    previous.filter((c) => c.slot).map((c, i) => [c.obligationId, i])
  );
  const instant = (card: CalendarCard) =>
    card.slot
      ? Date.parse(card.slot.reservation?.startsAt ?? card.slot.startsAt)
      : Infinity;
  return cards.sort((a, b) => {
    const left = rank.get(a.obligationId),
      right = rank.get(b.obligationId);
    if (left !== undefined && right !== undefined) return left - right;
    if (left !== undefined || right !== undefined)
      return left === undefined ? 1 : -1;
    return instant(a) - instant(b);
  });
}
