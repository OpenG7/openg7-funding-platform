import type { SponsorMediaUsageRights } from '@openg7/funding-core';

import { sandboxFixtureImage } from './sandbox-fixture-images.js';
import {
  SponsorMediaUploadError,
  type SponsorMediaAdminUploadInput
} from './sponsor-media-upload/request.js';

/** Only exact repository-generated illustrations can receive synthetic preparation data. */
export async function sandboxFixtureMediaDefaults(
  input: SponsorMediaAdminUploadInput
): Promise<{
  altText: string;
  usage: SponsorMediaUsageRights;
}> {
  const files = [
    'sandbox-demo-logo.png',
    'sandbox-demo-photo-1.png',
    'sandbox-demo-photo-2.png'
  ];
  const descriptions = [
    'Logo fictif OpenG7 : cercle bleu, contour doré et signe plus cyan.',
    'Illustration fictive d’un atelier OpenG7 : bâtiments géométriques sur un paysage bleu.',
    'Illustration fictive du réseau OpenG7 : bâtiments géométriques sur un paysage doré.'
  ];
  const index = files.indexOf(input.filename);
  if (
    index < 0 ||
    !input.fillOnly ||
    input.kind !== (index === 0 ? 'logo' : 'supporting_image') ||
    !input.bytes.equals(await sandboxFixtureImage(index))
  )
    throw new SponsorMediaUploadError('SANDBOX_FIXTURE_IMAGE_REQUIRED', 400);
  return {
    altText: descriptions[index]!,
    usage: {
      state: 'confirmed',
      channels: ['website', 'facebook', 'linkedin'],
      targets: ['openg7', 'openg20'],
      transformations: ['technical', 'crop', 'composite', 'portrait'],
      credit: 'OpenG7 Sandbox — illustration synthétique',
      restrictions: null
    }
  };
}
