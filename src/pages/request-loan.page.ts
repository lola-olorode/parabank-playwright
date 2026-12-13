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
    await this.amount.fill(amount);
    await this.downPayment.fill(downPayment);
    await this.waitForOption(this.fromAccount, fromAccountId);
    await this.fromAccount.selectOption(String(fromAccountId));
    await this.applyButton.click();
    await this.result.waitFor();
    return this;
  }
}
