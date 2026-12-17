import {
  isPublicationConnectionFailureCode,
  type PublicationAutomationState
} from '@openg7/funding-core';

import type { AdminIconName } from '../admin-ui/admin-icon.component.js';
import type { AdminStatusLightTone } from '../admin-ui/admin-status-light.component.js';

type DestinationFeed = PublicationAutomationState['feeds'][number];

export interface DestinationSettingsPresentationInput {
  readonly id: string | null;
  readonly feed: DestinationFeed | null;
  readonly stale: boolean;
  readonly loading: boolean;
  readonly busy: boolean;
  readonly writePending: boolean;
  readonly canWrite: boolean;
  readonly clock: number;
}

export interface DestinationSettingsAccessState {
  readonly state: string;
  readonly tone: AdminStatusLightTone;
  readonly icon: AdminIconName;
}

export interface DestinationDeveloperVariable {
  readonly id: string;
  readonly label: string;
  readonly name: string;
}

export interface DestinationSettingsPresentation {
  readonly name: string | null;
  readonly developerVariables: readonly DestinationDeveloperVariable[];
  readonly legacyDeveloperVariables: readonly string[];
  readonly connectionTone: AdminStatusLightTone;
  readonly connectionFailure: {
    readonly code: NonNullable<DestinationFeed['connectionFailureCode']> | null;
    readonly checkedAt: string | null;
  } | null;
  readonly accessState: DestinationSettingsAccessState;
  readonly checkUnavailable:
    'readOnly' | 'disabled' | 'pending' | 'reading' | 'checking' | null;
}

function hasDatedCheck(feed: DestinationFeed, clock: number): boolean {
  const checked = Date.parse(feed.checkedAt ?? '');
  return Number.isFinite(checked) && checked <= clock;
}

/** Derive the read-only destination status shown beside editable settings. */
export function destinationSettingsPresentation(
  input: DestinationSettingsPresentationInput
): DestinationSettingsPresentation {
  const feed = input.feed;
  const developerVariables = !feed
    ? []
    : (() => {
        const [target, channel] = feed.id.split(':');
        const prefix = `SOCIAL_PUBLICATION_${target.toUpperCase()}_${channel.toUpperCase()}`;
        return [
          { id: 'mode', label: 'mode', name: 'SOCIAL_PUBLICATION_MODE' },
          {
            id: 'account',
            label:
              channel === 'facebook' ? 'facebookAccount' : 'linkedinAccount',
            name: `${prefix}_ACCOUNT_ID`
          },
          { id: 'token', label: 'token', name: `${prefix}_ACCESS_TOKEN` },
          { id: 'expiry', label: 'expiry', name: `${prefix}_EXPIRES_AT` }
        ];
      })();
  const legacyDeveloperVariables = !feed?.id.startsWith('openg7:')
    ? []
    : feed.id.endsWith(':facebook')
      ? [
          'SOCIAL_PUBLICATION_FACEBOOK_PAGE_ID',
          'SOCIAL_PUBLICATION_FACEBOOK_PAGE_ACCESS_TOKEN'
        ]
      : [
          'SOCIAL_PUBLICATION_LINKEDIN_ORGANIZATION_ID',
          'SOCIAL_PUBLICATION_LINKEDIN_ACCESS_TOKEN'
        ];
  const checkedAt = Date.parse(feed?.checkedAt ?? '');
  const dated = Number.isFinite(checkedAt) && checkedAt <= input.clock;
  const connectionFailure =
    !feed || (feed.connection !== 'error' && feed.connection !== 'expired')
      ? null
      : {
          code:
            dated &&
            isPublicationConnectionFailureCode(feed.connectionFailureCode)
              ? feed.connectionFailureCode
              : null,
          checkedAt: dated ? feed.checkedAt : null
        };
  const connectionTone: AdminStatusLightTone =
    !feed || input.stale || feed.mode === 'disabled'
      ? 'unknown'
      : input.busy && !input.writePending
        ? 'enabled'
        : feed.connection === 'error' || feed.connection === 'expired'
          ? 'error'
          : feed.connection === 'unchecked'
            ? 'attention'
            : feed.mode === 'live' && hasDatedCheck(feed, input.clock)
              ? 'ready'
              : 'unknown';
  let accessState: DestinationSettingsAccessState;
  if (input.loading) {
    accessState = { state: 'reading', tone: 'enabled', icon: 'refresh' };
  } else if (input.busy && !input.writePending) {
    accessState = { state: 'checking', tone: 'enabled', icon: 'globe' };
  } else if (input.stale) {
    accessState = { state: 'stale', tone: 'attention', icon: 'clock' };
  } else if (feed?.mode === 'disabled') {
    accessState = { state: 'disabled', tone: 'unknown', icon: 'database' };
  } else if (!feed?.configured) {
    accessState = { state: 'missing', tone: 'attention', icon: 'settings' };
  } else if (feed.mode === 'mock') {
    accessState = { state: 'simulation', tone: 'attention', icon: 'info' };
  } else if (feed.connection === 'expired' || feed.connection === 'error') {
    accessState = { state: feed.connection, tone: 'error', icon: 'warning' };
  } else if (feed.connection === 'ready' && hasDatedCheck(feed, input.clock)) {
    accessState = { state: 'ready', tone: 'ready', icon: 'check' };
  } else {
    accessState = {
      state: feed.connection === 'ready' ? 'undated' : 'unchecked',
      tone: 'attention',
      icon: 'globe'
    };
  }
  const checkUnavailable = !input.canWrite
    ? 'readOnly'
    : feed?.mode === 'disabled'
      ? 'disabled'
      : input.writePending
        ? 'pending'
        : input.loading
          ? 'reading'
          : input.busy
            ? 'checking'
            : null;

  return {
    name: feed
      ? `${feed.id.endsWith('facebook') ? 'Facebook' : 'LinkedIn'} · ${feed.id.split(':')[0].toUpperCase()}`
      : input.id,
    developerVariables,
    legacyDeveloperVariables,
    connectionTone,
    connectionFailure,
    accessState,
    checkUnavailable
  };
}
