import { signal } from '@angular/core';
import type { AdminSessionResponse } from '@openg7/funding-core';

import { fundingAdminIdentityKey } from './funding-admin-identity-key.js';
import { resolveFundingApiBaseUrl } from './funding-api-base-url.js';

const sessionTokenStorageKey = 'openg7-admin-session-token';
const sessionExpiresAtStorageKey = 'openg7-admin-session-expires-at';
const legacyTokenStorageKey = 'openg7-admin-token';
const adminSessionTokenPrefix = 'openg7-admin-session.';
const selectedSponsorshipStorageKey = 'openg7-admin-selected-sponsorship';
const selectionActorKey = selectedSponsorshipStorageKey + '-actor';
const cookieSessionMarker = 'openg7-admin-session.cookie';
export interface AdminIdentityProfile {
  id: string;
  sessionId: string;
  displayName: string;
  role: 'reader' | 'operator' | 'owner';
  expiresAt: string;
}
export interface AdminAccessAccount {
  id: string;
  subject: string;
  displayName: string;
  role: 'reader' | 'operator' | 'owner';
  disabled: boolean;
}
export interface AdminAccessResponse {
  accounts: AdminAccessAccount[];
  sessions: {
    id: string;
    accountId: string;
    createdAt: string;
    expiresAt: string;
  }[];
}

export class AdminDashboardRequestError extends Error {
  constructor(
    readonly status: number,
    message = 'Admin dashboard could not be loaded.',
    readonly code?: string
  ) {
    super(message);
    this.name = 'AdminDashboardRequestError';
  }
}

interface AdminRequestOptions {
  readonly auth: 'saved' | { readonly token: string };
  /** Some POSTs only read data or update presentation markers. */
  readonly consultation?: boolean;
  readonly method?: 'GET' | 'POST';
  readonly cache?: RequestCache;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
  /** Some endpoints reject cancellation after resolving authentication. */
  readonly abortBeforeFetch?: boolean;
}

interface AdminJsonRequestOptions extends AdminRequestOptions {
  readonly body?: object;
}

interface AdminRawRequestOptions extends AdminRequestOptions {
  readonly body?: BodyInit;
}

/** Browser admin session and authenticated transport for the Funding feature. */
export class FundingAdminSession {
  readonly sessionGeneration = signal(0);
  readonly dataRevision = signal(0);
  readonly identity = signal<AdminIdentityProfile | null>(null);
  readonly apiBaseUrl = resolveFundingApiBaseUrl();
  private usesCookieSession = false;
  private restoreRequest = 0;

  constructor(
    private readonly onClear: () => void,
    private readonly onSave: () => void
  ) {}

