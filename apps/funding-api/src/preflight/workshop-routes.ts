import type { IncomingMessage, ServerResponse } from 'node:http';

import type {
  CalendarAiConfirmRequest,
  CalendarAiReplanRequest,
  PublicationWorkshopState
} from '@openg7/funding-core';

import { isValidUuid } from '../business-helpers/request-validation.js';
import { isJsonContentType } from '../http-routing.js';
import type { createHttpTransport } from '../http-transport.js';

import {
  PublicationWorkshopError,
  type PublicationWorkshopService
} from './workshop.js';

interface Dependencies {
  readonly publicBaseOrigin: string;
  readonly ensureAdminAuthorization: (
    request: IncomingMessage,
    response: ServerResponse
  ) => boolean;
  readonly canManage: (request: IncomingMessage) => boolean;
  readonly canUseSandbox?: (request: IncomingMessage) => boolean;
  readonly getAdminAuditActor: (request: IncomingMessage) => string;
  readonly readBody: (
    request: IncomingMessage,
    maxBytes: number
  ) => Promise<string>;
  readonly writeJson: ReturnType<typeof createHttpTransport>['writeJson'];
  readonly service: Pick<
    PublicationWorkshopService,
    'read' | 'prepare' | 'adopt'
  > | null;
  readonly confirmCalendar?: (
    input: CalendarAiConfirmRequest,
    actor: string
  ) => Promise<void>;
  readonly replanCalendar?: (
    input: CalendarAiReplanRequest,
    actor: string
  ) => Promise<void>;
}

const scopeHeader =
  /^(?:x-)?(?:(?:preflight|funding|source)-)?(?:tenant(?:[-_]id)?|applications?|allowed[-_]applications|roles?|subject)$/i;
const invalid = () =>
  new PublicationWorkshopError('PUBLICATION_WORKSHOP_INVALID_REQUEST', 400);

function parseCommand(
  raw: unknown,
  action: 'prepare' | 'adopt' | 'calendar' | 'replan'
): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw invalid();
  const body = raw as Record<string, unknown>;
  const allowed =
    action === 'calendar' || action === 'replan'
      ? [
          'contributionId',
          'jobId',
          'obligationId',
          'optionId',
          'planDigest',
          'requestId',
          'confirmed',
          ...(action === 'calendar' && body.authorizeSandboxDispatch === true
            ? [
                'authorizeSandboxDispatch',
                ...(body.sandboxCollective === 'solo' ||
                body.sandboxCollective === 'solo24h'
                  ? ['sandboxCollective']
                  : [])
              ]
            : [])
        ]
      : [
          'contributionId',
          'requestId',
          'expectedSourceVersion',
          ...(action === 'adopt' ? ['proposalId'] : [])
        ];
  if (
    Object.keys(body).length !== allowed.length ||
    Object.keys(body).some((key) => !allowed.includes(key)) ||
    !isValidUuid(body.contributionId) ||
    !isValidUuid(body.requestId) ||
    (action === 'calendar' || action === 'replan'
      ? !isValidUuid(body.jobId) ||
        !isValidUuid(body.obligationId) ||
        typeof body.optionId !== 'string' ||
        body.optionId.length === 0 ||
        body.optionId.length > 100 ||
        typeof body.planDigest !== 'string' ||
        !/^[a-f0-9]{64}$/.test(body.planDigest) ||
        body.confirmed !== true
      : !(
          (action === 'prepare' && body.expectedSourceVersion === null) ||
          (Number.isSafeInteger(body.expectedSourceVersion) &&
            Number(body.expectedSourceVersion) > 0)
        )) ||
    (action === 'adopt' && !isValidUuid(body.proposalId))
  )
    throw invalid();
  return body;
}

