import { createHash, randomUUID } from 'node:crypto';
export function readyDetail(mission, status = 'review_ready') {
  const kinds = ['completeness', 'preparation-policy', 'output-check', 'draft'];
  const results = kinds.map((kind) => ({
    id: randomUUID(),
    taskId: randomUUID(),
    kind,
    version: 1,
    obsolete: false,
    output:
      kind === 'draft'
        ? {
            title: 'Synthetic draft',
            summary: 'Prepared for review',
            body: 'Draft only, no business decision.',
            warnings: ['Simulation deterministic.']
          }
        : kind === 'output-check'
          ? { passed: true, sourceVersion: mission.source.version }
          : kind === 'preparation-policy'
            ? {
                businessDecisionAllowed: false,
                externalPublicationAllowed: false,
                humanReviewRequired: true
              }
            : { complete: true },
    provenance: {
      provider: 'mock',
      model: 'deterministic-v1',
      simulated: true,
      generatedAt: new Date().toISOString(),
      inputHash: createHash('sha256')
        .update(JSON.stringify(mission.input))
        .digest('hex'),
      estimatedCostUsd: 0,
      inputVersion: mission.source.version
    }
  }));
  const draft = results.find((item) => item.kind === 'draft');
  return {
    mission: { ...mission, id: mission.missionId, status, revision: 1 },
    results,
    proposals: [
      {
        id: randomUUID(),
        missionId: mission.missionId,
        tenantId: mission.tenantId,
        source: mission.source,
        status: 'prepared',
        version: 1,
        type: 'review',
        risk: 'normal',
        authority: 'source_application',
        businessDecisionExecuted: false,
        sourceVersion: mission.source.version,
        draftResultId: draft.id,
        resultIds: results.map((item) => item.id),
        checks: results
          .filter((item) => item.kind !== 'draft')
          .map((item) => ({
            kind: item.kind,
            resultId: item.id,
            passed: true
          })),
        anomalies: [],
        blockingConditions: ['Funding must authorize the next action.']
      }
    ]
  };
}
