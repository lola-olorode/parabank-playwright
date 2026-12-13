/**
 * Base Page Object.
 *
 * Every ParaBank screen renders into #rightPanel with an <h1 class="title">.
 * Many screens are small single-page apps: the form, the result and the
 * error are all in the HTML at once, and jQuery shows one and hides the
 * others. So `title` and `errorMessage` here only match the *visible* one,
 * otherwise "Transfer Complete!" would be found before the transfer ran.
 *
 * Playwright locators auto-wait, so page objects expose Locators for the
 * specs' web-first assertions and keep actions small.
 */

import { type Locator, type Page } from '@playwright/test';
import { AccountServicesMenu } from '../src/components/account-services-menu.component';
import { getEnvironment } from './environments';

export abstract class BasePage {
  /** Path relative to the app root, e.g. "overview.htm" */
  abstract readonly path: string;

  readonly page: Page;
  readonly title: Locator;
  readonly errorMessage: Locator;
  /** Left-hand menu; present on every page once a customer is logged in */
  readonly menu: AccountServicesMenu;

  constructor(page: Page) {
    this.page = page;
    this.title = page.locator('#rightPanel h1.title').filter({ visible: true }).first();
    this.errorMessage = page.locator('#rightPanel .error').filter({ visible: true });
    this.menu = new AccountServicesMenu(page);
  }

  async open(path: string): Promise<this> {
    await this.page.goto(`${getEnvironment().baseUrl}/${path}`, { waitUntil: 'domcontentloaded' });
    return this;
  }

  async load(): Promise<this> {
    return this.open(this.path);
  }

  /**
   * Waits until an AJAX-filled <select> offers the given value. The account
   * dropdowns start empty and are filled from the REST API after load.
   */
  protected async waitForOption(select: Locator, value: string | number): Promise<void> {
    await select.locator(`option[value="${value}"]`).waitFor({ state: 'attached' });
  }

  currentUrl(): string {
    return this.page.url();
  }
}
