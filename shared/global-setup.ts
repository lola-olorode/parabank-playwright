/**
 * Runs once before the suite: records the target's configuration.
 *
 * Unit-only runs skip it (no network needed). If the admin page can't be
 * read, the run continues with defaults assumed and says so.
 */

import { request } from '@playwright/test';
import { configDrift, fetchAppConfig, saveAppConfig } from '../src/api/app-config';
import { getEnvironment } from './environments';
import { getLogger } from './utils/logger';

const log = getLogger('setup');

/** Project names passed as --project=x or --project x */
function selectedProjects(argv: string[]): string[] {
  return argv.flatMap((arg, i) => {
    if (arg.startsWith('--project=')) return [arg.slice('--project='.length)];
    if (arg === '--project' && argv[i + 1]) return [argv[i + 1]];
    return [];
  });
}

export default async function globalSetup(): Promise<void> {
  const selected = selectedProjects(process.argv);
  if (selected.length > 0 && selected.every((name) => name === 'unit')) return;

  const context = await request.newContext();
  try {
    const appConfig = await fetchAppConfig(context);
    saveAppConfig(appConfig);
    const drift = configDrift(appConfig);
    log.info(`Target ${getEnvironment().baseUrl} configuration: ${JSON.stringify(appConfig)}`);
    if (drift.length) {
      const warning = `WARNING: target is not on ParaBank's default configuration: ${drift.join(', ')}`;
      log.error(warning);
      console.warn(`\n${warning}\nTests that depend on it adapt or are marked; see README.\n`);
    }
  } catch (error) {
    log.error(`Could not read target configuration, assuming defaults: ${String(error)}`);
  } finally {
    await context.dispose();
  }
}
