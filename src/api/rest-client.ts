/**
 * ParaBank REST client (<base>/services/bank).
 *
 * One typed method per endpoint, so specs read as "what the bank should do"
 * rather than "which URL and query string". Each method asks for JSON
 * (the service defaults to XML) and throws ApiError on a non-2xx status.
 * Negative tests that need the raw response use `raw()` instead.
 *
 * Note: the REST service has no authentication and no registration
 * endpoint. New customers are created through the web form
 * (see src/api/registration.ts).
 */

import { type APIRequestContext, type APIResponse } from '@playwright/test';
import { getEnvironment } from '../../shared/environments';
import { ApiError, sendWithRetry } from './http';
import {
  ACCOUNT_TYPE_CODE,
  type Account,
  type BillPayResult,
  type Customer,
  type LoanResponse,
  type Payee,
  type Transaction,
} from './models';

type Method = 'GET' | 'POST';
type Params = Record<string, string | number>;

export interface RawRequest {
  params?: Params;
  data?: unknown;
  accept?: 'application/json' | 'application/xml';
}

export type CustomerUpdate = Omit<Customer, 'id'> & { username: string; password: string };

export function customerUpdateParams(update: CustomerUpdate): Params {
  return {
    firstName: update.firstName,
    lastName: update.lastName,
    street: update.address.street,
    city: update.address.city,
    state: update.address.state,
    zipCode: update.address.zipCode,
    phoneNumber: update.phoneNumber,
    ssn: update.ssn,
    username: update.username,
    password: update.password,
  };
}

export class ParaBankRestClient {
  readonly baseUrl: string;

  constructor(
    private readonly request: APIRequestContext,
    baseUrl: string = getEnvironment().restUrl,
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  /** Sends a request and returns the response untouched, whatever its status */
  raw(method: Method, path: string, options: RawRequest = {}): Promise<APIResponse> {
    const url = `${this.baseUrl}${path}`;
    return sendWithRetry(`${method} ${path}`, () =>
      this.request.fetch(url, {
        method,
        params: options.params,
        data: options.data,
        headers: { Accept: options.accept ?? 'application/json' },
        failOnStatusCode: false,
      }),
    );
  }

  private async send(method: Method, path: string, options: RawRequest = {}): Promise<APIResponse> {
    const response = await this.raw(method, path, options);
    if (!response.ok()) {
      throw new ApiError(`${method} ${path}`, response.status(), await response.text());
    }
    return response;
  }

  private async json<T>(method: Method, path: string, options: RawRequest = {}): Promise<T> {
    return (await this.send(method, path, options)).json() as Promise<T>;
  }

  private async text(method: Method, path: string, options: RawRequest = {}): Promise<string> {
    return (await this.send(method, path, options)).text();
  }

  // --- Customers ---------------------------------------------------------

  login(username: string, password: string): Promise<Customer> {
    const path = `/login/${encodeURIComponent(username)}/${encodeURIComponent(password)}`;
    return this.json('GET', path);
  }

  getCustomer(customerId: number): Promise<Customer> {
    return this.json('GET', `/customers/${customerId}`);
  }

  /**
   * Every field is required (omitting one gives an HTML 500 page). Note that
   * username/password are the values to SET, not credentials that are
   * checked: see DEF-003 in the known-defects spec.
   */
  updateCustomer(customerId: number, update: CustomerUpdate): Promise<string> {
    return this.text('POST', `/customers/update/${customerId}`, {
      params: customerUpdateParams(update),
    });
  }

  // --- Accounts ----------------------------------------------------------

  getAccounts(customerId: number): Promise<Account[]> {
    return this.json('GET', `/customers/${customerId}/accounts`);
  }

  getAccount(accountId: number): Promise<Account> {
    return this.json('GET', `/accounts/${accountId}`);
  }

  createAccount(
    customerId: number,
    type: keyof typeof ACCOUNT_TYPE_CODE,
    fromAccountId: number,
  ): Promise<Account> {
    return this.json('POST', '/createAccount', {
      params: { customerId, newAccountType: ACCOUNT_TYPE_CODE[type], fromAccountId },
    });
  }

  /**
   * Opens an account and returns it as it stands afterwards, so `balance`
   * is the opening deposit that was actually moved. createAccount's own
   * response says 0 (the funding transfer runs after it is built), and the
   * deposit amount is server configuration that has changed mid-run on the
   * public demo ($100 -> $90), so tests must not assume it.
   */
  async openAccount(
    customerId: number,
    type: keyof typeof ACCOUNT_TYPE_CODE,
    fromAccountId: number,
  ): Promise<Account> {
    const created = await this.createAccount(customerId, type, fromAccountId);
    return this.getAccount(created.id);
  }

  // --- Money movement ----------------------------------------------------

  transfer(fromAccountId: number, toAccountId: number, amount: number): Promise<string> {
    return this.text('POST', '/transfer', { params: { fromAccountId, toAccountId, amount } });
  }

  deposit(accountId: number, amount: number): Promise<string> {
    return this.text('POST', '/deposit', { params: { accountId, amount } });
  }

  withdraw(accountId: number, amount: number): Promise<string> {
    return this.text('POST', '/withdraw', { params: { accountId, amount } });
  }

  billPay(accountId: number, amount: number, payee: Payee): Promise<BillPayResult> {
    return this.json('POST', '/billpay', { params: { accountId, amount }, data: payee });
  }

  requestLoan(
    customerId: number,
    amount: number,
    downPayment: number,
    fromAccountId: number,
  ): Promise<LoanResponse> {
    return this.json('POST', '/requestLoan', {
      params: { customerId, amount, downPayment, fromAccountId },
    });
  }

  // --- Transactions ------------------------------------------------------

  async getTransactions(accountId: number): Promise<Transaction[]> {
    const raw = await this.json<RawTransaction[]>('GET', `/accounts/${accountId}/transactions`);
    return raw.map(toTransaction);
  }

  async getTransaction(transactionId: number): Promise<Transaction> {
    return toTransaction(await this.json<RawTransaction>('GET', `/transactions/${transactionId}`));
  }

  async getTransactionsByAmount(accountId: number, amount: number): Promise<Transaction[]> {
    const path = `/accounts/${accountId}/transactions/amount/${amount}`;
    return (await this.json<RawTransaction[]>('GET', path)).map(toTransaction);
  }

  /** Dates are MM-dd-yyyy, as the service expects */
  async getTransactionsByDateRange(
    accountId: number,
    from: string,
    to: string,
  ): Promise<Transaction[]> {
    const path = `/accounts/${accountId}/transactions/fromDate/${from}/toDate/${to}`;
    return (await this.json<RawTransaction[]>('GET', path)).map(toTransaction);
  }
}

/** Transactions as the REST JSON sends them: the date is epoch millis */
type RawTransaction = Omit<Transaction, 'date'> & { date: number };

function toTransaction(raw: RawTransaction): Transaction {
  return { ...raw, date: new Date(raw.date).toISOString() };
}
