import { type Locator, type Page } from '@playwright/test';
import { BasePage } from '../../shared/base-page';
import type { Payee } from '../api/models';

export class BillPayPage extends BasePage {
  readonly path = 'billpay.htm';
  readonly payeeName: Locator;
  readonly street: Locator;
  readonly city: Locator;
  readonly state: Locator;
  readonly zipCode: Locator;
  readonly phone: Locator;
  readonly accountNumber: Locator;
  readonly verifyAccount: Locator;
  readonly amount: Locator;
  readonly fromAccount: Locator;
  readonly sendButton: Locator;
  readonly result: Locator;
  readonly resultPayee: Locator;
  readonly resultAmount: Locator;
  readonly resultFromAccount: Locator;

  constructor(page: Page) {
    super(page);
    const input = (name: string) => page.locator(`#billpayForm input[name="${name}"]`);
    this.payeeName = input('payee.name');
    this.street = input('payee.address.street');
    this.city = input('payee.address.city');
    this.state = input('payee.address.state');
    this.zipCode = input('payee.address.zipCode');
    this.phone = input('payee.phoneNumber');
    this.accountNumber = input('payee.accountNumber');
    this.verifyAccount = input('verifyAccount');
    this.amount = input('amount');
    this.fromAccount = page.locator('#billpayForm select[name="fromAccountId"]');
    this.sendButton = page.locator('input[type="button"][value="Send Payment"]');
    this.result = page.locator('#billpayResult');
    this.resultPayee = page.locator('#payeeName');
    this.resultAmount = this.result.locator('#amount');
    this.resultFromAccount = this.result.locator('#fromAccountId');
  }

  /** Client-side validation message, e.g. validationError('name') */
  validationError(field: string): Locator {
    return this.page.locator(`#validationModel-${field}`);
  }

  async fillPayee(payee: Payee, verifyAccountNumber = String(payee.accountNumber)): Promise<this> {
    // Enter the payee's name
    await this.payeeName.fill(payee.name);
    // Enter the street
    await this.street.fill(payee.address.street);
    // Enter the city
    await this.city.fill(payee.address.city);
    // Enter the state
    await this.state.fill(payee.address.state);
    // Enter the zip code
    await this.zipCode.fill(payee.address.zipCode);
    // Enter the phone number
    await this.phone.fill(payee.phoneNumber);
    // Enter the payee's account number
    await this.accountNumber.fill(String(payee.accountNumber));
    // Enter the account number again to verify it
    await this.verifyAccount.fill(verifyAccountNumber);
    return this;
  }

  async pay(amount: string, fromAccountId: number): Promise<this> {
    // Enter the amount
    await this.amount.fill(amount);
    // Wait for the "From account" list to load
    await this.waitForOption(this.fromAccount, fromAccountId);
    // Choose the account to pay from
    await this.fromAccount.selectOption(String(fromAccountId));
    // Click "Send Payment"
    await this.sendButton.click();
    return this;
  }
}
