import { readFile } from 'node:fs/promises';

import type { PublicationLocale } from '@openg7/funding-core';

import {
  PUBLICATION_MESSAGE_MAX_CODE_UNITS,
  isValidPublicationMessage
} from '../../../../packages/funding-core/src/index.js';
import { preparePublicationImage } from '../publication-image.service.js';

import { assert, digest, PublicationAutomationError } from './policy.js';
import type { DerivedPublicationMedia, VisualDelivery } from './visuals.js';

export const sandboxSignatures = {
  'fr-CA':
    "🐉 Vous assistez à une étape du développement d'OpenG7 Funding. Cette publication provient directement de notre environnement Sandbox, dans le cadre de la validation de notre chaîne de diffusion éditoriale.",
  en: "🐉 You're witnessing a milestone in the development of OpenG7 Funding. This post comes directly from our Sandbox environment as we test our editorial publishing process."
} as const;

const locales = ['fr-CA', 'en'] as const;
const suffix = (locale: PublicationLocale) =>
  '\n\n' + sandboxSignatures[locale];

export function editorialBudget(locale?: PublicationLocale): number {
  return (
    PUBLICATION_MESSAGE_MAX_CODE_UNITS - (locale ? suffix(locale).length : 0)
  );
}

/** A saved language can override the default only within an active trial. */
export function deliveryLocale(
  defaultLocale?: PublicationLocale,
  message?: string | null
) {
  return defaultLocale && message
    ? (savedSandboxCopy(message)?.locale ?? defaultLocale)
    : defaultLocale;
}

/** Only a complete, reserved final paragraph can be removed when editing a saved delivery. */
export function savedSandboxCopy(message: string) {
  const locale = locales.find((key) => message.endsWith(suffix(key)));
  if (!locale) return undefined;
  return { locale, editorialMessage: message.slice(0, -suffix(locale).length) };
}

export function publicationCopy(
  message: string,
  sandbox: boolean,
  requested?: PublicationLocale
) {
  assert(
    requested === undefined || locales.includes(requested),
    'INVALID_COMMAND',
    400
  );
  assert(typeof message === 'string', 'INVALID_MESSAGE', 400);
  let editorial = message;
  let locale = requested;
  if (sandbox) {
    for (
      let saved = savedSandboxCopy(editorial);
      saved;
      saved = savedSandboxCopy(editorial)
    ) {
      locale ??= saved.locale;
      editorial = saved.editorialMessage;
    }
  }
  // A misplaced marker, an old trial pasted in production, or an empty post
  // needs an explicit correction. Never truncate a protected recognition block.
  assert(
    isValidPublicationMessage(editorial) &&
      !Object.values(sandboxSignatures).some((text) =>
        editorial.includes(text)
      ),
    'INVALID_MESSAGE',
    400
  );
  if (!sandbox) return message;
  const result = editorial + suffix(locale ?? 'fr-CA');
  assert(isValidPublicationMessage(result), 'INVALID_MESSAGE', 400);
  return result;
}

export function checkPublicationCopy(message: string, sandbox: boolean) {
  assert(publicationCopy(message, sandbox) === message, 'DESTINATION_CHANGED');
  return sandbox ? savedSandboxCopy(message)!.locale : undefined;
}

const assetHash =
  'ecb5340c6594bfcc65d8cf02679bdfb38222dad78e1a76a84c248ac115ead8a2';
// The local development script loads src/ directly. Compiled workers run
// under dist/ with their packaged asset in the API workspace.
const asset = new URL(
  import.meta.url.endsWith('.ts')
    ? '../../assets/sandbox-publication.png'
    : '../../../../../apps/funding-api/assets/sandbox-publication.png',
  import.meta.url
);

/** This first-party visual never counts as a sponsor's approved photograph. */
export async function sandboxVisual(
  row: Pick<VisualDelivery, 'id' | 'publication_format'>,
  locale: PublicationLocale
) {
  const source = await readFile(asset).catch(() => {
    throw new PublicationAutomationError('MEDIA_CHANGED');
  });
  assert(digest(source) === assetHash, 'MEDIA_CHANGED');
  const prepared = await preparePublicationImage(source);
  const snapshot: DerivedPublicationMedia = {
    kind: 'derived',
    id: row.id,
    sandboxLocale: locale,
    format: row.publication_format ?? 'collective_text',
    url: '/api/admin/publication-automation/image-preview?deliveryId=' + row.id,
    alt:
      locale === 'en'
        ? 'OpenG7 Funding — On the way to publishing trials. A golden dragon overlooks a glowing production line.'
        : 'OpenG7 Funding — En route vers les essais de diffusion. Un dragon doré surplombe une chaîne de production lumineuse.',
    hash: assetHash,
    derivedHash: prepared.sha256,
    transform: prepared.transform,
    version: digest(
      [assetHash, prepared.sha256, prepared.transform, locale].join(':')
    ),
    sources: []
  };
  return { snapshot, prepared };
}