  async authMode(): Promise<'oidc' | 'token'> {
    const response = await fetch(`${this.apiBaseUrl}/admin/auth/config`, {
      cache: 'no-store'
    });
    if (!response.ok)
      throw new Error('Authentication configuration unavailable.');
    return (await response.json()).mode;
  }
  identitySignInUrl(returnUrl: string): string {
    return `${this.apiBaseUrl}/admin/auth/start?returnUrl=${encodeURIComponent(returnUrl)}`;
  }
  async restoreSession(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const saved = this.getSavedAdminToken();
    if (saved && saved !== cookieSessionMarker) return true;
    const request = ++this.restoreRequest;
    try {
      const response = await fetch(`${this.apiBaseUrl}/admin/auth/current`, {
        cache: 'no-store'
      });
      if (!response.ok) throw new Error('Session unavailable.');
      const identity = (await response.json()) as AdminIdentityProfile;
      if (request !== this.restoreRequest) return false;
      const previous = this.identity();
      if (
        previous &&
        (previous.id !== identity.id ||
          previous.sessionId !== identity.sessionId ||
          previous.role !== identity.role)
      ) {
        this.sessionGeneration.update((value) => value + 1);
        this.onClear();
        this.selectSponsorship(null);
      } else if (
        !previous &&
        window.sessionStorage.getItem(selectionActorKey) !== identity.id
      ) {
        this.selectSponsorship(null);
      }
      this.usesCookieSession = true;
      this.identity.set(identity);
      window.sessionStorage.setItem(
        sessionTokenStorageKey,
        cookieSessionMarker
      );
      window.sessionStorage.setItem(
        sessionExpiresAtStorageKey,
        identity.expiresAt
      );
      return true;
    } catch {
      if (request === this.restoreRequest) this.clearAdminSession();
      return false;
    }
  }
  async signOut(): Promise<void> {
    if (
      this.usesCookieSession ||
      (typeof window !== 'undefined' &&
        window.sessionStorage.getItem(sessionTokenStorageKey) ===
          cookieSessionMarker)
    ) {
      const response = await fetch(`${this.apiBaseUrl}/admin/auth/logout`, {
        method: 'POST'
      });
      if (!response.ok) throw new Error('Sign-out unavailable.');
    }
    this.usesCookieSession = false;
    this.clearAdminSession();
  }
  async accessAccounts(): Promise<AdminAccessResponse> {
    const current = this.captureSession();
    const response = await fetch(`${this.apiBaseUrl}/admin/access`, {
      cache: 'no-store'
    });
    if (!response.ok) await this.accessError(response, current);
    return response.json();
  }
  async updateAccess(
    input: (AdminAccessAccount | { sessionId: string }) & {
      confirmation: string;
    }
  ): Promise<void> {
    const current = this.captureSession();
    const response = await fetch(`${this.apiBaseUrl}/admin/access`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input)
    });
    if (!response.ok) await this.accessError(response, current);
  }
  /** A delayed denial belongs to the account, role and credential that issued the request. */
  captureSession(token = this.getSavedAdminToken()): () => boolean {
    const key = fundingAdminIdentityKey(this);
    return () =>
      key === fundingAdminIdentityKey(this) &&
      !!token.trim() &&
      token.trim() === this.getSavedAdminToken();
  }

  async accessError(
    response: Response,
    current: () => boolean
  ): Promise<never> {
    if (response.status === 401 && current()) this.clearAdminSession();
    const body = (await response.json().catch(() => ({}))) as { code?: string };
    throw new AdminDashboardRequestError(
      response.status,
      body.code ?? 'ACCESS_UNAVAILABLE'
    );
  }

  getSelectedSponsorship(): string | undefined {
    if (typeof window === 'undefined' || !this.hasValidAdminSession())
      return undefined;
    const id = window.sessionStorage.getItem(selectedSponsorshipStorageKey);
    return id &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
      ? id
      : undefined;
  }

  selectSponsorship(id: string | null): void {
    if (typeof window === 'undefined') return;
    if (id) window.sessionStorage.setItem(selectedSponsorshipStorageKey, id);
    else window.sessionStorage.removeItem(selectedSponsorshipStorageKey);
    const actor = this.identity()?.id;
    if (id && actor) window.sessionStorage.setItem(selectionActorKey, actor);
    else window.sessionStorage.removeItem(selectionActorKey);
  }

  getSavedAdminToken(): string {
    if (typeof window === 'undefined') {
      return '';
    }

    window.sessionStorage.removeItem(legacyTokenStorageKey);
    this.clearLegacyPersistentToken();

    const sessionToken =
      window.sessionStorage.getItem(sessionTokenStorageKey) ?? '';
    const expiresAt =
      window.sessionStorage.getItem(sessionExpiresAtStorageKey) ?? '';

    if (
      !sessionToken &&
      !expiresAt &&
      this.identity() === null &&
      window.sessionStorage.getItem(selectedSponsorshipStorageKey) === null
    )
      return ''; // An already empty session must not invalidate reactive consumers again.

    if (!sessionToken || !this.isAdminSessionToken(sessionToken)) {
      this.clearAdminSession();
      return '';
    }

    const expiry = Date.parse(expiresAt);
    if (!Number.isFinite(expiry) || expiry <= Date.now()) {
      this.clearAdminSession();
      return '';
    }

    return sessionToken;
  }

  saveAdminToken(token: string): void {
    if (typeof window === 'undefined') {
      return;
    }

    const trimmed = token.trim();
    if (!trimmed) {
      this.clearAdminSession();
      return;
    }

    if (this.isAdminSessionToken(trimmed)) {
      window.sessionStorage.setItem(sessionTokenStorageKey, trimmed);
    }
  }

  clearAdminSession(): void {
    ++this.restoreRequest;
    this.sessionGeneration.update((value) => value + 1);
    this.identity.set(null);
    this.onClear();
    if (typeof window === 'undefined') {
      return;
    }

    window.sessionStorage.removeItem(sessionTokenStorageKey);
    this.selectSponsorship(null);
    window.sessionStorage.removeItem(sessionExpiresAtStorageKey);
    window.sessionStorage.removeItem(legacyTokenStorageKey);
    this.clearLegacyPersistentToken();
  }

  private clearLegacyPersistentToken(): void {
    try {
      window.localStorage.removeItem(legacyTokenStorageKey);
    } catch {
      // An unavailable legacy store must not block the current session.
    }
  }

  hasValidAdminSession(): boolean {
    return Boolean(this.getSavedAdminToken());
  }

  hasTokenSession(): boolean {
    const saved = this.getSavedAdminToken();
    return !!saved && saved !== cookieSessionMarker;
  }

  async signIn(token: string): Promise<AdminSessionResponse> {
    ++this.restoreRequest;
    this.usesCookieSession = false;
    this.identity.set(null);
    const session = await this.createAdminSession(token);
    this.saveAdminSession(session);
    return session;
  }

  async createHeaders(token: string): Promise<Record<string, string>> {
    const sessionToken = await this.resolveAdminSessionToken(token);

    return {
      Accept: 'application/json',
      ...(sessionToken && sessionToken !== cookieSessionMarker
        ? {
            Authorization: `Bearer ${sessionToken}`
          }
        : {})
    };
  }

  async requestAdminJson(
    path: string,
    options: AdminJsonRequestOptions
  ): Promise<Response> {
    const { body, ...request } = options;
    return this.requestAuthenticated(
      path,
      request,
      body === undefined ? undefined : () => JSON.stringify(body)
    );
  }

  /** Preserve multipart and binary request bodies without JSON encoding. */
  async requestAdmin(
    path: string,
    options: AdminRawRequestOptions
  ): Promise<Response> {
    const { body, ...request } = options;
    return this.requestAuthenticated(
      path,
      request,
      body === undefined ? undefined : () => body
    );
  }

  /** Resolve authentication before encoding the body; never retry the request. */
  private async requestAuthenticated(
    path: string,
    options: AdminRequestOptions,
    body?: () => BodyInit
  ): Promise<Response> {
    const { auth, headers, abortBeforeFetch, consultation, ...request } =
      options;
    const authenticationHeaders = await this.createHeaders(
      auth === 'saved' ? this.getSavedAdminToken() : auth.token
    );
    const generation = this.sessionGeneration();
    if (abortBeforeFetch) request.signal?.throwIfAborted();
    const response = await fetch(`${this.apiBaseUrl}${path}`, {
      ...request,
      headers: {
        ...authenticationHeaders,
        ...headers
      },
      ...(body === undefined ? {} : { body: body() })
    });
    if (
      response.ok &&
      !consultation &&
      generation === this.sessionGeneration() &&
      !['GET', 'HEAD', 'OPTIONS'].includes(request.method ?? 'GET')
    ) {
      this.dataRevision.update((value) => value + 1);
    }
    return response;
  }

  /** Decode JSON endpoints that use the standard status error without invalidation. */
  async requestAdminData<T>(
    path: string,
    options: AdminJsonRequestOptions
  ): Promise<T> {
    const response = await this.requestAdminJson(path, options);
    if (!response.ok) throw new AdminDashboardRequestError(response.status);
    return response.json() as Promise<T>;
  }

  private async resolveAdminSessionToken(token: string): Promise<string> {
    const trimmed = token.trim();
    if (!trimmed) {
      return '';
    }

    if (this.isAdminSessionToken(trimmed)) {
      if (
        typeof window !== 'undefined' &&
        window.sessionStorage.getItem(sessionTokenStorageKey) !== trimmed
      )
        this.saveAdminToken(trimmed);
      return trimmed;
    }

    const savedSessionToken = this.getSavedAdminToken();
    if (savedSessionToken) {
      return savedSessionToken;
    }

    const session = await this.createAdminSession(trimmed);
    this.saveAdminSession(session);
    return session.sessionToken;
  }

  private async createAdminSession(
    token: string
  ): Promise<AdminSessionResponse> {
    const response = await fetch(`${this.apiBaseUrl}/admin/session`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ token })
    });

    if (!response.ok) {
      throw new Error('Admin session could not be created.');
    }

    return (await response.json()) as AdminSessionResponse;
  }

  private saveAdminSession(session: AdminSessionResponse): void {
    if (typeof window === 'undefined') {
      return;
    }

    ++this.restoreRequest;
    this.usesCookieSession = false;
    this.identity.set(null);
    const changed =
      window.sessionStorage.getItem(sessionTokenStorageKey) !==
        session.sessionToken ||
      window.sessionStorage.getItem(sessionExpiresAtStorageKey) !==
        session.expiresAt;
    window.sessionStorage.setItem(sessionTokenStorageKey, session.sessionToken);
    window.sessionStorage.setItem(
      sessionExpiresAtStorageKey,
      session.expiresAt
    );
    this.selectSponsorship(null);
    this.onSave();
    // Token sessions have no identity object: invalidate reads from the replaced session.
    if (changed) this.sessionGeneration.update((value) => value + 1);
  }

  private isAdminSessionToken(token: string): boolean {
    return token.startsWith(adminSessionTokenPrefix);
  }
}
