// Configuration for the admin AI assistant, read from the environment.
//
// The platform must stay fully functional when the assistant is disabled, so
// every value has a safe default and `enabled` defaults to false. The provider
// API key is read but NEVER logged or returned to the client.

import type { AdminAssistantMode } from '@openg7/funding-core';

import {
  parseBooleanEnv as parseBool,
  parsePositiveIntegerEnv as parsePositiveInt
} from '../environment-values.js';

export type AdminAssistantProviderKind = 'disabled' | 'mock' | 'cohere';

export interface AdminAssistantConfig {
  readonly enabled: boolean;
  /** Recognized provider selection. Unknown values resolve to `disabled`. */
  readonly provider: AdminAssistantProviderKind;
  /** Configuration readiness, independent of upstream availability. */
  readonly providerConfigured: boolean;
  readonly rawProvider: string;
  readonly model: string | null;
  readonly hasApiKey: boolean;
  /** The credential is captured privately, never logged or serialised with config. */
  readonly cohereApiKey?: () => string;
  readonly maxToolCalls: number;
  readonly timeoutMs: number;
  readonly maxMessageLength: number;
  readonly maxItemsPerTool: number;
}

type EnvSource = Record<string, string | undefined>;

export function assistantConversationMode(
  config: AdminAssistantConfig
): AdminAssistantMode {
  if (!config.enabled || !config.providerConfigured) return 'disabled';
  return config.provider === 'cohere' ? 'live' : config.provider;
}

export const loadAdminAssistantConfig = (
  env: EnvSource = process.env
): AdminAssistantConfig => {
  const enabled = parseBool(env.ADMIN_AI_ASSISTANT_ENABLED, false);
  const rawProvider = (env.ADMIN_AI_PROVIDER ?? '').trim().toLowerCase();
  const provider: AdminAssistantProviderKind =
    rawProvider === 'mock' || rawProvider === 'cohere'
      ? rawProvider
      : 'disabled';
  const model = env.ADMIN_AI_MODEL?.trim() || null;
  const apiKey = env.ADMIN_AI_API_KEY?.trim();
  const cohereConfigured =
    enabled &&
    provider === 'cohere' &&
    apiKey &&
    model &&
    /^[a-zA-Z0-9][\w.-]{0,127}$/.test(model);

  return {
    enabled,
    provider,
    providerConfigured:
      (enabled && provider === 'mock') || Boolean(cohereConfigured),
    rawProvider,
    model,
    hasApiKey: Boolean(apiKey),
    ...(cohereConfigured && { cohereApiKey: () => apiKey }),
    maxToolCalls: parsePositiveInt(env.ADMIN_AI_MAX_TOOL_CALLS, 6, 20),
    timeoutMs: parsePositiveInt(env.ADMIN_AI_TIMEOUT_MS, 15_000, 60_000),
    maxMessageLength: parsePositiveInt(
      env.ADMIN_AI_MAX_MESSAGE_LENGTH,
      2000,
      8000
    ),
    maxItemsPerTool: parsePositiveInt(env.ADMIN_AI_MAX_ITEMS_PER_TOOL, 25, 100)
  };
};
