import { type Locator, type Page } from '@playwright/test';
import { BasePage } from '../../shared/base-page';
import { parseCurrency } from '../../shared/utils/money';

export class AccountActivityPage extends BasePage {
  path = 'activity.htm';
  readonly accountId: Locator;
  readonly accountType: Locator;
  readonly balance: Locator;
  readonly availableBalance: Locator;
  readonly transactionRows: Locator;

  constructor(page: Page) {
    super(page);
    this.accountId = page.locator('#accountId');
    this.accountType = page.locator('#accountType');
    this.balance = page.locator('#balance');
    this.availableBalance = page.locator('#availableBalance');
    this.transactionRows = page.locator('#transactionTable tbody tr');
  }

  async loadFor(accountId: number): Promise<this> {
    // Open the activity page for this account
    return this.open(`activity.htm?id=${accountId}`);
  }

  /** A transaction row, found by its description link text */
  transaction(description: string | RegExp): Locator {
    return this.transactionRows.filter({ hasText: description });
  }

  async balanceAmount(): Promise<number> {
    // Wait until the balance has loaded
    await this.balance.filter({ hasText: '$' }).waitFor();
    // Read the balance and turn it into a number
    return parseCurrency(await this.balance.innerText());
  }
}
