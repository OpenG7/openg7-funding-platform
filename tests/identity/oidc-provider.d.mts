export function startIdentityProvider(
  origin: string,
  options?: {
    host?: string;
    port?: number;
    publicIssuer?: string;
    clientSecret?: string;
  }
): Promise<{
  issuer: string;
  clientId: string;
  clientSecret: string;
  setTokenAvailable(value: boolean): void;
  stop(): Promise<void>;
}>;
