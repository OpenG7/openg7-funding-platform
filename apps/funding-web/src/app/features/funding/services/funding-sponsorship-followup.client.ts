import type {
  SponsorMediaDeleteRequest,
  SponsorMediaDeleteResult,
  SponsorMediaKind,
  SponsorMediaUploadResult,
  SponsorshipDetailsResult,
  SponsorshipDraftRequest,
  SponsorshipDraftSnapshot,
  SponsorshipFollowupDetailsRequest,
  SponsorshipFollowupResponse,
  SponsorshipMediaResponse
} from '@openg7/funding-core';

import { SponsorshipFollowupError } from '../models/sponsorship-followup-ui.js';

import { SponsorMediaUploadError } from './sponsor-media-upload-feedback.js';

/** Private sponsor follow-up endpoints; tokens retain their endpoint-specific location. */
export class FundingSponsorshipFollowupClient {
  constructor(private readonly apiBaseUrl: string) {}
  async moderation(
    token: string
  ): Promise<import('@openg7/funding-core').SponsorshipModerationResponse> {
    const response = await fetch(
      `${this.apiBaseUrl}/sponsorship-followup/moderation?${new URLSearchParams({ token })}`,
      { cache: 'no-store' }
    );
    if (!response.ok) throw new SponsorshipFollowupError(response.status);
    return response.json();
  }
  async reconsideration(
    payload: import('@openg7/funding-core').SponsorshipReconsiderationRequest
  ): Promise<{ id: string; state: string }> {
    return this.moderationMutation(
      '/sponsorship-followup/reconsideration',
      payload
    );
  }
  async correction(
    payload: import('@openg7/funding-core').SponsorshipCorrectionRequest
  ): Promise<SponsorshipDetailsResult> {
    return this.moderationMutation('/sponsorship-followup/correction', payload);
  }
  private async moderationMutation<T>(
    path: string,
    payload: unknown
  ): Promise<T> {
    const response = await fetch(`${this.apiBaseUrl}${path}`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as {
        code?: string;
      };
      throw new SponsorshipFollowupError(response.status, data.code ?? '');
    }
    return response.json() as Promise<T>;
  }

