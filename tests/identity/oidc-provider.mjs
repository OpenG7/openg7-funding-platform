// Interactive, loopback-only identity provider. Signing keys exist only in memory.
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import {
  createHash,
  generateKeyPairSync,
  randomBytes,
  sign
} from 'node:crypto';

import { renderIdentityPage } from './identity-page.mjs';

const identityAssets = new Map([
  [
    'identity.css',
    { contentType: 'text/css; charset=utf-8', path: './assets/identity.css' }
  ],
  [
    'generic.svg',
    { contentType: 'image/svg+xml', path: './assets/generic.svg' }
  ],
  ...['owner', 'admin', 'operator', 'viewer'].map((name) => [
    `${name}.webp`,
    { contentType: 'image/webp', path: `./assets/${name}.webp` }
  ]),
  ...[960, 1920].map((width) => [
    `admin-login-nordic-${width}.webp`,
    {
      contentType: 'image/webp',
      path: `../../apps/funding-web/src/assets/admin-login-nordic-${width}.webp`
    }
  ]),
  ...['inter', 'sora'].map((font) => [
    `${font}-latin-variable.woff2`,
    {
      contentType: 'font/woff2',
      path: `../../apps/funding-web/src/styles/fonts/${font}-latin-variable.woff2`
    }
  ])
]);

