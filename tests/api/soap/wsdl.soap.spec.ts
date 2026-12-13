/**
 * SOAP: the WSDL contract.
 *
 * Consumers generate clients from the WSDL, so a renamed or dropped
 * operation breaks them before any business logic runs. These checks pin
 * the published contract: operations, namespace, binding style and address.
 */

import { XMLParser } from 'fast-xml-parser';
import { test, expect } from '../../../shared/fixtures';
import { getEnvironment } from '../../../shared/environments';
import { PARABANK_NS } from '../../../src/api/soap-client';

/** The operations this suite (and the REST parity tests) depend on */
const CORE_OPERATIONS = [
  'login',
  'getCustomer',
  'updateCustomer',
  'getAccounts',
  'getAccount',
  'createAccount',
  'transfer',
  'deposit',
  'withdraw',
  'billPay',
  'requestLoan',
  'getTransactions',
  'getTransaction',
  'getTransactionsByAmount',
  'getTransactionsByToFromDate',
];

test.describe('SOAP WSDL contract', { tag: '@soap' }, () => {
  let wsdl: string;

  test.beforeEach(async ({ soap }) => {
    const response = await soap.getWsdl();
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toMatch(/xml/);
    wsdl = await response.text();
  });

  test(
    'SOAP_WSDL_001: WSDL is served and declares the ParaBank namespace',
    {
      tag: '@smoke',
    },
    async () => {
      expect(wsdl).toContain('<wsdl:definitions');
      expect(wsdl).toContain(`targetNamespace="${PARABANK_NS}"`);
    },
  );

  test('SOAP_WSDL_002: every core operation is published', async () => {
    const published = [...wsdl.matchAll(/<wsdl:operation name="([^"]+)"/g)].map((m) => m[1]);

    for (const operation of CORE_OPERATIONS) {
      expect.soft(published, `operation ${operation}`).toContain(operation);
    }
  });

  test('SOAP_WSDL_003: binding is document/literal over SOAP 1.1 HTTP', async () => {
    const doc = new XMLParser({ ignoreAttributes: false, removeNSPrefix: true }).parse(wsdl);
    const binding = doc.definitions.binding;
    const soapBinding = binding.binding;

    expect(soapBinding['@_style']).toBe('document');
    expect(soapBinding['@_transport']).toBe('http://schemas.xmlsoap.org/soap/http');
    expect(wsdl).toContain('use="literal"');
  });

  test('SOAP_WSDL_004: service address points at this environment', async () => {
    const address = /<soap:address location="([^"]+)"/.exec(wsdl)?.[1];
    const expectedPath = new URL(getEnvironment().soapUrl).pathname;

    expect(address).toBeDefined();
    expect(new URL(address!).pathname).toBe(expectedPath);
  });
});
