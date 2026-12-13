import { type Locator, type Page } from '@playwright/test';
import { BasePage } from '../../shared/base-page';

export class TransferFundsPage extends BasePage {
  readonly path = 'transfer.htm';
  readonly amount: Locator;
  readonly fromAccount: Locator;
  readonly toAccount: Locator;
  readonly transferButton: Locator;
  readonly result: Locator;
  readonly amountResult: Locator;
  readonly fromAccountResult: Locator;
  readonly toAccountResult: Locator;

  constructor(page: Page) {
    super(page);
    this.amount = page.locator('#amount');
    this.fromAccount = page.locator('#fromAccountId');
    this.toAccount = page.locator('#toAccountId');
    this.transferButton = page.locator('input[type="submit"][value="Transfer"]');
    this.result = page.locator('#showResult');
    this.amountResult = page.locator('#amountResult');
    this.fromAccountResult = page.locator('#fromAccountIdResult');
    this.toAccountResult = page.locator('#toAccountIdResult');
  }

  async transfer(amount: string, fromAccountId: number, toAccountId: number): Promise<this> {
    // Wait for the "From account" list to load
    await this.waitForOption(this.fromAccount, fromAccountId);
    // Wait for the "To account" list to load
    await this.waitForOption(this.toAccount, toAccountId);
    // Enter the amount
    await this.amount.fill(amount);
    // Choose the account to take the money from
    await this.fromAccount.selectOption(String(fromAccountId));
    // Choose the account to put the money in
    await this.toAccount.selectOption(String(toAccountId));
    // Click "Transfer"
    await this.transferButton.click();
    return this;
  }
}
