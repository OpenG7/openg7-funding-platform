import type { PublicationConnectionFailureCode } from '@openg7/funding-core';

import { isPublicationConnectionFailureCode } from '../../../../packages/funding-core/src/index.js';

import { PublicationAutomationError } from './policy.js';
import { DeliveryFailure } from './provider.js';

/** Classify known failures without inspecting or retaining arbitrary error messages. */
export function connectionFailureCode(
  error: unknown
): PublicationConnectionFailureCode {
  if (
    error instanceof DeliveryFailure ||
    error instanceof PublicationAutomationError
  ) {
    if (isPublicationConnectionFailureCode(error.code)) return error.code;
    if (error instanceof DeliveryFailure) {
      if (
        /^PROVIDER_HTTP_5\d{2}$/.test(error.code) ||
        error.code === 'PROVIDER_HTTP_408'
      )
        return 'PROVIDER_UNAVAILABLE';
      if (/^PROVIDER_HTTP_4\d{2}$/.test(error.code)) return 'PROVIDER_REJECTED';
    }
  }
  return 'CHECK_FAILED';
}
