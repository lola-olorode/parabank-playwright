/**
 * SOAP: fault handling.
 *
 * SOAP 1.1 reports errors as a <soap:Fault> with HTTP 500. The faultcode
 * says whose fault it is: soap:Client (the request was malformed) or
 * soap:Server (a well-formed request the service could not satisfy).
 * Getting that split right matters to consumers deciding whether to retry.
 */

import { test, expect } from '../../../shared/fixtures';
import { PARABANK_NS, SOAP_ENV_NS, SoapFaultError } from '../../../src/api/soap-client';

test.describe('SOAP faults', { tag: '@soap' }, () => {
  test('SOAP_FAULT_001: invalid credentials give a Server fault', async ({ soap, customer }) => {
    // Try to log in with the wrong password
    const { response, parsed } = await soap.invoke('login', {
      username: customer.profile.username,
      password: 'wrong-password',
    });

    // Check SOAP answers with a proper "Server" fault saying the login is invalid
    expect(response.status()).toBe(500);
    expect(response.headers()['content-type']).toContain('text/xml');
    expect(parsed.fault).toEqual({
      faultCode: 'Server',
      faultString: 'Invalid username and/or password',
    });
  });

  test('SOAP_FAULT_002: unknown account gives a Server fault naming the account', async ({
    soap,
  }) => {
    // Ask for an account that doesn't exist and check the fault names that account
    await expect(soap.getAccount(1)).rejects.toMatchObject({
      name: 'SoapFaultError',
      faultCode: 'Server',
      faultString: 'Could not find account #1',
      httpStatus: 500,
    } satisfies Partial<SoapFaultError>);
  });

  test('SOAP_FAULT_003: a non-numeric id gives a Client fault', async ({ soap }) => {
    // Ask for an account using letters instead of a number
    const { parsed } = await soap.invoke('getAccount', { accountId: 'abc' });

    // Check SOAP blames the request (a "Client" fault) and says it is not a number
    expect(parsed.fault?.faultCode).toBe('Client');
    expect(parsed.fault?.faultString).toContain('Not a number: abc');
  });

  test('SOAP_FAULT_004: unqualified child elements give a Client fault', async ({ soap }) => {
    // Same call, but <accountId> is outside the service namespace
    // Build a request by hand with <accountId> outside the ParaBank namespace
    const xml =
      `<soapenv:Envelope xmlns:soapenv="${SOAP_ENV_NS}" xmlns:ser="${PARABANK_NS}">` +
      `<soapenv:Body><ser:getAccount><accountId>1</accountId></ser:getAccount></soapenv:Body>` +
      `</soapenv:Envelope>`;

    // Send it
    const response = await soap.postXml(xml);
    const body = await response.text();

    // Check it is rejected as a "Client" fault for an unexpected element
    expect(response.status()).toBe(500);
    expect(body).toContain('<faultcode>soap:Client</faultcode>');
    expect(body).toContain('unexpected element');
  });

  test('SOAP_FAULT_005: malformed XML gives a Client fault, not a crash', async ({ soap }) => {
    // Build a request by hand with broken XML (a tag that is never closed)
    const xml =
      `<soapenv:Envelope xmlns:soapenv="${SOAP_ENV_NS}"><soapenv:Body>` +
      `<getAccount xmlns="${PARABANK_NS}"><accountId>1</getAccount>` + // <accountId> never closed
      `</soapenv:Body></soapenv:Envelope>`;

    // Send it
    const response = await soap.postXml(xml);
    const body = await response.text();

    // Check it is rejected as a "Client" fault rather than crashing the server
    expect(response.status()).toBe(500);
    expect(body).toContain('<faultcode>soap:Client</faultcode>');
  });

  test('SOAP_FAULT_006: an unknown operation is rejected as a fault', async ({ soap }) => {
    // Call an operation that doesn't exist
    const { response, parsed } = await soap.invoke('closeAllAccounts', { customerId: 1 });

    // Check it is rejected with a fault
    expect(response.status()).toBe(500);
    expect(parsed.fault).toBeDefined();
  });
});
