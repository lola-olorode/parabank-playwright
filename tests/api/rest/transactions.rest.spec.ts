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
      // Open a second (SAVINGS) account and note the first account's balance
      const savings = await rest.openAccount(owner.id, 'SAVINGS', primaryAccount.id);
      const before = await rest.getAccount(primaryAccount.id);

      // Transfer $25.75 from the first account to the savings account
      const message = await rest.transfer(primaryAccount.id, savings.id, 25.75);
      // Check the transfer is confirmed
      expect(message).toBe(
        `Successfully transferred $25.75 from account #${primaryAccount.id} to account #${savings.id}`,
      );

      // Check the money left one account and arrived in the other
      expect(toCents((await rest.getAccount(primaryAccount.id)).balance)).toBe(
        toCents(before.balance - 25.75),
      );
      expect(toCents((await rest.getAccount(savings.id)).balance)).toBe(
        toCents(savings.balance + 25.75),
      );

      // Check the first account records the money going out
      const debits = await rest.getTransactionsByAmount(primaryAccount.id, 25.75);
      expect(debits).toEqual([
        expect.objectContaining({
          type: 'Debit',
          amount: 25.75,
          description: 'Funds Transfer Sent',
        }),
      ]);
      // Check the savings account records the money coming in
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
    // Open a new CHECKING account and note its opening balance
    const account = await rest.openAccount(owner.id, 'CHECKING', primaryAccount.id);
    const opening = account.balance;

    // Deposit $40.50 and check it is confirmed
    expect(await rest.deposit(account.id, 40.5)).toBe(
      `Successfully deposited $40.5 to account #${account.id}`,
    );
    // Withdraw $15 and check it is confirmed
    expect(await rest.withdraw(account.id, 15)).toBe(
      `Successfully withdrew $15 from account #${account.id}`,
    );

    // Check the balance went up by $40.50 and down by $15
    expect(toCents((await rest.getAccount(account.id)).balance)).toBe(toCents(opening + 40.5 - 15));

    // Check the history lists the opening deposit, the deposit and the withdrawal, in order
    const history = await rest.getTransactions(account.id);
    expect(history.map((t) => [t.type, t.amount, t.description])).toEqual([
      ['Credit', opening, 'Funds Transfer Received'],
      ['Credit', 40.5, 'Deposit via Web Service'],
      ['Debit', 15, 'Withdraw via Web Service'],
    ]);
  });

  test('REST_TXN_003: a transaction can be fetched by id', async ({ rest, customer }) => {
    // A new customer's starting balance is not a transaction, so make one
    // Deposit $8.08 and get it from the account's history
    await rest.deposit(customer.primaryAccount.id, 8.08);
    const [deposit] = await rest.getTransactions(customer.primaryAccount.id);

    // Fetch that transaction by its ID and check it is the same deposit
    const fetched = await rest.getTransaction(deposit.id);
    expect(fetched).toEqual(deposit);
    expect(fetched).toMatchObject({ amount: 8.08, description: 'Deposit via Web Service' });
  });

  test('REST_TXN_004: transactions can be searched by date range', async ({ rest, customer }) => {
    const { customer: owner, primaryAccount } = customer;
    // Open a new SAVINGS account and deposit $12.34 into it
    const account = await rest.openAccount(owner.id, 'SAVINGS', primaryAccount.id);
    await rest.deposit(account.id, 12.34);
    // Work out a date range from yesterday to tomorrow
    const { from, to } = dateWindowAroundToday();

    // Search the account's transactions in that date range
    const found = await rest.getTransactionsByDateRange(account.id, from, to);

    // Check both of today's transactions are found: the opening deposit and the $12.34
    expect(found.map((t) => t.amount)).toEqual([account.balance, 12.34]);
  });

  test('REST_TXN_005: searching by an amount with no match returns an empty list', async ({
    rest,
    customer,
  }) => {
    // Search for an amount that was never used and check nothing is found
    expect(await rest.getTransactionsByAmount(customer.primaryAccount.id, 0.01)).toEqual([]);
  });

  test('REST_TXN_006: transfer from an unknown account is rejected', async ({ rest, customer }) => {
    // Try to transfer from an account that doesn't exist
    const response = await rest.raw('POST', '/transfer', {
      params: { fromAccountId: 1, toAccountId: customer.primaryAccount.id, amount: 5 },
    });

    // Check it is refused
    expect(response.status()).toBe(400);
    // Transfer names both ids it tried, unlike GET /accounts/{id}
    expect(await response.text()).toBe(
      `Could not find account number 1 and/or ${customer.primaryAccount.id}`,
    );
  });

  test('REST_TXN_007: unknown transaction id returns 400', async ({ rest }) => {
    // Ask for a transaction ID that doesn't exist
    const response = await rest.raw('GET', '/transactions/1');

    // Check it is refused
    expect(response.status()).toBe(400);
  });
});
