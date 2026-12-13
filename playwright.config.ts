import fs from 'fs';
import path from 'path';
import { defineConfig, devices } from '@playwright/test';
import { getEnvironment } from './shared/environments';

const env = getEnvironment();

/**
 * Every run gets its own folder, organized by environment, then month, then
 * date, then time, so reports never overwrite each other. The HTML and text versions of
 * a run's report sit together in its report/ folder:
 *
 *   reports/
 *     ├── run.log                 log of the LATEST run only (overwritten each run)
 *     └── <env>/<month>/<YYYY-MM-DD>/<HH-mm-ss>_<run-name>/   e.g. prod/december/2026-12-08/21-41-27_api/
 *           ├── report/
 *           │     ├── index.html  Playwright HTML report
 *           │     └── report.txt  plain-text results (shared/reporters/text-reporter.ts)
 *           └── test-results/     screenshots, videos and traces for failures
 *
 * Stored in RUN_DIR so worker processes (which re-read this config) all
 * write into the same folder.
 */
function runFolder(runName: string): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const month = now.toLocaleString('en-US', { month: 'long' }).toLowerCase();
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
  return path.join('reports', env.name, month, date, `${time}_${runName}`);
}

/**
 * Names the run after what was asked for on the command line, so a folder
 * says what it holds: `playwright test auth` → "auth", `--grep @smoke` →
 * "smoke", `--project=api` → "api", nothing → "all-tests". RUN_NAME
 * overrides it.
 */
function runName(): string {
  const slug = (text: string) =>
    text
      .toLowerCase()
      .replace(/\.(journey\.)?spec\.ts$/, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  if (process.env.RUN_NAME) return slug(process.env.RUN_NAME) || 'run';

  // Flags whose value is the next argument but doesn't describe what ran
  const otherValueFlags = [
    '-c',
    '--config',
    '-j',
    '--workers',
    '--retries',
    '--timeout',
    '--reporter',
    '--repeat-each',
    '-x',
    '--max-failures',
    '--output',
    '--shard',
    '--grep-invert',
  ];
  const args = process.argv.slice(process.argv.indexOf('test') + 1);
  const parts: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const [flag, inline] = arg.split(/=(.*)/s);
    if (flag === '--grep' || flag === '-g' || flag === '--project') {
      parts.push(inline ?? args[++i] ?? '');
    } else if (otherValueFlags.includes(flag)) {
      if (inline === undefined) i++;
    } else if (!arg.startsWith('-')) {
      parts.push(path.basename(arg)); // a file or folder filter
    }
  }
  const name = parts
    .map(slug)
    .filter(Boolean)
    .join('_')
    .slice(0, 60)
    .replace(/[-_]+$/, '');
  return name || 'all-tests';
}

if (!process.env.RUN_DIR) {
  // First load (the main process): start a new run folder and a fresh run.log
  process.env.RUN_NAME = runName();
  process.env.RUN_DIR = runFolder(process.env.RUN_NAME);
  fs.mkdirSync('reports', { recursive: true });
  fs.writeFileSync(
    path.join('reports', 'run.log'),
    `Run "${process.env.RUN_NAME}" started ${new Date().toLocaleString()} | ` +
      `environment=${env.name} | report=${process.env.RUN_DIR}\n`,
  );
}
const runDir = process.env.RUN_DIR;
const reportDir = path.join(runDir, 'report');

export default defineConfig({
  globalSetup: './shared/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // The public demo is shared by everyone and occasionally slow or reset
  retries: process.env.CI ? 2 : 1,
  // Cloudflare in front of the public demo rate-limits request bursts
  // (error 1015 / HTTP 429), so keep concurrency low there. WORKERS overrides.
  workers: process.env.WORKERS ? Number(process.env.WORKERS) : env.name.startsWith('prod') ? 1 : 4,
  timeout: 90_000,
  expect: { timeout: env.defaultTimeout * 1000 },
  outputDir: path.join(runDir, 'test-results'),
  reporter: [
    ['list'],
    ['html', { outputFolder: reportDir, open: 'never' }],
    // Listed after html so it writes into the folder the HTML report just created
    ['./shared/reporters/text-reporter.ts', { outputFile: path.join(reportDir, 'report.txt') }],
    ['./shared/reporters/run-log-reporter.ts'],
  ],

  use: {
    actionTimeout: env.defaultTimeout * 1000,
    navigationTimeout: env.defaultTimeout * 2000,
    // Failure evidence is attached to the HTML report automatically
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
    video: 'retain-on-failure',
    headless: process.env.HEADED !== '1',
  },

  projects: [
    {
      // Browser journeys, plus hybrid tests that mix API setup with UI checks
      name: 'chromium',
      testDir: './tests',
      testIgnore: ['unit/**', 'api/**'],
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1400, height: 1000 },
        channel: process.env.BROWSER_CHANNEL || undefined,
      },
    },
    {
      name: 'firefox',
      testDir: './tests',
      testIgnore: ['unit/**', 'api/**'],
      use: { ...devices['Desktop Firefox'], viewport: { width: 1400, height: 1000 } },
    },
    // REST + SOAP web-service tests, no browser
    { name: 'api', testDir: './tests/api' },
    // The framework's own helpers, no network
    { name: 'unit', testDir: './tests/unit' },
  ],
});
