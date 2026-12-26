import type {
  CheckoutRequest,
  CheckoutResult,
  FundTransparencyPublicResponse,
  PublicBuildersResponse,
  PublicPublicationSchedule,
  PublicFundingRuntimeConfig,
  PublicReferenceLookupRequest,
  PublicReferenceLookupResponse,
  PublicSponsorshipBatchAvailabilityResponse,
  PublicSponsorshipsResponse,
  ReferenceRecoveryRequest,
  ReferenceRecoveryResult
} from '@openg7/funding-core';
import {
  normalizeSponsorshipOfferSnapshot,
  normalizeSponsorshipOfferFormats,
  type SponsorshipOfferQuote,
  type SponsorshipOfferFormatOptions
} from '@openg7/funding-core';

import {
  CheckoutReconciliationRequiredError,
  CheckoutCharterChangedError,
  CheckoutOfferChangedError
} from './checkout-error.js';

/** Public funding endpoints; checkout attempts and return URLs belong to FundingService. */
export class FundingPublicClient {
  constructor(private readonly apiBaseUrl: string) {}
  async sponsorshipOffer(
    amountMinor: number,
    currency: string,
    signal?: AbortSignal,
    formats?: SponsorshipOfferFormatOptions
  ): Promise<SponsorshipOfferQuote> {
    const params = new URLSearchParams({
      amountMinor: String(amountMinor),
      currency
    });
    for (const [channel, format] of Object.entries(
      normalizeSponsorshipOfferFormats(formats) ?? {}
    ))
      params.set(channel + 'Format', format);
    const response = await fetch(
      `${this.apiBaseUrl}/sponsorship-offer?${params}`,
      {
        method: 'GET',
        cache: 'no-store',
        signal,
        headers: { Accept: 'application/json' }
      }
    );
    if (!response.ok) throw new Error('SPONSORSHIP_OFFER_UNAVAILABLE');
    const data: unknown = await response.json();
    const snapshot = normalizeSponsorshipOfferSnapshot(data);
    for (const [channel, format] of Object.entries(formats ?? {})) {
      const benefit = snapshot.benefits.find(
        (item) => item.channel === channel
      );
      if (benefit && benefit.format !== format)
        throw new Error('SPONSORSHIP_OFFER_UNAVAILABLE');
    }
    const fingerprint = (data as { fingerprint?: unknown }).fingerprint;
    if (
      snapshot.amountMinor !== amountMinor ||
      snapshot.currency !== currency ||
      typeof fingerprint !== 'string' ||
      !/^[a-f0-9]{64}$/.test(fingerprint)
    )
      throw new Error('SPONSORSHIP_OFFER_UNAVAILABLE');
    return { ...snapshot, fingerprint };
  }
  async sponsorshipCharter(): Promise<
    import('@openg7/funding-core').PublicSponsorshipCharter
  > {
    const response = await fetch(`${this.apiBaseUrl}/sponsorship-charter`, {
      cache: 'no-store'
    });
    if (!response.ok) throw new Error('CHARTER_UNAVAILABLE');
    const result =
      (await response.json()) as import('@openg7/funding-core').PublicSponsorshipCharter;
    if (
      typeof result.active !== 'boolean' ||
      typeof result.policyVersion !== 'string' ||
      (result.active &&
        (!result.fingerprint || !result.text?.fr || !result.text.en))
    )
      throw new Error('CHARTER_UNAVAILABLE');
    return result;
  }