export async function startIdentityProvider(origin, options = {}) {
  const host = options.host ?? '127.0.0.1';
  const port = options.port ?? 0;
  const clientSecret = options.clientSecret ?? randomBytes(24).toString('hex');
  let publicIssuer;
  if (options.publicIssuer !== undefined) {
    try {
      if (typeof options.publicIssuer !== 'string') throw new Error();
      const configured = new URL(options.publicIssuer);
      if (
        configured.protocol !== 'http:' ||
        !['localhost', '127.0.0.1', '[::1]'].includes(configured.hostname) ||
        configured.username ||
        configured.password ||
        configured.pathname !== '/' ||
        configured.search ||
        configured.hash
      )
        throw new Error();
      publicIssuer = configured.origin;
    } catch {
      throw new Error('Identity fixture requires a loopback public issuer.');
    }
  }
  if (
    !['127.0.0.1', 'localhost', '::1', '0.0.0.0'].includes(host) ||
    !Number.isInteger(port) ||
    port < 0 ||
    port > 65535 ||
    typeof clientSecret !== 'string' ||
    clientSecret.length < 16 ||
    (host === '0.0.0.0' && !publicIssuer)
  )
    throw new Error('Invalid identity fixture listener configuration.');
  const { publicKey, privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048
  });
  const jwk = {
    ...publicKey.export({ format: 'jwk' }),
    kid: 'identity-acceptance',
    alg: 'RS256',
    use: 'sig'
  };
  const pending = new Map(),
    grants = new Map();
  let issuer,
    tokenAvailable = true;
  const clientId = 'identity-acceptance';
  const subjects = [
    'owner',
    'operator',
    'reader',
    'unknown',
    'no-mfa',
    'bad-signature'
  ];
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, issuer);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (url.pathname.startsWith('/assets/identity/')) {
        const name = url.pathname.slice('/assets/identity/'.length);
        if (req.method !== 'GET' || !identityAssets.has(name))
          return res.writeHead(404).end('{}');
        const { contentType, path } = identityAssets.get(name);
        const asset = await readFile(new URL(path, import.meta.url));
        res.setHeader('Content-Type', contentType);
        return res.end(asset);
      }
      if (url.pathname === '/token' && !tokenAvailable)
        return res.writeHead(503).end('{}');
      if (url.pathname === '/.well-known/openid-configuration')
        return res.end(
          JSON.stringify({
            issuer,
            authorization_endpoint: `${issuer}/authorize`,
            token_endpoint: `${issuer}/token`,
            jwks_uri: `${issuer}/jwks`,
            response_types_supported: ['code'],
            subject_types_supported: ['public'],
            id_token_signing_alg_values_supported: ['RS256'],
            code_challenge_methods_supported: ['S256']
          })
        );
      if (url.pathname === '/jwks')
        return res.end(JSON.stringify({ keys: [jwk] }));
      if (url.pathname === '/authorize') {
        if (
          url.searchParams.get('client_id') !== clientId ||
          url.searchParams.get('redirect_uri') !==
            `${origin}/api/admin/auth/callback` ||
          url.searchParams.get('code_challenge_method') !== 'S256'
        )
          return res.writeHead(400).end('{}');
        const ticket = randomBytes(16).toString('hex');
        pending.set(ticket, Object.fromEntries(url.searchParams));
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader(
          'Content-Security-Policy',
          `default-src 'none'; img-src 'self'; style-src 'self'; font-src 'self'; form-action 'self' ${new URL(origin).origin}; base-uri 'none'; frame-ancestors 'none'`
        );
        return res.end(renderIdentityPage(ticket, subjects));
      }
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 8192) return res.writeHead(413).end('{}');
      }
      const params = new URLSearchParams(body);
      if (url.pathname === '/approve' && req.method === 'POST') {
        const grant = pending.get(params.get('ticket'));
        pending.delete(params.get('ticket'));
        const subject = params.get('subject');
        if (!grant || !subjects.includes(subject))
          return res.writeHead(400).end('{}');
        const code = randomBytes(16).toString('hex');
        grants.set(code, { ...grant, subject });
        const callback = new URL(grant.redirect_uri);
        callback.searchParams.set('code', code);
        callback.searchParams.set('state', grant.state);
        return res.writeHead(303, { Location: callback.href }).end();
      }
      if (url.pathname === '/token' && req.method === 'POST') {
        const grant = grants.get(params.get('code'));
        grants.delete(params.get('code'));
        const basic =
          'Basic ' +
          Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
        const clientValid =
          req.headers.authorization === basic ||
          (params.get('client_id') === clientId &&
            params.get('client_secret') === clientSecret);
        if (
          !clientValid ||
          !grant ||
          params.get('grant_type') !== 'authorization_code' ||
          params.get('redirect_uri') !== grant.redirect_uri ||
          createHash('sha256')
            .update(params.get('code_verifier') ?? '')
            .digest('base64url') !== grant.code_challenge
        )
          return res.writeHead(400).end('{}');
        const now = Math.floor(Date.now() / 1000);
        const header = Buffer.from(
          JSON.stringify({ alg: 'RS256', kid: jwk.kid })
        ).toString('base64url');
        const payload = Buffer.from(
          JSON.stringify({
            iss: issuer,
            sub: `fixture-${grant.subject}`,
            aud: clientId,
            iat: now,
            exp: now + 120,
            nonce: grant.nonce,
            amr: grant.subject === 'no-mfa' ? ['pwd'] : ['pwd', 'mfa'],
            name: `Fixture ${grant.subject}`
          })
        ).toString('base64url');
        const data = `${header}.${payload}`;
        const signature =
          grant.subject === 'bad-signature'
            ? randomBytes(256)
            : sign('RSA-SHA256', Buffer.from(data), privateKey);
        return res.end(
          JSON.stringify({
            token_type: 'Bearer',
            access_token: 'synthetic-unused',
            expires_in: 120,
            id_token: `${data}.${signature.toString('base64url')}`
          })
        );
      }
      res.writeHead(404).end('{}');
    } catch {
      res.writeHead(500).end('{}');
    }
  });
  server.listen(port, host);
  await once(server, 'listening');
  issuer =
    publicIssuer ??
    `http://${host === '::1' ? '[::1]' : host}:${server.address().port}`;
  return {
    issuer,
    clientId,
    clientSecret,
    setTokenAvailable(value) {
      tokenAvailable = value;
    },
    stop: () =>
      new Promise((resolve, reject) => {
        server.close((e) => (e ? reject(e) : resolve()));
        server.closeAllConnections();
      })
  };
}
