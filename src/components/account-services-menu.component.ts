import { type Locator, type Page } from '@playwright/test';

/** Left-hand panel shown to a logged-in customer */
export class AccountServicesMenu {
  readonly root: Locator;
  readonly welcome: Locator;
  readonly openNewAccount: Locator;
  readonly accountsOverview: Locator;
  readonly transferFunds: Locator;
  readonly billPay: Locator;
  readonly findTransactions: Locator;
  readonly updateContactInfo: Locator;
  readonly requestLoan: Locator;
  readonly logOut: Locator;

  constructor(page: Page) {
    this.root = page.locator('#leftPanel');
    this.welcome = this.root.locator('p.smallText');
    const link = (name: string) => this.root.getByRole('link', { name, exact: true });
    this.openNewAccount = link('Open New Account');
    this.accountsOverview = link('Accounts Overview');
    this.transferFunds = link('Transfer Funds');
    this.billPay = link('Bill Pay');
    this.findTransactions = link('Find Transactions');
    this.updateContactInfo = link('Update Contact Info');
    this.requestLoan = link('Request Loan');
    this.logOut = link('Log Out');
  }
}
