import type {
  SponsorMediaAnalysisRun,
  SponsorMediaWorkspaceAsset
} from '@openg7/funding-core';

export interface MediaReviewHeroCounts {
  readonly total: number;
  readonly toReview: number;
  readonly approved: number;
  readonly authorizationRequired: number;
}

export interface MediaReviewAnalysisSummary {
  readonly complete: number;
  readonly proposals: number;
  readonly stale: number;
  readonly processing: number;
  readonly signals: number;
}

export function projectMediaReviewHeroCounts(
  assets: readonly SponsorMediaWorkspaceAsset[]
): MediaReviewHeroCounts {
  return {
    total: assets.length,
    toReview: assets.filter((asset) => asset.reviewStatus === 'pending_review')
      .length,
    approved: assets.filter((asset) => asset.reviewStatus === 'approved')
      .length,
    authorizationRequired: assets.filter(
      (asset) =>
        asset.reviewStatus !== 'rejected' && asset.usage?.state !== 'confirmed'
    ).length
  };
}

export function projectMediaReviewAnalysisSummary(
  assets: readonly SponsorMediaWorkspaceAsset[],
  runs: readonly SponsorMediaAnalysisRun[]
): MediaReviewAnalysisSummary {
  const assetIds = new Set(assets.map((asset) => asset.id));
  const relevantRuns = runs.filter((run) => assetIds.has(run.assetId));
  const currentRuns = relevantRuns.filter(
    (run) => !run.stale && run.state === 'succeeded'
  );

  return {
    complete: currentRuns.length,
    proposals: currentRuns.filter(
      (run) => !!run.suggestion && run.review?.decision !== 'rejected'
    ).length,
    stale: relevantRuns.filter((run) => run.stale).length,
    processing: relevantRuns.filter(
      (run) =>
        !run.stale && (run.state === 'queued' || run.state === 'processing')
    ).length,
    signals: currentRuns.reduce(
      (count, run) => count + (run.suggestion?.signals.length ?? 0),
      0
    )
  };
}
