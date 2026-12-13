/**
 * Base Flow.
 *
 * A "flow" sits above the page layer: it orchestrates several page objects
 * together into one business journey (e.g. "register and land on the accounts
 * overview", "open an account and fund it"), the same way a real user's task usually
 * spans more than one screen. Specs call flows for journeys and call pages
 * directly only for single-screen assertions — that split keeps journey
 * logic in one reusable place instead of copy-pasted across specs.
 */

import { test, type Page } from '@playwright/test';
import { getLogger, type Logger } from './utils/logger';

export abstract class BaseFlow {
  readonly page: Page;
  protected readonly log: Logger;

  constructor(page: Page) {
    this.page = page;
    this.log = getLogger(this.constructor.name);
  }

  /**
   * Wraps each flow step in test.step() so it shows as a named step in the
   * HTML report and trace viewer, and logs it so a failure's log output
   * reads as a narrative, not just a stack trace.
   */
  protected async step<T>(description: string, body: () => Promise<T>): Promise<T> {
    this.log.info(`STEP: ${description}`);
    return test.step(description, body);
  }
}
