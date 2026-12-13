/**
 * REST: accounts — listing, lookup and opening new accounts.
 */

import { test, expect } from '../../../shared/fixtures';
import { toCents } from '../../../shared/utils/money';

test.describe('REST accounts', { tag: '@rest' }, () => {
  test(
    'REST_ACCT_001: a new customer has one funded CHECKING account',
    { tag: '@smoke' },
    async ({ rest, customer }) => {
      const accounts = await rest.getAccounts(customer.customer.id);

      expect(accounts).toHaveLength(1);
      expect(accounts[0]).toMatchObject({ customerId: customer.customer.id, type: 'CHECKING' });
      expect(accounts[0].balance).toBeGreaterThan(0);
    },
  );

  test('REST_ACCT_002: get account by id matches the customer listing', async ({
    rest,
    customer,
  }) => {
    const { primaryAccount } = customer;
    expect(await rest.getAccount(primaryAccount.id)).toEqual(primaryAccount);
  });

  for (const type of ['CHECKING', 'SAVINGS'] as const) {
    test(`REST_ACCT_003: opening a ${type} account moves its opening deposit from the funding account`, async ({
      rest,
      customer,
    }) => {
      const { customer: owner, primaryAccount } = customer;

      const opened = await rest.createAccount(owner.id, type, primaryAccount.id);

      expect(opened).toMatchObject({ customerId: owner.id, type });
      expect(opened.id).not.toBe(primaryAccount.id);

      const accounts = await rest.getAccounts(owner.id);
      expect(accounts.map((a) => a.id)).toEqual(
        expect.arrayContaining([primaryAccount.id, opened.id]),
      );

      // The deposit amount is server configuration (it has changed mid-run on
      // the public demo), so check money is conserved rather than a fixed sum
      const funded = await rest.getAccount(opened.id);
      const source = await rest.getAccount(primaryAccount.id);
      expect(funded.balance).toBeGreaterThan(0);
      expect(toCents(source.balance)).toBe(toCents(primaryAccount.balance - funded.balance));
      expect(await rest.getTransactions(opened.id)).toEqual([
        expect.objectContaining({
          type: 'Credit',
          amount: funded.balance,
          description: 'Funds Transfer Received',
        }),
      ]);
    });
  }

  test('REST_ACCT_004: unknown account id returns 400 with a message', async ({ rest }) => {
    const response = await rest.raw('GET', '/accounts/1');

    expect(response.status()).toBe(400);
    expect(await response.text()).toBe('Could not find account #1');
  });

  test('REST_ACCT_005: accounts list for an unknown customer is rejected', async ({ rest }) => {
    const response = await rest.raw('GET', '/customers/1/accounts');

    expect(response.status()).toBe(400);
  });
});
