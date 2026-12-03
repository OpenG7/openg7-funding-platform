-- Existing observations keep an unknown cause; never reconstruct provider errors.
ALTER TABLE publication_feeds
  ADD COLUMN connection_failure_code TEXT
  CONSTRAINT publication_connection_failure_code_safe CHECK (
    connection_failure_code IS NULL OR connection_failure_code IN (
      'DISABLED', 'CONNECTION_REQUIRED', 'TOKEN_EXPIRED',
      'ACCOUNT_MISMATCH', 'ACCOUNT_PERMISSION',
      'PROVIDER_HTTP_401', 'PROVIDER_HTTP_403', 'PROVIDER_HTTP_429',
      'PROVIDER_UNAVAILABLE', 'PROVIDER_UNREACHABLE',
      'PROVIDER_INVALID_RESPONSE',
      'PROVIDER_REJECTED', 'CHECK_FAILED'
    )
  ),
  ADD COLUMN connection_failure_at TIMESTAMPTZ;
