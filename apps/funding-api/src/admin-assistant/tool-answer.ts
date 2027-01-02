import type {
  AdminAssistantAnswerBlock,
  AdminAssistantAnswerLink,
  AdminAssistantToolInvocationSummary,
  AdminAttentionItem
} from '@openg7/funding-core';

import type { AdminAssistantModelOutput } from './provider.js';
import type { ToolResult } from './tool-registry.js';

const isAttentionItemArray = (value: unknown): value is AdminAttentionItem[] =>
  Array.isArray(value);

const factLinesForResult = (result: ToolResult): string[] => {
  if (result.tool === 'get_admin_attention_summary') {
    const summary = result.data as {
      readonly counts: {
        readonly urgent: number;
        readonly today: number;
        readonly thisWeek: number;
      };
    };
    return [
      `Éléments urgents : ${summary.counts.urgent}.`,
      `À traiter aujourd'hui : ${summary.counts.today}.`,
      `Cette semaine : ${summary.counts.thisWeek}.`
    ];
  }

  if (result.tool === 'get_fund_financial_summary') {
    const financial = result.data as {
      readonly grossPaid: number;
      readonly refunded: number;
      readonly currency: string;
    };
    return [
      `Montant brut payé : ${financial.grossPaid} ${financial.currency}.`,
      `Remboursements : ${financial.refunded} ${financial.currency}.`,
      'Montant net estimé : non calculé (frais Stripe non inclus).'
    ];
  }

  if (result.tool === 'explain_sponsorship_state') {
    const data = result.data as {
      readonly found: boolean;
      readonly reference?: string;
      readonly paymentStatus?: string;
      readonly reviewStatus?: string;
      readonly ficheComplete?: boolean;
      readonly flaggedAs?: readonly string[];
    };
    if (!data.found) {
      return [];
    }
    return [
      `Référence ${data.reference} : paiement ${data.paymentStatus}, revue ${data.reviewStatus}, fiche ${data.ficheComplete ? 'complète' : 'incomplète'}.`,
      `Signalée par : ${data.flaggedAs && data.flaggedAs.length > 0 ? data.flaggedAs.join(', ') : 'aucun détecteur'}.`
    ];
  }

  if (isAttentionItemArray(result.data)) {
    if (result.data.length === 0) {
      return [`Aucun élément détecté (${result.tool}).`];
    }
    return result.data
      .slice(0, 5)
      .map((item) => `${item.title} — ${item.explanation}`);
  }

  return [];
};

const linksForResults = (
  results: readonly ToolResult[]
): AdminAssistantAnswerLink[] => {
  const links: AdminAssistantAnswerLink[] = [];
  const seen = new Set<string>();
  for (const result of results) {
    if (!isAttentionItemArray(result.data)) {
      continue;
    }
    for (const item of result.data.slice(0, 5)) {
      if (item.adminUrl && !seen.has(item.adminUrl)) {
        seen.add(item.adminUrl);
        links.push({ label: item.title, adminUrl: item.adminUrl });
      }
    }
  }
  return links;
};

export function buildToolAnswer(
  results: readonly ToolResult[],
  interpretation?: string
): AdminAssistantModelOutput {
  const factLines = results.flatMap(factLinesForResult);
  const producedData = results.some((result) => result.resultCount > 0);

  const answer: AdminAssistantAnswerBlock[] = [];
  answer.push({
    kind: 'facts',
    title: 'Faits (issus des outils)',
    lines:
      factLines.length > 0
        ? factLines
        : ['Aucun dossier ne correspond à cette question pour le moment.']
  });

  answer.push({
    kind: 'interpretation',
    title: 'Interprétation',
    lines: [
      interpretation ??
        (producedData
          ? 'Les éléments ci-dessus sont classés par priorité; traite les urgents en premier.'
          : "Rien d'actionnable n'a été détecté pour cette demande.")
    ]
  });

  const firstItem = results
    .flatMap((result) => (isAttentionItemArray(result.data) ? result.data : []))
    .at(0);
  if (firstItem) {
    answer.push({
      kind: 'recommendation',
      title: 'Recommandation (suggestion, non exécutée)',
      lines: [
        `Suggestion : ${firstItem.suggestedActions[0]?.label ?? 'Ouvrir le dossier concerné'} — ${firstItem.title}.`
      ]
    });
  }

  return {
    answer,
    links: linksForResults(results),
    toolInvocations: results.map(
      (result): AdminAssistantToolInvocationSummary => ({
        tool: result.tool,
        resultCount: result.resultCount
      })
    ),
    limitations: [
      'Réponses fondées uniquement sur des outils en lecture seule.',
      "L'assistant ne peut ni approuver, ni rembourser, ni publier, ni modifier une donnée."
    ]
  };
}
