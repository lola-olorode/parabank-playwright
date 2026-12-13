/**
 * Opens the most recent HTML report. Reports live under
 * reports/<env>/<month>/<date>/<time>/report, so this finds the newest one (optionally
 * for one environment: `pnpm report staging`) and hands it to Playwright.
 */

import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const envFilter = process.argv[2];
const root = envFilter ? path.join('reports', envFilter) : 'reports';

function findReports(dir) {
  if (!fs.existsSync(dir)) return [];
  if (fs.existsSync(path.join(dir, 'report', 'index.html'))) return [path.join(dir, 'report')];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => findReports(path.join(dir, entry.name)));
}

const latest = findReports(root)
  .map((dir) => ({ dir, mtime: fs.statSync(path.join(dir, 'index.html')).mtimeMs }))
  .sort((a, b) => b.mtime - a.mtime)[0];

if (!latest) {
  console.error(`No HTML report found under ${root}. Run the tests first.`);
  process.exit(1);
}

console.log(`Opening ${latest.dir}`);
spawn('playwright', ['show-report', latest.dir], { stdio: 'inherit', shell: true });
