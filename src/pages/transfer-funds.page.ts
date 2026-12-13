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
    await this.waitForOption(this.fromAccount, fromAccountId);
    await this.waitForOption(this.toAccount, toAccountId);
    await this.amount.fill(amount);
    await this.fromAccount.selectOption(String(fromAccountId));
    await this.toAccount.selectOption(String(toAccountId));
    await this.transferButton.click();
    return this;
  }
}
