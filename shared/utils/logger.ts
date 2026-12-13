/**
 * Custom logging wrapper.
 *
 * Every test run logs to reports/run.log, which holds the latest run only —
 * playwright.config.ts starts it fresh at the beginning of each run. The
 * reports themselves are kept per run (reports/<env>/<date>/<time>/report/).
 * All workers in one run append to the same file.
 */

import fs from 'fs';
import path from 'path';

export interface Logger {
  info(message: string): void;
  error(message: string): void;
}

const LOG_FILE = path.join('reports', 'run.log');

function write(level: string, name: string, message: string): void {
  const time = new Date().toTimeString().slice(0, 8);
  const line = `${time} | ${level.padEnd(8)} | ${name} | ${message}`;
  fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
  fs.appendFileSync(LOG_FILE, line + '\n');
  if (level === 'ERROR') console.error(line);
  else if (process.env.LOG_TO_CONSOLE === '1') console.log(line);
}

export function getLogger(name: string): Logger {
  return {
    info: (message) => write('INFO', name, message),
    error: (message) => write('ERROR', name, message),
  };
}
