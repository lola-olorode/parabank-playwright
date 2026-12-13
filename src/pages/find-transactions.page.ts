import { type Locator, type Page } from '@playwright/test';
import { BasePage } from '../../shared/base-page';

export class FindTransactionsPage extends BasePage {
  readonly path = 'findtrans.htm';
  readonly account: Locator;
  readonly transactionId: Locator;
  readonly findByIdButton: Locator;
  readonly date: Locator;
  readonly findByDateButton: Locator;
  readonly fromDate: Locator;
  readonly toDate: Locator;
  readonly findByDateRangeButton: Locator;
  readonly amount: Locator;
  readonly findByAmountButton: Locator;
  readonly results: Locator;
  readonly resultRows: Locator;
  readonly transactionIdError: Locator;
  readonly amountError: Locator;

  constructor(page: Page) {
    super(page);
    this.account = page.locator('#accountId');
    this.transactionId = page.locator('#transactionId');
    this.findByIdButton = page.locator('#findById');
    this.date = page.locator('#transactionDate');
    this.findByDateButton = page.locator('#findByDate');
    this.fromDate = page.locator('#fromDate');
    this.toDate = page.locator('#toDate');
    this.findByDateRangeButton = page.locator('#findByDateRange');
    this.amount = page.locator('#amount');
    this.findByAmountButton = page.locator('#findByAmount');
    this.results = page.locator('#resultContainer');
    this.resultRows = page.locator('#transactionBody tr');
    this.transactionIdError = page.locator('#transactionIdError');
    this.amountError = page.locator('#amountError');
  }

  async selectAccount(accountId: number): Promise<this> {
    // Wait for the account list to load
    await this.waitForOption(this.account, accountId);
    // Choose the account to search
    await this.account.selectOption(String(accountId));
    return this;
  }

  async findById(transactionId: string): Promise<this> {
    // Enter the transaction ID
    await this.transactionId.fill(transactionId);
    // Click the "Find Transactions" button for the ID search
    await this.findByIdButton.click();
    return this;
  }

  async findByAmount(amount: string): Promise<this> {
    // Enter the amount
    await this.amount.fill(amount);
    // Click the "Find Transactions" button for the amount search
    await this.findByAmountButton.click();
    return this;
  }

  /** Dates are MM-DD-YYYY */
  async findByDateRange(from: string, to: string): Promise<this> {
    // Enter the start date
    await this.fromDate.fill(from);
    // Enter the end date
    await this.toDate.fill(to);
    // Click the "Find Transactions" button for the date range search
    await this.findByDateRangeButton.click();
    return this;
  }

  resultRow(description: string | RegExp): Locator {
    return this.resultRows.filter({ hasText: description });
  }
}
