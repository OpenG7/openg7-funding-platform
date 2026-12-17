import type {
  AdminPreflightWorkSession,
  AdminPreflightWorkSessionFilters,
  AdminServicePreparationReceipt
} from '@openg7/funding-core';

export interface PreflightExaminationNavigationTarget {
  readonly contributionId: string;
  readonly obligationId: string;
  readonly position: number;
}

export interface PreflightExaminationNavigation {
  readonly position: number;
  readonly total: number;
  readonly previous: PreflightExaminationNavigationTarget | undefined;
  readonly next: PreflightExaminationNavigationTarget | undefined;
}

export function projectPreflightExaminationNavigation(
  receipt: AdminServicePreparationReceipt | null,
  session: AdminPreflightWorkSession | null,
  obligationId: string,
  stage: AdminPreflightWorkSessionFilters['deskStatus']
): PreflightExaminationNavigation {
  const recorded = session?.items.find(
    (item) =>
      item.contributionId === receipt?.contributionId &&
      item.obligationId === obligationId
  );
  const activeRecordedSession = session?.status === 'active' && recorded;
  const items = activeRecordedSession
    ? session.items
        .filter(
          (item) =>
            item.contributionId === receipt?.contributionId &&
            ((stage ?? 'all') === 'all' || item.currentStatus === stage)
        )
        .map(({ contributionId, obligationId, position }) => ({
          contributionId,
          obligationId,
          position
        }))
    : (receipt?.siblings ?? []).map((service, index) => ({
        contributionId: service.contributionId,
        obligationId: service.id,
        position: index + 1
      }));
  const sourcePosition = activeRecordedSession
    ? recorded.position
    : (receipt?.siblings.findIndex((service) => service.id === obligationId) ??
        -1) + 1;
  const ordered = [...items].sort(
    (left, right) => left.position - right.position
  );

  return {
    position:
      ordered.findIndex((item) => item.obligationId === obligationId) + 1,
    total: ordered.length,
    previous: ordered.filter((item) => item.position < sourcePosition).at(-1),
    next: ordered.find((item) => item.position > sourcePosition)
  };
}
