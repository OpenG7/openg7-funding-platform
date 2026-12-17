import type {
  PilotAction,
  PilotDecision,
  PilotDomain
} from '@openg7/funding-core';

import type { AdminIconName } from '../../components/admin-ui/admin-icon.component.js';

type Translate = (key: string) => string;

export function pilotageDomainIcon(
  domain: PilotDomain,
  domains: readonly { id: PilotDomain; icon: AdminIconName }[]
): AdminIconName {
  return domains.find((item) => item.id === domain)?.icon ?? 'audit';
}

export function pilotageDecisionKind(
  decision: PilotDecision,
  translate: Translate,
  translatePilotage: Translate
): string {
  if (decision.kind.startsWith('publication_') && decision.publication)
    return translatePilotage('kinds.' + decision.kind);
  if (decision.kind === 'project_review')
    return translatePilotage('kinds.project_review');
  const key = 'admin.attention.types.' + decision.kind;
  const label = translate(key);
  return label === key
    ? translatePilotage('domains.' + decision.domain)
    : label;
}

export function pilotageActionLabel(
  action: PilotAction,
  translatePilotage: Translate
): string {
  return translatePilotage('actions.' + action.replace('.', '_'));
}

export function pilotageConsequence(
  action: PilotAction | undefined,
  translatePilotage: Translate
): string {
  return translatePilotage(
    'consequences.' + (action?.replace('.', '_') ?? 'details')
  );
}

export function pilotageDate(
  value: string | null,
  language: string,
  translatePilotage: Translate
): string {
  return value
    ? new Intl.DateTimeFormat(language, {
        dateStyle: 'medium',
        timeStyle: 'short'
      }).format(new Date(value))
    : translatePilotage('undated');
}

export function pilotageErrorLabel(
  code: string,
  translate: Translate,
  translatePilotage: Translate
): string {
  const programme = 'admin.programme.errors.' + code;
  const programmeLabel = translate(programme);
  if (programmeLabel !== programme) return programmeLabel;
  const key = 'admin.pilotage.errors.' + code;
  const label = translate(key);
  if (label !== key) return label;
  const existing = 'admin.publicationAutomation.errors.' + code;
  const translated = translate(existing);
  return translated !== existing
    ? translated
    : translatePilotage('errors.generic');
}
