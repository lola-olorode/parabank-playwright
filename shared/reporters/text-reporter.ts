/**
 * Plain-text reporter.
 *
 * Writes report.txt inside the run's report/ folder, beside the HTML report's
 * index.html: a readable record of the run
 * that opens in any editor. For every test it lists each journey step (with
 * its test ID) and every assertion made inside it, each marked PASS or
 * FAIL, so it's visible that the checks actually ran — not just that the
 * test didn't crash.
 */

import fs from 'fs';
import path from 'path';
import type {
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestResult,
  TestStep,
} from '@playwright/test/reporter';
import { getEnvironment } from '../environments';

interface Options {
  outputFile: string;
}

const OUTCOME_LABEL: Record<ReturnType<TestCase['outcome']>, string> = {
  expected: 'PASS',
  unexpected: 'FAIL',
  flaky: 'FLAKY',
  skipped: 'SKIP',
};

const ANSI = new RegExp(String.fromCharCode(27) + '\\[[0-9;]*m', 'g');
const RULE = '='.repeat(78);

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

function timestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

function stepStatus(step: TestStep): string {
  return step.error ? 'FAIL' : 'PASS';
}

/** Assertions anywhere under this step, including inside nested steps */
function countAssertions(steps: TestStep[]): { total: number; failed: number } {
  let total = 0;
  let failed = 0;
  for (const step of steps) {
    if (step.category === 'expect') {
      total++;
      if (step.error) failed++;
    }
    const nested = countAssertions(step.steps);
    total += nested.total;
    failed += nested.failed;
  }
  return { total, failed };
}

export default class TextReporter implements Reporter {
  private root?: Suite;
  private startedAt = new Date();

  constructor(private readonly options: Options) {}

  onBegin(_config: unknown, suite: Suite): void {
    this.root = suite;
    this.startedAt = new Date();
  }

  printsToStdio(): boolean {
    return false;
  }

  onEnd(result: FullResult): void {
    if (!this.root) return;
    const env = getEnvironment();
    const tests = this.root.allTests();

    const outcomes = { expected: 0, unexpected: 0, flaky: 0, skipped: 0 };
    let assertions = { total: 0, failed: 0 };
    for (const test of tests) {
      outcomes[test.outcome()]++;
      const last = test.results.at(-1);
      if (last) {
        const counted = countAssertions(last.steps);
        assertions = {
          total: assertions.total + counted.total,
          failed: assertions.failed + counted.failed,
        };
      }
    }

    const lines: string[] = [
      RULE,
      'PARABANK — TEST RUN REPORT',
      RULE,
      `Run         : ${process.env.RUN_NAME ?? '-'}`,
      `Environment : ${env.name} (${env.baseUrl})`,
      `Report      : ${path.dirname(this.options.outputFile)}`,
      `Started     : ${timestamp(this.startedAt)}`,
      `Duration    : ${seconds(result.duration)}`,
      `Result      : ${result.status.toUpperCase()}`,
      `Tests       : ${tests.length} total | ${outcomes.expected} passed | ` +
        `${outcomes.unexpected} failed | ${outcomes.flaky} flaky | ${outcomes.skipped} skipped`,
      `Assertions  : ${assertions.total} run | ${assertions.total - assertions.failed} passed | ` +
        `${assertions.failed} failed`,
      RULE,
      '',
    ];

    for (const project of this.root.suites) {
      const projectTests = project.allTests();
      if (projectTests.length === 0) continue;
      lines.push(`--- ${project.title} (${projectTests.length} tests) ---`, '');
      for (const test of projectTests) {
        this.writeTest(test, lines);
      }
    }

    fs.mkdirSync(path.dirname(this.options.outputFile), { recursive: true });
    fs.writeFileSync(this.options.outputFile, lines.join('\n'), 'utf-8');
  }

  private writeTest(test: TestCase, lines: string[]): void {
    const last: TestResult | undefined = test.results.at(-1);
    const attempts = test.results.length > 1 ? ` after ${test.results.length} attempts` : '';
    const tags = test.tags.length ? `  ${test.tags.join(' ')}` : '';
    const duration = last ? seconds(last.duration) : '-';

    lines.push(`[${OUTCOME_LABEL[test.outcome()]}] ${test.title}  (${duration})${attempts}${tags}`);
    lines.push(`       ${path.relative(process.cwd(), test.location.file)}:${test.location.line}`);

    if (last) {
      this.writeSteps(last.steps, 1, lines);
      for (const error of last.errors) {
        const message = (error.message ?? String(error.value)).replace(ANSI, '');
        lines.push('       ERROR:');
        for (const line of message.split('\n').slice(0, 12)) {
          lines.push(`         ${line}`);
        }
      }
    }
    lines.push('');
  }

  /**
   * Lists named steps (test.step — journey steps and flow steps) and the
   * assertions directly inside each; nested steps are indented beneath.
   */
  private writeSteps(steps: TestStep[], depth: number, lines: string[]): void {
    const indent = '    '.repeat(depth);
    for (const step of steps) {
      if (step.category === 'test.step') {
        const { total } = countAssertions(step.steps);
        lines.push(
          `${indent}[${stepStatus(step)}] ${step.title}  ` +
            `(${total} assertion${total === 1 ? '' : 's'}, ${seconds(step.duration)})`,
        );
        this.writeSteps(step.steps, depth + 1, lines);
      } else if (step.category === 'expect') {
        lines.push(`${indent}  - ${stepStatus(step)}  ${step.title}`);
      }
    }
  }
}
