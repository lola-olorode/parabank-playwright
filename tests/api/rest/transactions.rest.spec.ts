/**
 * REST: money movement (transfer, deposit, withdraw) and the transaction
 * history each one leaves behind.
 *
 * Every test opens a second account for its fresh customer, so the
 * expected balances are exact: nothing else touches these accounts.
 */

import { test, expect } from '../../../shared/fixtures';
import { dateWindowAroundToday } from '../../../shared/utils/dates';
import { toCents } from '../../../shared/utils/money';

test.describe('REST transactions', { tag: '@rest' }, () => {
  test(
    'REST_TXN_001: transfer moves money between accounts and records both sides',
    {
      tag: '@smoke',
    },
    async ({ rest, customer }) => {
      const { customer: owner, primaryAccount } = customer;
      const savings = await rest.openAccount(owner.id, 'SAVINGS', primaryAccount.id);
      const before = await rest.getAccount(primaryAccount.id);

      const message = await rest.transfer(primaryAccount.id, savings.id, 25.75);
      expect(message).toBe(
        `Successfully transferred $25.75 from account #${primaryAccount.id} to account #${savings.id}`,
      );

      expect(toCents((await rest.getAccount(primaryAccount.id)).balance)).toBe(
        toCents(before.balance - 25.75),
      );
      expect(toCents((await rest.getAccount(savings.id)).balance)).toBe(
        toCents(savings.balance + 25.75),
      );

      const debits = await rest.getTransactionsByAmount(primaryAccount.id, 25.75);
      expect(debits).toEqual([
        expect.objectContaining({
          type: 'Debit',
          amount: 25.75,
          description: 'Funds Transfer Sent',
        }),
      ]);
      const credits = await rest.getTransactionsByAmount(savings.id, 25.75);
      expect(credits).toEqual([
        expect.objectContaining({
          type: 'Credit',
          amount: 25.75,
          description: 'Funds Transfer Received',
        }),
      ]);
    },
  );

  test('REST_TXN_002: deposit and withdraw adjust the balance and are recorded', async ({
    rest,
    customer,
  }) => {
    const { customer: owner, primaryAccount } = customer;
    const account = await rest.openAccount(owner.id, 'CHECKING', primaryAccount.id);
    const opening = account.balance;

    expect(await rest.deposit(account.id, 40.5)).toBe(
      `Successfully deposited $40.5 to account #${account.id}`,
    );
    expect(await rest.withdraw(account.id, 15)).toBe(
      `Successfully withdrew $15 from account #${account.id}`,
    );

    expect(toCents((await rest.getAccount(account.id)).balance)).toBe(toCents(opening + 40.5 - 15));

    const history = await rest.getTransactions(account.id);
    expect(history.map((t) => [t.type, t.amount, t.description])).toEqual([
      ['Credit', opening, 'Funds Transfer Received'],
      ['Credit', 40.5, 'Deposit via Web Service'],
      ['Debit', 15, 'Withdraw via Web Service'],
    ]);
  });

  test('REST_TXN_003: a transaction can be fetched by id', async ({ rest, customer }) => {
    // A new customer's starting balance is not a transaction, so make one
    await rest.deposit(customer.primaryAccount.id, 8.08);
    const [deposit] = await rest.getTransactions(customer.primaryAccount.id);

    const fetched = await rest.getTransaction(deposit.id);
    expect(fetched).toEqual(deposit);
    expect(fetched).toMatchObject({ amount: 8.08, description: 'Deposit via Web Service' });
  });

  test('REST_TXN_004: transactions can be searched by date range', async ({ rest, customer }) => {
    const { customer: owner, primaryAccount } = customer;
    const account = await rest.openAccount(owner.id, 'SAVINGS', primaryAccount.id);
    await rest.deposit(account.id, 12.34);
    const { from, to } = dateWindowAroundToday();

    const found = await rest.getTransactionsByDateRange(account.id, from, to);

    expect(found.map((t) => t.amount)).toEqual([account.balance, 12.34]);
  });

  test('REST_TXN_005: searching by an amount with no match returns an empty list', async ({
    rest,
    customer,
  }) => {
    expect(await rest.getTransactionsByAmount(customer.primaryAccount.id, 0.01)).toEqual([]);
  });

  test('REST_TXN_006: transfer from an unknown account is rejected', async ({ rest, customer }) => {
    const response = await rest.raw('POST', '/transfer', {
      params: { fromAccountId: 1, toAccountId: customer.primaryAccount.id, amount: 5 },
    });

    expect(response.status()).toBe(400);
    // Transfer names both ids it tried, unlike GET /accounts/{id}
    expect(await response.text()).toBe(
      `Could not find account number 1 and/or ${customer.primaryAccount.id}`,
    );
  });

  test('REST_TXN_007: unknown transaction id returns 400', async ({ rest }) => {
    const response = await rest.raw('GET', '/transactions/1');

    expect(response.status()).toBe(400);
  });
});
