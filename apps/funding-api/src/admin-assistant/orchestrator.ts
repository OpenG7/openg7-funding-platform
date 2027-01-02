// Orchestrates a single admin assistant query end to end.
//
// Responsibilities: enforce the enabled/configured gates, load the
// deterministic dataset once, build the closed tool registry, run the provider
// under a timeout and tool-call budget, and map everything to the structured,
// anti-hallucination `AdminAssistantQueryResponse`. It never writes data.

import type {
  AdminAssistantQueryResponse,
  AdminAssistantQueryStatus
} from '@openg7/funding-core';
import type { Pool } from 'pg';

import { CohereHttpError } from './cohere-provider.js';
import {
  assistantConversationMode,
  type AdminAssistantConfig
} from './config.js';
import {
  buildSummaryFromDataset,
  loadAttentionDataset
} from './attention.service.js';
import { ADMIN_ASSISTANT_SYSTEM_PROMPT } from './prompt.js';
import { resolveAdminAssistantProvider } from './provider.js';
import { createAssistantToolRegistry } from './tool-registry.js';
import { loadSponsorshipAssistantDataset } from './context.repository.js';

export interface RunAdminAssistantQueryInput {
  readonly pool: Pool | null;
  readonly message: string;
  readonly config: AdminAssistantConfig;
  readonly now?: Date;
  readonly sponsorshipId?: string;
}

const DEFAULT_LIMITATIONS = [
  "L'assistant est en lecture seule : aucune donnée n'est modifiée.",
  'Aucune action financière (approbation, remboursement, publication) ne peut être exécutée.'
];

const baseResponse = (
  config: AdminAssistantConfig,
  now: Date,
  providerName: string
): Pick<
  AdminAssistantQueryResponse,
  'generatedAt' | 'mode' | 'enabled' | 'links' | 'toolInvocations' | 'provider'
> => ({
  generatedAt: now.toISOString(),
  mode: assistantConversationMode(config),
  enabled: config.enabled,
  links: [],
  toolInvocations: [],
  provider: { name: providerName, model: config.model }
});

const disabledResponse = (
  config: AdminAssistantConfig,
  now: Date,
  status: AdminAssistantQueryStatus,
  headline: string
): AdminAssistantQueryResponse => ({
  ...baseResponse(config, now, 'disabled'),
  status,
  answer: [
    {
      kind: 'data_unavailable',
      title: 'Assistant conversationnel indisponible',
      lines: [headline]
    }
  ],
  limitations: DEFAULT_LIMITATIONS
});

export const runAdminAssistantQuery = async (
  input: RunAdminAssistantQueryInput
): Promise<AdminAssistantQueryResponse> => {
  const { config } = input;
  const now = input.now ?? new Date();

  if (!config.enabled) {
    return disabledResponse(
      config,
      now,
      'assistant_disabled',
      "L'assistant IA est désactivé. Le résumé déterministe reste disponible."
    );
  }

  const provider = resolveAdminAssistantProvider(config);
  if (!provider) {
    return disabledResponse(
      config,
      now,
      'provider_not_configured',
      "Aucun fournisseur de modèle n'est configuré. Le résumé déterministe reste disponible."
    );
  }

  if (config.provider === 'cohere' && !input.pool) {
    throw new Error('Assistant data unavailable.');
  }

  const scoped =
    input.sponsorshipId && input.pool
      ? await loadSponsorshipAssistantDataset(
          input.pool,
          input.sponsorshipId,
          now
        )
      : null;
  if (input.sponsorshipId && !scoped)
    return disabledResponse(
      config,
      now,
      'no_results',
      'Commandite introuvable ou indisponible.'
    );
  const dataset =
    scoped?.dataset ?? (await loadAttentionDataset(input.pool, now));
  const rawSummary = buildSummaryFromDataset(dataset, config.maxItemsPerTool);
  const summary = scoped
    ? { ...rawSummary, financialSummary: undefined }
    : rawSummary;
  const registry = new Map(createAssistantToolRegistry(config.maxItemsPerTool));
  if (scoped) {
    for (const name of [
      'get_fund_financial_summary',
      'list_late_publications',
      'list_failed_transactional_emails'
    ])
      registry.delete(name);
  }

  const signal = AbortSignal.timeout(config.timeoutMs);
  let output;
  try {
    output = await provider.generateResponse({
      signal,
      message: input.message,
      systemPrompt: scoped
        ? ADMIN_ASSISTANT_SYSTEM_PROMPT +
          '\nLes lectures et les compteurs portent uniquement sur le dossier sélectionné.'
        : ADMIN_ASSISTANT_SYSTEM_PROMPT,
      registry,
      context: { dataset, summary },
      maxToolCalls: config.maxToolCalls
    });
  } catch (error) {
    const status: AdminAssistantQueryStatus = signal.aborted
      ? 'timeout'
      : 'provider_error';
    return {
      ...baseResponse(config, now, provider.name),
      status,
      answer: [
        {
          kind: 'data_unavailable',
          title:
            status === 'timeout' ? 'Délai dépassé' : 'Erreur du fournisseur',
          lines: [
            status === 'timeout'
              ? "Le fournisseur n'a pas répondu à temps. Réessaie ou consulte le résumé déterministe."
              : error instanceof CohereHttpError
                ? `Cohere a refusé la requête (HTTP ${error.status}). Consulte le résumé déterministe.`
                : 'Le fournisseur a échoué. Consulte le résumé déterministe.'
          ]
        }
      ],
      limitations: DEFAULT_LIMITATIONS
    };
  }

  const producedData = output.toolInvocations.some(
    (invocation) => invocation.resultCount > 0
  );
  const status: AdminAssistantQueryStatus = producedData ? 'ok' : 'no_results';

  return {
    ...baseResponse(config, now, provider.name),
    status,
    answer: output.answer,
    links: output.links,
    toolInvocations: output.toolInvocations,
    provider: { name: provider.name, model: provider.model },
    limitations: [
      ...DEFAULT_LIMITATIONS,
      ...(scoped
        ? [
            'Réponse limitée au dossier sélectionné. Totaux globaux, courriels et calendrier non consultés.'
          ]
        : []),
      ...output.limitations
    ]
  };
};
