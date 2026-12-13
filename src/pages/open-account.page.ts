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
    await this.accountType.selectOption({ label: type });
    await this.waitForOption(this.fromAccount, fromAccountId);
    await this.fromAccount.selectOption(String(fromAccountId));
    await this.openButton.click();
    await this.newAccountLink.filter({ hasText: /\d+/ }).waitFor();
    return Number(await this.newAccountLink.innerText());
  }
}