  async startCheckout(request: CheckoutRequest): Promise<CheckoutResult> {
    const response = await fetch(`${this.apiBaseUrl}/checkout-sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request)
    });

    if (!response.ok) {
      const charterFailure = (await response
        .clone()
        .json()
        .catch(() => null)) as { code?: string } | null;
      if (
        [
          'SPONSORSHIP_OFFER_ACCEPTANCE_REQUIRED',
          'SPONSORSHIP_OFFER_CHANGED',
          'SPONSORSHIP_OFFER_INVALID'
        ].includes(charterFailure?.code ?? '')
      )
        throw new CheckoutOfferChangedError(charterFailure!.code);
      if (
        [
          'CHARTER_VERSION_CHANGED',
          'CHARTER_NOT_ACTIVE',
          'CHARTER_ACCEPTANCE_REQUIRED',
          'CHARTER_ACCEPTANCE_INVALID'
        ].includes(charterFailure?.code ?? '')
      )
        throw new CheckoutCharterChangedError(charterFailure!.code);
      if (response.status === 409) {
        const failure: unknown = await response.json().catch(() => null);
        if (
          typeof failure === 'object' &&
          failure !== null &&
          'code' in failure &&
          failure.code === 'CHECKOUT_RECONCILIATION_REQUIRED'
        ) {
          throw new CheckoutReconciliationRequiredError();
        }
      }
      throw new Error('Checkout API is unavailable.');
    }

    const result: unknown = await response.json();
    if (
      typeof result !== 'object' ||
      result === null ||
      !('status' in result) ||
      (result.status !== 'mocked' && result.status !== 'redirected') ||
      !('checkoutId' in result) ||
      typeof result.checkoutId !== 'string' ||
      result.checkoutId.length === 0 ||
      !('redirectUrl' in result) ||
      typeof result.redirectUrl !== 'string' ||
      result.redirectUrl.length === 0
    ) {
      throw new Error('Checkout API returned an invalid response.');
    }
    return result as CheckoutResult;
  }

  async getPublicFundingConfig(): Promise<PublicFundingRuntimeConfig> {
    return this.getPublicData(
      '/public/funding-config',
      'Funding runtime config could not be loaded.'
    );
  }

  async getPublicBuilders(
    page: number,
    pageSize: number,
    signal?: AbortSignal
  ): Promise<PublicBuildersResponse> {
    const params = this.paginationParams(page, pageSize);
    return this.getPublicData(
      `/public/builders?${params}`,
      'Failed to load public builders',
      { signal }
    );
  }

  supportsFundEvents = false;
  async getPublicTransparency(
    signal?: AbortSignal
  ): Promise<FundTransparencyPublicResponse> {
    return this.getPublicData(
      '/public/fund-transparency',
      'Failed to load public transparency data',
      { method: 'GET', signal }
    );
  }

  async publicationSchedule(
    signal: AbortSignal
  ): Promise<PublicPublicationSchedule> {
    const result = await this.getPublicData<PublicPublicationSchedule>(
      '/public/publication-schedule',
      'Schedule unavailable',
      { signal }
    );
    if (
      result?.available !== true ||
      !Array.isArray(result.entries) ||
      result.entries.length > 24 ||
      !result.entries.every(
        (item) =>
          item &&
          typeof item.simulated === 'boolean' &&
          ['sponsorship', 'news', 'achievement', 'campaign'].includes(
            item.kind
          ) &&
          ['continuous', 'planned'].includes(item.flow) &&
          typeof item.feed === 'string' &&
          /^openg(?:7|20):(facebook|linkedin)$/.test(item.feed) &&
          typeof item.startsAt === 'string' &&
          Number.isFinite(Date.parse(item.startsAt))
      )
    )
      throw new Error('Schedule unavailable');
    return result;
  }

  async getPublicSponsorshipPage(
    page: number,
    pageSize: number,
    signal?: AbortSignal
  ): Promise<PublicSponsorshipsResponse> {
    return this.getPublicSponsorships(
      signal,
      this.paginationParams(page, pageSize)
    );
  }

  async getPublicSponsorships(
    signal?: AbortSignal,
    params?: URLSearchParams
  ): Promise<PublicSponsorshipsResponse> {
    return this.getPublicData(
      `/public/sponsorships${params ? '?' + params : ''}`,
      'Failed to load public sponsorship data',
      { method: 'GET', signal }
    );
  }

  async lookupPublicReference(
    payload: PublicReferenceLookupRequest,
    signal?: AbortSignal
  ): Promise<PublicReferenceLookupResponse> {
    const response = await fetch(`${this.apiBaseUrl}/reference-lookup`, {
      signal,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error('OpenG7 reference lookup could not be completed.');
    }

    return (await response.json()) as PublicReferenceLookupResponse;
  }

  async requestContributionReferenceRecovery(
    payload: ReferenceRecoveryRequest,
    signal?: AbortSignal
  ): Promise<ReferenceRecoveryResult> {
    const response = await fetch(`${this.apiBaseUrl}/reference-recovery`, {
      signal,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error('Reference recovery could not be requested.');
    }

    const result = (await response.json()) as ReferenceRecoveryResult;
    if (result.accepted !== true) {
      throw new Error('Reference recovery was not accepted.');
    }
    return result;
  }

  async getSponsorshipBatchAvailability(): Promise<PublicSponsorshipBatchAvailabilityResponse> {
    return this.getPublicData(
      '/public/sponsorship-batches/availability',
      'Sponsorship batch availability could not be loaded.'
    );
  }

  private paginationParams(page: number, pageSize: number): URLSearchParams {
    return new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize)
    });
  }

  private async getPublicData<T>(
    path: string,
    fallback: string,
    options: { readonly method?: 'GET'; readonly signal?: AbortSignal } = {
      method: 'GET'
    }
  ): Promise<T> {
    const response = await fetch(`${this.apiBaseUrl}${path}`, {
      ...options,
      headers: { Accept: 'application/json' }
    });

    if (!response.ok) {
      throw new Error(fallback);
    }

    if (path === '/public/fund-transparency')
      this.supportsFundEvents =
        response.headers?.get?.('X-OpenG7-Fund-Events') === '1';
    return (await response.json()) as T;
  }
}
