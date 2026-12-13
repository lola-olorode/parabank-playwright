import { type Locator, type Page } from '@playwright/test';
import { BasePage } from '../../shared/base-page';

export class RequestLoanPage extends BasePage {
  readonly path = 'requestloan.htm';
  readonly amount: Locator;
  readonly downPayment: Locator;
  readonly fromAccount: Locator;
  readonly applyButton: Locator;
  readonly result: Locator;
  readonly provider: Locator;
  readonly status: Locator;
  readonly approvedMessage: Locator;
  readonly deniedMessage: Locator;
  readonly newAccountLink: Locator;

  constructor(page: Page) {
    super(page);
    this.amount = page.locator('#amount');
    this.downPayment = page.locator('#downPayment');
    this.fromAccount = page.locator('#fromAccountId');
    this.applyButton = page.locator('input[type="button"][value="Apply Now"]');
    this.result = page.locator('#requestLoanResult');
    this.provider = page.locator('#loanProviderName');
    this.status = page.locator('#loanStatus');
    this.approvedMessage = page.locator('#loanRequestApproved p').first();
    this.deniedMessage = page.locator('#loanRequestDenied p.error');
    this.newAccountLink = page.locator('#newAccountId');
  }

  async apply(amount: string, downPayment: string, fromAccountId: number): Promise<this> {
    // Enter the loan amount
    await this.amount.fill(amount);
    // Enter the down payment
    await this.downPayment.fill(downPayment);
    // Wait for the "From account" list to load
    await this.waitForOption(this.fromAccount, fromAccountId);
    // Choose the account the down payment comes from
    await this.fromAccount.selectOption(String(fromAccountId));
    // Click "Apply Now"
    await this.applyButton.click();
    // Wait for the decision to appear
    await this.result.waitFor();
    return this;
  }
}
