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
      // Ask the API for the new customer's accounts
      const accounts = await rest.getAccounts(customer.customer.id);

      // Check there is exactly one, a CHECKING account owned by this customer, with money in it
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
    // Fetch the account by its ID and check it matches the one from the customer's account list
    expect(await rest.getAccount(primaryAccount.id)).toEqual(primaryAccount);
  });

  for (const type of ['CHECKING', 'SAVINGS'] as const) {
    test(`REST_ACCT_003: opening a ${type} account moves its opening deposit from the funding account`, async ({
      rest,
      customer,
    }) => {
      const { customer: owner, primaryAccount } = customer;

      // Open a new account of this type, funded from the first account
      const opened = await rest.createAccount(owner.id, type, primaryAccount.id);

      // Check the new account has the right owner and type, and is a different account
      expect(opened).toMatchObject({ customerId: owner.id, type });
      expect(opened.id).not.toBe(primaryAccount.id);

      // Check the customer's account list now includes both accounts
      const accounts = await rest.getAccounts(owner.id);
      expect(accounts.map((a) => a.id)).toEqual(
        expect.arrayContaining([primaryAccount.id, opened.id]),
      );

      // The deposit amount is server configuration (it has changed mid-run on
      // the public demo), so check money is conserved rather than a fixed sum
      // Fetch both accounts again to compare their balances
      const funded = await rest.getAccount(opened.id);
      const source = await rest.getAccount(primaryAccount.id);
      // Check the new account got money, and exactly that much left the first account
      expect(funded.balance).toBeGreaterThan(0);
      expect(toCents(source.balance)).toBe(toCents(primaryAccount.balance - funded.balance));
      // Check the new account's only transaction is that opening deposit coming in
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
    // Ask for an account ID that doesn't exist
    const response = await rest.raw('GET', '/accounts/1');

    // Check it is refused with a clear message
    expect(response.status()).toBe(400);
    expect(await response.text()).toBe('Could not find account #1');
  });

  test('REST_ACCT_005: accounts list for an unknown customer is rejected', async ({ rest }) => {
    // Ask for the accounts of a customer that doesn't exist
    const response = await rest.raw('GET', '/customers/1/accounts');

    // Check it is refused
    expect(response.status()).toBe(400);
  });
});
