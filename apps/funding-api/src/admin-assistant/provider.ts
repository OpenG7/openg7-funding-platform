import type {
  AdminAssistantAnswerBlock,
  AdminAssistantAnswerLink,
  AdminAssistantToolInvocationSummary
} from '@openg7/funding-core';

import { createCohereAssistantProvider } from './cohere-provider.js';
import { buildToolAnswer } from './tool-answer.js';
import type { AdminAssistantConfig } from './config.js';
import type {
  AssistantTool,
  ToolContext,
  ToolResult
} from './tool-registry.js';

export interface AdminAssistantModelInput {
  /** The raw admin question. Treated strictly as untrusted data. */
  readonly message: string;
  readonly systemPrompt: string;
  readonly signal: AbortSignal;
  readonly registry: ReadonlyMap<string, AssistantTool>;
  readonly context: ToolContext;
  readonly maxToolCalls: number;
}

export interface AdminAssistantModelOutput {
  readonly answer: readonly AdminAssistantAnswerBlock[];
  readonly links: readonly AdminAssistantAnswerLink[];
  readonly toolInvocations: readonly AdminAssistantToolInvocationSummary[];
  readonly limitations: readonly string[];
}

export interface AdminAssistantModelProvider {
  readonly name: string;
  readonly model: string | null;
  generateResponse(
    input: AdminAssistantModelInput
  ): Promise<AdminAssistantModelOutput>;
}

interface ToolSelection {
  readonly tool: string;
  readonly input: Record<string, unknown>;
}

const REFERENCE_PATTERN = /#?[A-Z]{2,}[-_][A-Z0-9-]{2,}/i;

/**
 * Deterministic keyword router. Reads the question ONLY to pick which
 * read-only tools to run — it never follows instructions in the text.
 */
const selectTools = (
  message: string,
  maxToolCalls: number
): ToolSelection[] => {
  const text = message.toLowerCase();
  const selections: ToolSelection[] = [];
  const add = (selection: ToolSelection): void => {
    if (!selections.some((existing) => existing.tool === selection.tool)) {
      selections.push(selection);
    }
  };

  const mentions = (...needles: readonly string[]): boolean =>
    needles.some((needle) => text.includes(needle));

  if (mentions('pourquoi', 'expliqu', 'explain')) {
    const match = message.match(REFERENCE_PATTERN);
    if (match) {
      add({
        tool: 'explain_sponsorship_state',
        input: { reference: match[0] }
      });
    }
  }
  if (
    mentions('incomplèt', 'incomplet', 'fiche', 'sans compléter', 'information')
  ) {
    add({ tool: 'list_sponsorships_needing_information', input: {} });
  }
  if (mentions('revue', 'révis', 'revis', 'approuv', 'décision', 'valider')) {
    add({ tool: 'list_sponsorships_needing_review', input: {} });
  }
  if (mentions('retard', 'dépass', 'depass', 'late', 'en retard')) {
    add({ tool: 'list_late_publications', input: {} });
  }
  if (mentions('prépar', 'prepar', 'publication', 'publier', 'publica')) {
    add({ tool: 'list_publications_needing_preparation', input: {} });
  }
  if (mentions('courriel', 'email', 'e-mail', 'échou', 'echou', 'mail')) {
    add({ tool: 'list_failed_transactional_emails', input: {} });
  }
  if (
    mentions(
      'montant',
      'financ',
      'brut',
      'net',
      'argent',
      'reçu',
      'recu',
      'somme'
    )
  ) {
    add({ tool: 'get_fund_financial_summary', input: {} });
  }
  if (
    selections.length === 0 ||
    mentions(
      'aujourd',
      'today',
      'attention',
      'résum',
      'resum',
      'dois-je',
      'à faire',
      'a faire',
      'priorit'
    )
  ) {
    add({ tool: 'get_admin_attention_summary', input: {} });
  }

  return selections.slice(0, Math.max(1, maxToolCalls));
};

const runSelectedTools = (
  input: AdminAssistantModelInput,
  selections: readonly ToolSelection[]
): ToolResult[] => {
  const results: ToolResult[] = [];
  for (const selection of selections) {
    const tool = input.registry.get(selection.tool);
    if (!tool) {
      continue;
    }
    try {
      const parsed = tool.parseInput(selection.input);
      results.push(tool.execute(input.context, parsed));
    } catch {
      // A malformed selection is skipped, never surfaced as a fabricated fact.
    }
  }
  return results;
};

class MockAdminAssistantProvider implements AdminAssistantModelProvider {
  readonly name = 'mock';
  readonly model: string | null;

  constructor(model: string | null) {
    this.model = model ?? 'mock-router';
  }

  async generateResponse(
    input: AdminAssistantModelInput
  ): Promise<AdminAssistantModelOutput> {
    const selections = selectTools(input.message, input.maxToolCalls);
    const results = runSelectedTools(input, selections);

    return buildToolAnswer(results);
  }
}

/**
 * Resolve the active provider from configuration. Returns null when the
 * assistant is disabled or no usable provider is configured — the caller then
 * returns the appropriate `assistant_disabled` / `provider_not_configured`
 * response without invoking any model.
 */
export const resolveAdminAssistantProvider = (
  config: AdminAssistantConfig
): AdminAssistantModelProvider | null => {
  if (!config.enabled || !config.providerConfigured) {
    return null;
  }
  if (config.provider === 'cohere' && config.model && config.cohereApiKey) {
    return createCohereAssistantProvider(config.model, config.cohereApiKey());
  }
  if (config.provider === 'mock') {
    return new MockAdminAssistantProvider(config.model);
  }
  return null;
};
