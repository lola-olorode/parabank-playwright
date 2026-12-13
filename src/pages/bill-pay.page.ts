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
    await this.payeeName.fill(payee.name);
    await this.street.fill(payee.address.street);
    await this.city.fill(payee.address.city);
    await this.state.fill(payee.address.state);
    await this.zipCode.fill(payee.address.zipCode);
    await this.phone.fill(payee.phoneNumber);
    await this.accountNumber.fill(String(payee.accountNumber));
    await this.verifyAccount.fill(verifyAccountNumber);
    return this;
  }

  async pay(amount: string, fromAccountId: number): Promise<this> {
    await this.amount.fill(amount);
    await this.waitForOption(this.fromAccount, fromAccountId);
    await this.fromAccount.selectOption(String(fromAccountId));
    await this.sendButton.click();
    return this;
  }
}