  listOrganizationImages(
    token: string,
    sourceId: string
  ): Promise<import('@openg7/funding-core').SponsorLibraryImage[]> {
    return this.moderationMutation('/sponsorship-followup/organization', {
      token,
      action: 'images',
      sourceId
    });
  }
  async organizationImage(
    token: string,
    sourceId: string,
    item: import('@openg7/funding-core').SponsorLibraryImage
  ): Promise<Blob> {
    const response = await fetch(
      this.apiBaseUrl + '/sponsorship-followup/organization',
      {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          sourceId,
          action: 'content',
          assetId: item.id,
          version: item.version
        })
      }
    );
    if (
      !response.ok ||
      response.headers.get('content-type')?.split(';')[0] !== 'image/webp'
    )
      throw new SponsorshipFollowupError(response.status);
    return response.blob();
  }
  requestOrganizationAccess(
    token: string,
    locale: 'fr-CA' | 'en'
  ): Promise<{ requested: true }> {
    return this.moderationMutation(
      '/sponsorship-followup/organization/access',
      { token, locale }
    );
  }
  organizationWorkspace(
    command: import('@openg7/funding-core').SponsorOrganizationCommand
  ): Promise<import('@openg7/funding-core').SponsorOrganizationWorkspace> {
    return this.moderationMutation(
      '/sponsorship-followup/organization',
      command
    );
  }
  async getSponsorshipFollowup(
    token: string
  ): Promise<SponsorshipFollowupResponse> {
    const params = new URLSearchParams({ token });
    const response = await fetch(
      `${this.apiBaseUrl}/sponsorship-followup?${params.toString()}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json'
        }
      }
    );

    if (!response.ok) {
      throw new SponsorshipFollowupError(response.status);
    }

    return (await response.json()) as SponsorshipFollowupResponse;
  }

  async requestSponsorshipAccess(
    email: string,
    locale: 'fr-CA' | 'en',
    signal?: AbortSignal
  ): Promise<void> {
    const response = await fetch(
      `${this.apiBaseUrl}/sponsorship-followup/recover`,
      {
        signal,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, locale })
      }
    );
    if (!response.ok || (await response.json()).accepted !== true)
      throw new SponsorshipFollowupError(response.status);
  }

  async getSponsorshipDraft(token: string): Promise<SponsorshipDraftSnapshot> {
    const response = await fetch(
      `${this.apiBaseUrl}/sponsorship-followup/draft?${new URLSearchParams({ token })}`,
      { cache: 'no-store' }
    );
    if (!response.ok) throw new SponsorshipFollowupError(response.status);
    return response.json();
  }

  async saveSponsorshipDraft(
    payload: SponsorshipDraftRequest
  ): Promise<SponsorshipDraftSnapshot> {
    const response = await fetch(
      `${this.apiBaseUrl}/sponsorship-followup/draft`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }
    );
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new SponsorshipFollowupError(response.status, error.code ?? '');
    }
    return response.json();
  }

  async submitSponsorshipFollowupDetails(
    payload: SponsorshipFollowupDetailsRequest
  ): Promise<SponsorshipDetailsResult> {
    const response = await fetch(
      `${this.apiBaseUrl}/sponsorship-followup/details`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      }
    );

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new SponsorshipFollowupError(response.status, error.code ?? '');
    }

    return (await response.json()) as SponsorshipDetailsResult;
  }

  async getSponsorshipMedia(token: string): Promise<SponsorshipMediaResponse> {
    const params = new URLSearchParams({ token });
    const response = await fetch(
      `${this.apiBaseUrl}/sponsorship-followup/media?${params.toString()}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!response.ok) {
      throw new Error('Sponsorship media could not be loaded.');
    }
    return (await response.json()) as SponsorshipMediaResponse;
  }

  async getSponsorshipMediaPreview(
    token: string,
    assetId: string
  ): Promise<Blob> {
    const response = await fetch(
      `${this.apiBaseUrl}/sponsorship-followup/media/content/${encodeURIComponent(assetId)}`,
      {
        headers: {
          Accept: 'image/*',
          'X-Sponsorship-Followup-Token': token
        }
      }
    );
    if (!response.ok) {
      throw new Error('Sponsorship media preview could not be loaded.');
    }
    return response.blob();
  }

  async uploadSponsorshipMedia(
    token: string,
    kind: SponsorMediaKind,
    file: File,
    altText: string | undefined,
    usage: import('@openg7/funding-core').SponsorMediaUsageRights,
    termsAcceptance: import('@openg7/funding-core').SponsorMediaTermsAcceptance,
    requestId: string
  ): Promise<SponsorMediaUploadResult> {
    const body = new FormData();
    body.set('token', token);
    body.set('kind', kind);
    body.set('media', file);
    body.set('requestId', requestId);
    body.set('termsAcceptance', JSON.stringify(termsAcceptance));
    if (usage) {
      body.set('usage', JSON.stringify(usage));
      body.set('usageConfirmed', 'true');
    }
    if (altText?.trim()) {
      body.set('altText', altText.trim());
    }
    const response = await fetch(
      `${this.apiBaseUrl}/sponsorship-followup/media`,
      { method: 'POST', body }
    );
    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as {
        readonly error?: string;
        readonly code?: string;
      } | null;
      throw new SponsorMediaUploadError(
        response.status,
        payload?.error ?? 'Sponsor media could not be uploaded.',
        payload?.code ?? ''
      );
    }
    return (await response.json()) as SponsorMediaUploadResult;
  }

  async getSponsorshipMediaUploadReceipt(
    token: string,
    requestId: string
  ): Promise<{ found: boolean; result?: SponsorMediaUploadResult }> {
    const response = await fetch(
      `${this.apiBaseUrl}/sponsorship-followup/media/upload-receipt?${new URLSearchParams({ requestId })}`,
      { cache: 'no-store', headers: { 'X-Sponsorship-Followup-Token': token } }
    );
    if (!response.ok) throw new SponsorshipFollowupError(response.status);
    return response.json();
  }

  async deleteSponsorshipMedia(
    payload: SponsorMediaDeleteRequest
  ): Promise<SponsorMediaDeleteResult> {
    const response = await fetch(
      `${this.apiBaseUrl}/sponsorship-followup/media/delete`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }
    );
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        readonly error?: string;
      } | null;
      throw new Error(body?.error ?? 'Sponsor media could not be deleted.');
    }
    return (await response.json()) as SponsorMediaDeleteResult;
  }
  organizeSponsorshipMedia(
    payload: import('@openg7/funding-core').SponsorMediaOrganizationRequest
  ): Promise<{ updated: true; assetId: string }> {
    return this.moderationMutation(
      '/sponsorship-followup/media/organize',
      payload
    );
  }
  updateSponsorshipMediaUsage(
    payload: import('@openg7/funding-core').SponsorMediaUsageRequest
  ): Promise<{
    updated: true;
    asset: import('@openg7/funding-core').SponsorMediaAsset;
  }> {
    return this.moderationMutation(
      '/sponsorship-followup/media/usage',
      payload
    );
  }
  requestSponsorshipMediaPreference(
    payload: import('@openg7/funding-core').SponsorMediaPreferenceRequest
  ): Promise<{
    updated: true;
    preference: import('@openg7/funding-core').SponsorMediaPreference;
  }> {
    return this.moderationMutation(
      '/sponsorship-followup/media/preference',
      payload
    );
  }
}
