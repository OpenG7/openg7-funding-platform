/** Private launch flag. Refuse an accidental enablement outside the owned disposable stack. */
export function sandboxFlowEnabled(env: NodeJS.ProcessEnv): boolean {
  const flag = env.FUNDING_SANDBOX_FLOW_ENABLED;
  if (flag === undefined || flag === '' || flag === 'false') return false;
  let privateDatabase = false;
  try {
    const database = new URL(env.DATABASE_URL ?? '');
    privateDatabase =
      ['postgres:', 'postgresql:'].includes(database.protocol) &&
      database.hostname === 'postgres' &&
      ['', '5432'].includes(database.port) &&
      database.pathname === '/acceptance' &&
      database.username === 'acceptance' &&
      !database.search &&
      !database.hash;
  } catch {
    /* Invalid or absent DB settings cannot attest sandbox isolation. */
  }
  if (
    flag !== 'true' ||
    env.NODE_ENV !== 'test' ||
    env.FUNDING_PLATFORM_ENV === 'production' ||
    !privateDatabase ||
    env.OPENG7_E2E_ISOLATED !== '1' ||
    !/^og7-acceptance-[a-f0-9-]+$/.test(env.COMPOSE_PROJECT_NAME ?? '') ||
    env.STRIPE_API_HOST !== 'stripe-stub' ||
    env.STRIPE_API_PORT !== '4242' ||
    env.STRIPE_API_PROTOCOL !== 'http' ||
    env.STRIPE_SIMULATED_CHECKOUT_ENABLED !== 'true' ||
    !env.STRIPE_SECRET_KEY?.startsWith('sk_test_') ||
    env.SOCIAL_PUBLICATION_MODE !== 'mock' ||
    env.SOCIAL_PUBLICATION_MOCK_URL !==
      'http://stripe-stub:4242/__test__/social' ||
    env.SMTP_HOST !== 'stripe-stub' ||
    env.SMTP_PORT !== '1025' ||
    env.FUNDING_CONTRIBUTION_SMS_MODE !== 'mock' ||
    env.FUNDING_CONTRIBUTION_SMS_MOCK_URL !==
      'http://stripe-stub:4242/__test__/sms' ||
    env.PREFLIGHT_URL !== 'http://127.0.0.1:3400' ||
    env.PREFLIGHT_TOKEN_URL !== 'http://127.0.0.1:3401/token' ||
    env.PREFLIGHT_WORKSHOP_ENABLED !== 'true'
  )
    throw new Error('SANDBOX_FLOW_ISOLATION_REQUIRED');
  return true;
}
