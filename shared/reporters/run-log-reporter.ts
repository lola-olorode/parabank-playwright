/**
 * Run-log reporter.
 *
 * Writes a result line to reports/run.log for every test in the run —
 * UI, API and unit alike — and a summary when the run ends, so run.log
 * covers the whole run rather than only the tests that use the logging
 * fixture. Runs in the main process, so lines arrive in finishing order.
 */

import type { FullResult, Reporter, Suite, TestCase, TestResult } from '@playwright/test/reporter';
import { getLogger } from '../utils/logger';

const log = getLogger('run');
const ANSI = new RegExp(String.fromCharCode(27) + '\\[[0-9;]*m', 'g');

export default class RunLogReporter implements Reporter {
  private root?: Suite;

  onBegin(_config: unknown, suite: Suite): void {
    this.root = suite;
    log.info(`${suite.allTests().length} tests to run`);
  }

  printsToStdio(): boolean {
    return false;
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    // titlePath: ['', project, file, ...describe, title]
    const name = test.titlePath().slice(1).filter(Boolean).join(' > ');
    const retry = result.retry ? ` (retry ${result.retry})` : '';
    const line = `${result.status.toUpperCase()} ${name}${retry} | ${(result.duration / 1000).toFixed(1)}s`;
    if (result.status === test.expectedStatus) {
      log.info(line);
    } else {
      const reason = (result.error?.message ?? '').replace(ANSI, '').split('\n')[0];
      log.error(`${line} | ${reason}`);
    }
  }

  onEnd(result: FullResult): void {
    if (!this.root) return;
    const counts = { expected: 0, unexpected: 0, flaky: 0, skipped: 0 };
    for (const test of this.root.allTests()) counts[test.outcome()]++;
    log.info(
      `Run ${result.status.toUpperCase()} in ${(result.duration / 1000).toFixed(1)}s | ` +
        `${this.root.allTests().length} total | ${counts.expected} passed | ` +
        `${counts.unexpected} failed | ${counts.flaky} flaky | ${counts.skipped} skipped`,
    );
  }
}
