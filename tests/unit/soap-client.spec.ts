/**
 * Unit tests for SOAP envelope building and parsing. No network.
 */

import { test, expect } from '@playwright/test';
import {
  PARABANK_NS,
  buildEnvelope,
  escapeXml,
  parseEnvelope,
  toAccount,
  toLoanResponse,
  toTransaction,
} from '../../src/api/soap-client';

test.describe('SOAP envelope', { tag: '@unit' }, () => {
  test('UNIT_SOAP_001: envelope puts children in the service namespace', () => {
    const xml = buildEnvelope('getAccount', { accountId: 42 });

    expect(xml).toContain(
      `<getAccount xmlns="${PARABANK_NS}"><accountId>42</accountId></getAccount>`,
    );
    expect(xml).toContain(
      '<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/">',
    );
  });

  test('UNIT_SOAP_002: parameter values are XML-escaped', () => {
    expect(escapeXml(`<a & "b" 'c'>`)).toBe('&lt;a &amp; &quot;b&quot; &apos;c&apos;&gt;');
    expect(buildEnvelope('login', { username: 'a<b', password: 'x&y' })).toContain(
      '<username>a&lt;b</username><password>x&amp;y</password>',
    );
  });

  test('UNIT_SOAP_003: a single account still parses as a list', () => {
    const { body, fault } = parseEnvelope(
      `<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>` +
        `<ns2:getAccountsResponse xmlns:ns2="${PARABANK_NS}"><ns2:account><id>7</id>` +
        `<customerId>3</customerId><type>SAVINGS</type><balance>100.50</balance></ns2:account>` +
        `</ns2:getAccountsResponse></soap:Body></soap:Envelope>`,
    );
    const accounts = (body.getAccountsResponse as { account: Record<string, unknown>[] }).account;

    expect(fault).toBeUndefined();
    expect(accounts.map(toAccount)).toEqual([
      { id: 7, customerId: 3, type: 'SAVINGS', balance: 100.5 },
    ]);
  });

  test('UNIT_SOAP_004: faults are separated and the prefix is stripped from faultcode', () => {
    const { fault } = parseEnvelope(
      `<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>` +
        `<soap:Fault><faultcode>soap:Server</faultcode><faultstring>Could not find account #1` +
        `</faultstring></soap:Fault></soap:Body></soap:Envelope>`,
    );

    expect(fault).toEqual({ faultCode: 'Server', faultString: 'Could not find account #1' });
  });

  test('UNIT_SOAP_005: non-SOAP responses are reported, not misparsed', () => {
    expect(() => parseEnvelope('error code: 1015')).toThrow('Not a SOAP envelope');
  });

  test('UNIT_SOAP_006: converters normalize dates and nullable loan account', () => {
    expect(
      toTransaction({
        id: '1',
        accountId: '2',
        type: 'Debit',
        amount: '5.00',
        description: 'x',
        date: '2026-12-08T00:00:00.000Z',
      }),
    ).toEqual({
      id: 1,
      accountId: 2,
      type: 'Debit',
      amount: 5,
      description: 'x',
      date: '2026-12-08T00:00:00.000Z',
    });

    expect(
      toLoanResponse({
        approved: 'false',
        loanProviderName: 'P',
        message: 'error.insufficient.funds',
      }),
    ).toEqual({
      approved: false,
      loanProviderName: 'P',
      accountId: null,
      message: 'error.insufficient.funds',
    });
  });
});
