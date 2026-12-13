/**
 * The target's runtime configuration, read from ParaBank's admin page.
 *
 * ParaBank is configurable at runtime (admin.htm, or the unauthenticated
 * REST /setParameter endpoint), and on the shared public demo anyone can
 * change it. During this suite's first runs someone switched the data
 * access mode from JDBC to SOAP and the opening deposit from 100 to 90, and
 * the web app's behaviour changed with it. So global setup records the
 * configuration at the start of every run (logged, and saved for tests
 * that need to know it), and tests never hardcode configurable amounts.
 */

import fs from 'fs';
import path from 'path';
import { type APIRequestContext } from '@playwright/test';
import { getEnvironment } from '../../shared/environments';
import { sendWithRetry } from './http';

export interface AppConfig {
  /** jdbc | soap | restxml | restjson: how the web app reaches its data */
  accessMode: string;
  initialBalance: number;
  /** Opening deposit moved into every new account */
  minimumBalance: number;
  loanProvider: string;
  loanProcessor: string;
  loanProcessorThreshold: number;
}

/** ParaBank's out-of-the-box configuration */
export const DEFAULT_CONFIG: AppConfig = {
  accessMode: 'jdbc',
  initialBalance: 515.5,
  minimumBalance: 100,
  loanProvider: 'ws',
  loanProcessor: 'funds',
  loanProcessorThreshold: 20,
};

const CONFIG_FILE = path.join('reports', '.parabank-config.json');

export function parseAdminPage(html: string): AppConfig {
  const flat = html.replace(/\s+/g, ' ');
  const input = (name: string) =>
    new RegExp(`<input[^>]*name="${name}"[^>]*value="([^"]*)"`).exec(flat)?.[1] ??
    new RegExp(`<input[^>]*value="([^"]*)"[^>]*name="${name}"`).exec(flat)?.[1];
  const checkedRadio = (name: string) =>
    /value="([^"]*)"/.exec(
      [...flat.matchAll(/<input[^>]*>/g)]
        .map((m) => m[0])
        .find((tag) => tag.includes(`name="${name}"`) && tag.includes('checked')) ?? '',
    )?.[1];
  const selected = (name: string) =>
    new RegExp(`<select[^>]*name="${name}"[^>]*>.*?<option value="([^"]*)" selected`).exec(
      flat,
    )?.[1];

  const config = {
    accessMode: checkedRadio('accessMode'),
    initialBalance: Number(input('initialBalance')),
    minimumBalance: Number(input('minimumBalance')),
    loanProvider: selected('loanProvider'),
    loanProcessor: selected('loanProcessor'),
    loanProcessorThreshold: Number(input('loanProcessorThreshold')),
  };
  if (!config.accessMode || Number.isNaN(config.minimumBalance)) {
    throw new Error('Could not read the configuration from admin.htm');
  }
  return config as AppConfig;
}

export async function fetchAppConfig(request: APIRequestContext): Promise<AppConfig> {
  const url = `${getEnvironment().baseUrl}/admin.htm`;
  const response = await sendWithRetry('GET admin.htm', () =>
    request.get(url, { failOnStatusCode: false }),
  );
  return parseAdminPage(await response.text());
}

/** Settings that differ from ParaBank's defaults, as readable strings */
export function configDrift(config: AppConfig): string[] {
  return (Object.keys(DEFAULT_CONFIG) as (keyof AppConfig)[])
    .filter((key) => config[key] !== DEFAULT_CONFIG[key])
    .map((key) => `${key}=${config[key]} (default ${DEFAULT_CONFIG[key]})`);
}

export function saveAppConfig(config: AppConfig): void {
  fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}

/** The configuration global setup recorded for this run (defaults if none) */
export function getAppConfig(): AppConfig {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8')) as AppConfig;
  } catch {
    return DEFAULT_CONFIG;
  }
}
