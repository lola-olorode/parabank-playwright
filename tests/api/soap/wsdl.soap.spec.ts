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
// Every operation the SOAP service is expected to offer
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
    // Before each test: download the WSDL (the service's description of itself)
    const response = await soap.getWsdl();
    // Check it downloads and is XML
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toMatch(/xml/);
    // Keep its text for the test to read
    wsdl = await response.text();
  });

  test(
    'SOAP_WSDL_001: WSDL is served and declares the ParaBank namespace',
    {
      tag: '@smoke',
    },
    async () => {
      // Check it is a WSDL document for ParaBank's namespace
      expect(wsdl).toContain('<wsdl:definitions');
      expect(wsdl).toContain(`targetNamespace="${PARABANK_NS}"`);
    },
  );

  test('SOAP_WSDL_002: every core operation is published', async () => {
    // List every operation named in the WSDL
    const published = [...wsdl.matchAll(/<wsdl:operation name="([^"]+)"/g)].map((m) => m[1]);

    // Go through the expected operations one at a time
    for (const operation of CORE_OPERATIONS) {
      // Check this operation is listed (keeps going if one is missing, to report them all)
      expect.soft(published, `operation ${operation}`).toContain(operation);
    }
  });

  test('SOAP_WSDL_003: binding is document/literal over SOAP 1.1 HTTP', async () => {
    // Read the WSDL as XML and find its SOAP binding
    const doc = new XMLParser({ ignoreAttributes: false, removeNSPrefix: true }).parse(wsdl);
    const binding = doc.definitions.binding;
    const soapBinding = binding.binding;

    // Check it uses document style, over HTTP, with literal encoding
    expect(soapBinding['@_style']).toBe('document');
    expect(soapBinding['@_transport']).toBe('http://schemas.xmlsoap.org/soap/http');
    expect(wsdl).toContain('use="literal"');
  });

  test('SOAP_WSDL_004: service address points at this environment', async () => {
    // Read the address the WSDL says the service lives at
    const address = /<soap:address location="([^"]+)"/.exec(wsdl)?.[1];
    // Work out the address we expect for the server under test
    const expectedPath = new URL(getEnvironment().soapUrl).pathname;

    // Check an address is given and its path matches
    expect(address).toBeDefined();
    expect(new URL(address!).pathname).toBe(expectedPath);
  });
});
