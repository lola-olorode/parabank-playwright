/**
 * Domain types shared by the REST client, the SOAP client and the specs.
 *
 * Both web services describe the same bank, so both clients normalize their
 * responses into these shapes. That is what lets the parity tests compare a
 * REST answer with a SOAP answer field by field.
 */

export type AccountType = 'CHECKING' | 'SAVINGS' | 'LOAN';

/** ParaBank's numeric codes for createAccount's newAccountType */
export const ACCOUNT_TYPE_CODE: Record<Exclude<AccountType, 'LOAN'>, number> = {
  CHECKING: 0,
  SAVINGS: 1,
};

export interface Address {
  street: string;
  city: string;
  state: string;
  zipCode: string;
}

export interface Customer {
  id: number;
  firstName: string;
  lastName: string;
  address: Address;
  phoneNumber: string;
  ssn: string;
}

export interface Account {
  id: number;
  customerId: number;
  type: AccountType;
  balance: number;
}

export type TransactionType = 'Credit' | 'Debit';

export interface Transaction {
  id: number;
  accountId: number;
  type: TransactionType;
  amount: number;
  description: string;
  /** ISO-8601. REST sends epoch millis and SOAP sends ISO; both clients normalize to ISO */
  date: string;
}

export interface LoanResponse {
  approved: boolean;
  loanProviderName: string;
  /** Id of the new LOAN account when approved, otherwise null */
  accountId: number | null;
  /** Reason code when denied, e.g. "error.insufficient.funds" */
  message?: string;
}

export interface Payee {
  name: string;
  address: Address;
  phoneNumber: string;
  accountNumber: number;
}

export interface BillPayResult {
  payeeName: string;
  amount: number;
  accountId: number;
}

/** Details needed to register a new customer through the web form */
export interface CustomerProfile {
  firstName: string;
  lastName: string;
  address: Address;
  phoneNumber: string;
  ssn: string;
  username: string;
  password: string;
}
