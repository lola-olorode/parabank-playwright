/**
 * Environment configuration layer.
 *
 * The same suite can target different ParaBank deployments without touching
 * test code: set ENV to pick one, or BASE_URL to point at any other host.
 *
 * Every environment is listed here so it's visible what can be targeted, but
 * a run only ever uses ONE of them (prod by default).
 *
 * Usage (PowerShell):
 *   pnpm test                                        # public demo site
 *   $env:ENV="local"; pnpm test                      # docker compose up (see README)
 *   $env:BASE_URL="http://myhost:8080/parabank"; pnpm test
 *
 * All three URLs (web UI, REST, SOAP) hang off the same base, so changing
 * the base moves the whole suite.
 */

export interface EnvironmentConfig {
  readonly name: string;
  /** Root of the web app, no trailing slash, e.g. https://host/parabank */
  readonly baseUrl: string;
  /** Seconds */
  readonly defaultTimeout: number;
  /** REST API root: <base>/services/bank */
  readonly restUrl: string;
  /** SOAP endpoint: <base>/services/ParaBank */
  readonly soapUrl: string;
}

interface EnvironmentDefinition {
  baseUrl: string;
  defaultTimeout: number;
}

export const ENVIRONMENTS: Record<string, EnvironmentDefinition> = {
  // Parasoft's public demo. Shared by everyone and fronted by Cloudflare,
  // which rate-limits bursts, hence the longer timeout.
  prod: { baseUrl: 'https://parabank.parasoft.com/parabank', defaultTimeout: 15 },
  // The parasoft/parabank Docker image (docker-compose.yml in this repo)
  local: { baseUrl: 'http://localhost:8080/parabank', defaultTimeout: 10 },
};

export function buildEnvironment(
  name: string,
  baseUrl: string,
  timeout: number,
): EnvironmentConfig {
  const base = baseUrl.replace(/\/+$/, '');
  return {
    name,
    baseUrl: base,
    defaultTimeout: timeout,
    restUrl: `${base}/services/bank`,
    soapUrl: `${base}/services/ParaBank`,
  };
}

export function getEnvironment(): EnvironmentConfig {
  const envName = (process.env.ENV ?? 'prod').toLowerCase();
  const definition = ENVIRONMENTS[envName];
  if (!definition) {
    throw new Error(
      `Unknown ENV '${envName}'. Valid options: ${Object.keys(ENVIRONMENTS).join(', ')}`,
    );
  }
  const baseUrl = process.env.BASE_URL || definition.baseUrl;
  return buildEnvironment(
    process.env.BASE_URL ? `${envName}-custom` : envName,
    baseUrl,
    definition.defaultTimeout,
  );
}