/** Live reservations never carry dispatch authority. */
export function createPublicationWorkshopHttpHandler(deps: Dependencies) {
  return async (
    request: IncomingMessage,
    response: ServerResponse
  ): Promise<boolean> => {
    let url: URL;
    try {
      url = new URL(request.url ?? '/', deps.publicBaseOrigin);
    } catch {
      return false;
    }
    const path = url.pathname.replace(/^\/api(?=\/)/, '');
    const base = '/admin/sponsorships/publication-workshop';
    const action =
      path === base + '/prepare'
        ? 'prepare'
        : path === base + '/adopt'
          ? 'adopt'
          : path === base + '/calendar/confirm'
            ? 'calendar'
            : path === base + '/calendar/replan'
              ? 'replan'
              : null;
    if (path !== base && !action) return false;
    response.setHeader('Cache-Control', 'private, no-store');
    if (!deps.ensureAdminAuthorization(request, response)) return true;
    const write = (status: number, payload: unknown) =>
      deps.writeJson(request, response, status, payload, {
        'Cache-Control': 'private, no-store'
      });
    try {
      if (request.method !== (action ? 'POST' : 'GET')) {
        response.setHeader('Allow', action ? 'POST' : 'GET');
        throw new PublicationWorkshopError('METHOD_NOT_ALLOWED', 405);
      }
      if (Object.keys(request.headers).some((key) => scopeHeader.test(key)))
        throw invalid();
      let result: PublicationWorkshopState;
      const sandbox =
        (!action || action === 'adopt') &&
        url.searchParams.get('context') === 'sandbox';
      const context =
        sandbox && deps.canUseSandbox?.(request) ? 'sandbox' : undefined;
      if (!action) {
        const ids = url.searchParams.getAll('contributionId');
        if (
          url.searchParams.size !== (sandbox ? 2 : 1) ||
          ids.length !== 1 ||
          !isValidUuid(ids[0])
        )
          throw invalid();
        const contributionId = ids[0]!.toLowerCase();
        result = deps.service
          ? await deps.service.read(contributionId, context)
          : {
              contributionId,
              enabled: false,
              sourceVersion: null,
              sourceSnapshotDigest: null,
              mission: null,
              proposal: null,
              history: [],
              canPrepare: false,
              canAdopt: false
            };
      } else {
        if (
          !deps.canManage(request) ||
          request.headers.origin !== deps.publicBaseOrigin
        )
          throw new PublicationWorkshopError(
            'PUBLICATION_WORKSHOP_FORBIDDEN',
            403
          );
        if (url.search && !(sandbox && url.searchParams.size === 1))
          throw invalid();
        if (!isJsonContentType(request.headers['content-type']))
          throw new PublicationWorkshopError('UNSUPPORTED_MEDIA_TYPE', 415);
        let raw: unknown;
        try {
          raw = JSON.parse(await deps.readBody(request, 4096));
        } catch {
          throw invalid();
        }
        const body = parseCommand(raw, action);
        if (!deps.service)
          throw new PublicationWorkshopError(
            'PUBLICATION_WORKSHOP_DISABLED',
            409
          );
        if (action === 'calendar') {
          if (body.authorizeSandboxDispatch && !deps.canUseSandbox?.(request))
            throw new PublicationWorkshopError(
              'PUBLICATION_WORKSHOP_FORBIDDEN',
              403
            );
          if (!deps.confirmCalendar)
            throw new PublicationWorkshopError('CALENDAR_UNAVAILABLE', 503);
          await deps.confirmCalendar(
            body as unknown as CalendarAiConfirmRequest,
            deps.getAdminAuditActor(request)
          );
          result = await deps.service.read(String(body.contributionId));
        } else if (action === 'replan') {
          if (!deps.replanCalendar)
            throw new PublicationWorkshopError('CALENDAR_UNAVAILABLE', 503);
          await deps.replanCalendar(
            body as unknown as CalendarAiReplanRequest,
            deps.getAdminAuditActor(request)
          );
          result = await deps.service.read(String(body.contributionId));
        } else {
          const actor = deps.getAdminAuditActor(request);
          result =
            action === 'adopt'
              ? await deps.service.adopt(body, actor, context)
              : await deps.service.prepare(body, actor);
        }
      }
      const canManage = deps.canManage(request);
      write(200, {
        ...result,
        canPrepare: result.canPrepare && canManage,
        canAdopt: result.canAdopt && canManage
      });
    } catch (error) {
      const known = error instanceof PublicationWorkshopError;
      write(known ? error.status : 503, {
        code: known ? error.code : 'PUBLICATION_WORKSHOP_UNAVAILABLE',
        error: 'Publication preparation could not be read or updated.'
      });
    }
    return true;
  };
}
