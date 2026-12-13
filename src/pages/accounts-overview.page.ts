import { type Locator, type Page } from '@playwright/test';
import { BasePage } from '../../shared/base-page';
import { parseCurrency } from '../../shared/utils/money';

export class AccountsOverviewPage extends BasePage {
  readonly path = 'overview.htm';
  readonly table: Locator;
  /** One row per account (excludes the Total and footnote rows) */
  readonly accountRows: Locator;
  readonly totalBalance: Locator;

  constructor(page: Page) {
    super(page);
    this.table = page.locator('#accountTable');
    this.accountRows = this.table.locator('tbody tr').filter({ has: page.locator('a') });
    this.totalBalance = this.table
      .locator('tbody tr')
      .filter({ hasText: 'Total' })
      .locator('b')
      .last();
  }

  /** The table is filled by an AJAX call after the page loads */
  async waitForAccounts(): Promise<this> {
    // Wait until at least one account is listed
    await this.accountRows.first().waitFor();
    return this;
  }

  accountRow(accountId: number): Locator {
    return this.accountRows.filter({
      has: this.page.getByRole('link', { name: String(accountId), exact: true }),
    });
  }

  accountLink(accountId: number): Locator {
    return this.accountRow(accountId).getByRole('link', { name: String(accountId), exact: true });
  }

  async balanceOf(accountId: number): Promise<number> {
    // Read the Balance column for this account
    return parseCurrency(await this.accountRow(accountId).locator('td').nth(1).innerText());
  }

  async availableAmountOf(accountId: number): Promise<number> {
    // Read the Available Amount column for this account
    return parseCurrency(await this.accountRow(accountId).locator('td').nth(2).innerText());
  }

  async total(): Promise<number> {
    // Read the Total at the bottom of the table
    return parseCurrency(await this.totalBalance.innerText());
  }

  async accountIds(): Promise<number[]> {
    // Wait for the accounts to load
    await this.waitForAccounts();
    // Read every account number in the table
    return (await this.accountRows.locator('a').allInnerTexts()).map(Number);
  }
}
