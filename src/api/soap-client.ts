/**
 * ParaBank SOAP client (<base>/services/ParaBank, document/literal, SOAP 1.1).
 *
 * Built on plain HTTP rather than a generated WSDL client on purpose: the
 * tests can see and assert on the actual envelope, faults and namespaces,
 * which is what a SOAP contract test is about.
 *
 * Two details found while probing the service:
 *  - Child elements must be in the service namespace. Unqualified children
 *    get "Unmarshalling Error: unexpected element", so the operation element
 *    declares it as the default namespace and children inherit it.
 *  - loginResponse wraps the customer in an element named <customerId>.
 */

import { type APIRequestContext, type APIResponse } from '@playwright/test';
import { XMLParser } from 'fast-xml-parser';
import { getEnvironment } from '../../shared/environments';
import { sendWithRetry } from './http';
import {
  ACCOUNT_TYPE_CODE,
  type Account,
  type AccountType,
  type Customer,
  type LoanResponse,
  type Transaction,
  type TransactionType,
} from './models';

export const SOAP_ENV_NS = 'http://schemas.xmlsoap.org/soap/envelope/';
export const PARABANK_NS = 'http://service.parabank.parasoft.com/';

export type SoapParams = Record<string, string | number | boolean>;

export class SoapFaultError extends Error {
  constructor(
    readonly operation: string,
    readonly faultCode: string,
    readonly faultString: string,
    readonly httpStatus: number,
  ) {
    super(`SOAP ${operation} fault [${faultCode}]: ${faultString}`);
    this.name = 'SoapFaultError';
  }
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Builds a SOAP 1.1 request envelope for one ParaBank operation */
export function buildEnvelope(operation: string, params: SoapParams = {}): string {
  const children = Object.entries(params)
    .map(([name, value]) => `<${name}>${escapeXml(String(value))}</${name}>`)
    .join('');
  return (
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<soapenv:Envelope xmlns:soapenv="${SOAP_ENV_NS}">` +
    `<soapenv:Header/>` +
    `<soapenv:Body><${operation} xmlns="${PARABANK_NS}">${children}</${operation}></soapenv:Body>` +
    `</soapenv:Envelope>`
  );
}

/** Elements that can repeat and must always parse as arrays */
const LIST_ELEMENTS = new Set(['account', 'transaction', 'position']);

const parser = new XMLParser({
  removeNSPrefix: true,
  ignoreAttributes: true,
  parseTagValue: false, // keep "00123" and "1.10" exactly as sent; convert explicitly
  isArray: (name) => LIST_ELEMENTS.has(name),
});

export interface ParsedEnvelope {
  /** Children of <Body>, keyed by local name */
  body: Record<string, unknown>;
  fault?: { faultCode: string; faultString: string };
}

/** Parses a SOAP response, separating a <Fault> from a normal body */
export function parseEnvelope(xml: string): ParsedEnvelope {
  const doc = parser.parse(xml) as { Envelope?: { Body?: Record<string, unknown> } };
  const body = doc.Envelope?.Body;
  if (!body || typeof body !== 'object') {
    throw new Error(`Not a SOAP envelope: ${xml.slice(0, 200)}`);
  }
  const fault = body.Fault as { faultcode?: string; faultstring?: string } | undefined;
  if (fault) {
    return {
      body,
      fault: {
        faultCode: String(fault.faultcode ?? '').replace(/^\w+:/, ''),
        faultString: String(fault.faultstring ?? '').trim(),
      },
    };
  }
  return { body };
}

// --- Converters from parsed XML (all strings) to the shared models -----------

type Xml = Record<string, unknown>;
const str = (node: Xml, key: string) => String(node[key] ?? '');
const num = (node: Xml, key: string) => Number(node[key]);

export function toAccount(node: Xml): Account {
  return {
    id: num(node, 'id'),
    customerId: num(node, 'customerId'),
    type: str(node, 'type') as AccountType,
    balance: num(node, 'balance'),
  };
}

export function toTransaction(node: Xml): Transaction {
  return {
    id: num(node, 'id'),
    accountId: num(node, 'accountId'),
    type: str(node, 'type') as TransactionType,
    amount: num(node, 'amount'),
    description: str(node, 'description'),
    date: new Date(str(node, 'date')).toISOString(),
  };
}

export function toCustomer(node: Xml): Customer {
  const address = (node.address ?? {}) as Xml;
  return {
    id: num(node, 'id'),
    firstName: str(node, 'firstName'),
    lastName: str(node, 'lastName'),
    address: {
      street: str(address, 'street'),
      city: str(address, 'city'),
      state: str(address, 'state'),
      zipCode: str(address, 'zipCode'),
    },
    phoneNumber: str(node, 'phoneNumber'),
    ssn: str(node, 'ssn'),
  };
}

export function toLoanResponse(node: Xml): LoanResponse {
  const accountId = node.accountId;
  return {
    approved: str(node, 'approved') === 'true',
    loanProviderName: str(node, 'loanProviderName'),
    accountId: accountId === undefined || accountId === '' ? null : Number(accountId),
    ...(node.message ? { message: str(node, 'message') } : {}),
  };
}

// --- Client --------------------------------------------------------------------

export interface SoapResult {
  response: APIResponse;
  xml: string;
  parsed: ParsedEnvelope;
}

export class ParaBankSoapClient {
  readonly endpoint: string;

  constructor(
    private readonly request: APIRequestContext,
    endpoint: string = getEnvironment().soapUrl,
  ) {
    this.endpoint = endpoint;
  }

  /** Posts any XML body and returns the raw response (for malformed-request tests) */
  postXml(xml: string): Promise<APIResponse> {
    return sendWithRetry('SOAP POST', () =>
      this.request.post(this.endpoint, {
        data: xml,
        headers: { 'Content-Type': 'text/xml;charset=UTF-8', SOAPAction: '""' },
        failOnStatusCode: false,
      }),
    );
  }

  /** Calls an operation and returns everything, faults included, without throwing */
  async invoke(operation: string, params: SoapParams = {}): Promise<SoapResult> {
    const response = await this.postXml(buildEnvelope(operation, params));
    const xml = await response.text();
    return { response, xml, parsed: parseEnvelope(xml) };
  }

  /** Calls an operation and returns its <operationResponse> element, throwing on a fault */
  async call(operation: string, params: SoapParams = {}): Promise<Xml> {
    const { response, parsed } = await this.invoke(operation, params);
    if (parsed.fault) {
      throw new SoapFaultError(
        operation,
        parsed.fault.faultCode,
        parsed.fault.faultString,
        response.status(),
      );
    }
    const result = parsed.body[`${operation}Response`];
    if (result === undefined) {
      throw new Error(`SOAP ${operation}: no <${operation}Response> in body`);
    }
    // An empty response element (e.g. no accounts) parses as ''
    return (typeof result === 'object' && result !== null ? result : {}) as Xml;
  }

  async getWsdl(): Promise<APIResponse> {
    return sendWithRetry('GET WSDL', () =>
      this.request.get(`${this.endpoint}?wsdl`, { failOnStatusCode: false }),
    );
  }

  // --- Typed operations ------------------------------------------------------

  async login(username: string, password: string): Promise<Customer> {
    const result = await this.call('login', { username, password });
    return toCustomer(result.customerId as Xml);
  }

  async getCustomer(customerId: number): Promise<Customer> {
    const result = await this.call('getCustomer', { customerId });
    return toCustomer(result.customer as Xml);
  }

  async getAccounts(customerId: number): Promise<Account[]> {
    const result = await this.call('getAccounts', { customerId });
    return ((result.account as Xml[] | undefined) ?? []).map(toAccount);
  }

  async getAccount(accountId: number): Promise<Account> {
    const result = await this.call('getAccount', { accountId });
    return toAccount((result.account as Xml[])[0]);
  }

  async createAccount(
    customerId: number,
    type: keyof typeof ACCOUNT_TYPE_CODE,
    fromAccountId: number,
  ): Promise<Account> {
    const result = await this.call('createAccount', {
      customerId,
      newAccountType: ACCOUNT_TYPE_CODE[type],
      fromAccountId,
    });
    return toAccount((result.account as Xml[])[0]);
  }

  /** createAccount, then re-read: see ParaBankRestClient.openAccount */
  async openAccount(
    customerId: number,
    type: keyof typeof ACCOUNT_TYPE_CODE,
    fromAccountId: number,
  ): Promise<Account> {
    const created = await this.createAccount(customerId, type, fromAccountId);
    return this.getAccount(created.id);
  }

  async transfer(fromAccountId: number, toAccountId: number, amount: number): Promise<string> {
    const result = await this.call('transfer', { fromAccountId, toAccountId, amount });
    return str(result, 'transferReturn');
  }

  async deposit(accountId: number, amount: number): Promise<string> {
    const result = await this.call('deposit', { accountId, amount });
    return str(result, 'depositReturn');
  }

  async withdraw(accountId: number, amount: number): Promise<string> {
    const result = await this.call('withdraw', { accountId, amount });
    return str(result, 'withdrawReturn');
  }

  async requestLoan(
    customerId: number,
    amount: number,
    downPayment: number,
    fromAccountId: number,
  ): Promise<LoanResponse> {
    const result = await this.call('requestLoan', {
      customerId,
      amount,
      downPayment,
      fromAccountId,
    });
    return toLoanResponse(result.loanResponse as Xml);
  }

  async getTransactions(accountId: number): Promise<Transaction[]> {
    const result = await this.call('getTransactions', { accountId });
    return ((result.transaction as Xml[] | undefined) ?? []).map(toTransaction);
  }
}
