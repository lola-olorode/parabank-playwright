import { type Locator, type Page } from '@playwright/test';
import { BasePage } from '../../shared/base-page';
import type { AccountType } from '../api/models';

export class OpenAccountPage extends BasePage {
  readonly path = 'openaccount.htm';
  readonly accountType: Locator;
  readonly fromAccount: Locator;
  readonly openButton: Locator;
  readonly newAccountLink: Locator;
  readonly result: Locator;

  constructor(page: Page) {
    super(page);
    this.accountType = page.locator('#type');
    this.fromAccount = page.locator('#fromAccountId');
    this.openButton = page.locator('input[type="button"][value="Open New Account"]');
    this.newAccountLink = page.locator('#newAccountId');
    this.result = page.locator('#openAccountResult');
  }

  /** Opens an account and returns the new account number */
  async openAccount(type: Exclude<AccountType, 'LOAN'>, fromAccountId: number): Promise<number> {
    // Choose the account type (CHECKING or SAVINGS)
    await this.accountType.selectOption({ label: type });
    // Wait for the list of accounts to fund it from to load
    await this.waitForOption(this.fromAccount, fromAccountId);
    // Choose the account the opening deposit comes from
    await this.fromAccount.selectOption(String(fromAccountId));
    // Click "Open New Account"
    await this.openButton.click();
    // Wait for the new account number to appear
    await this.newAccountLink.filter({ hasText: /\d+/ }).waitFor();
    // Read the new account number
    return Number(await this.newAccountLink.innerText());
  }
}
