/**
 * REST / SOAP parity.
 *
 * ParaBank exposes one bank through two protocols. A consumer on either
 * should see the same data, and a change made through one should be
 * visible through the other. These tests catch the two drifting apart,
 * e.g. a field mapped differently or a cache in front of only one.
 */

import { test, expect } from '../../shared/fixtures';

test.describe('REST and SOAP parity', { tag: ['@rest', '@soap', '@parity'] }, () => {
  test('PARITY_001: customer looks the same over both protocols', async ({
    rest,
    soap,
    customer,
  }) => {
    const id = customer.customer.id;
    expect(await soap.getCustomer(id)).toEqual(await rest.getCustomer(id));
  });

  test(
    'PARITY_002: account opened over SOAP is listed over REST',
    { tag: '@smoke' },
    async ({ rest, soap, customer }) => {
      const { customer: owner, primaryAccount } = customer;

      const opened = await soap.createAccount(owner.id, 'CHECKING', primaryAccount.id);

      const overRest = await rest.getAccounts(owner.id);
      const overSoap = await soap.getAccounts(owner.id);
      expect(overRest).toEqual(overSoap);
      expect(overRest.map((a) => a.id)).toContain(opened.id);
    },
  );

  test('PARITY_003: transfer made over REST appears in SOAP transaction history', async ({
    rest,
    soap,
    customer,
  }) => {
    const { customer: owner, primaryAccount } = customer;
    const target = await rest.createAccount(owner.id, 'SAVINGS', primaryAccount.id);

    await rest.transfer(primaryAccount.id, target.id, 19.99);

    const viaSoap = await soap.getTransactions(target.id);
    const viaRest = await rest.getTransactions(target.id);
    expect(viaSoap).toEqual(viaRest);
    expect(viaSoap.at(-1)).toMatchObject({ type: 'Credit', amount: 19.99 });
  });
});
