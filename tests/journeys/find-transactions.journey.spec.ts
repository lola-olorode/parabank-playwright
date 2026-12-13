/**
 * Find transactions journey.
 *
 * History is seeded over REST first (a deposit of a distinctive amount), so
 * each search has a known, single answer to find.
 */

import { test, expect } from '../../shared/fixtures';
import { dateWindowAroundToday } from '../../shared/utils/dates';
import { FindTransactionsPage } from '../../src/pages/find-transactions.page';

test(
  'Find transactions journey',
  { tag: ['@regression'] },
  async ({ page, rest, signedInCustomer }) => {
    const { primaryAccount } = signedInCustomer;
    // Before the test: deposit an unusual amount over the API, so there is one transaction to find
    await rest.deposit(primaryAccount.id, 73.19);
    const [deposit] = await rest.getTransactionsByAmount(primaryAccount.id, 73.19);
    const find = new FindTransactionsPage(page);

    await test.step('FIND_001: Search by amount finds the seeded deposit', async () => {
      // Open the Find Transactions page and choose the account to search
      await find.load();
      await expect(find.title).toHaveText('Find Transactions');
      await find.selectAccount(primaryAccount.id);

      // Enter the amount and click its "Find Transactions" button
      await find.findByAmount('73.19');

      // Check exactly one result comes back, and it is the deposit
      await expect(find.title).toHaveText('Transaction Results');
      await expect(find.resultRows).toHaveCount(1);
      await expect(find.resultRow('Deposit via Web Service')).toContainText('$73.19');
    });

    await test.step('FIND_002: Search by transaction id finds the same deposit', async () => {
      // Open the page again and choose the account
      await find.load();
      await find.selectAccount(primaryAccount.id);

      // Enter the deposit's transaction ID and search
      await find.findById(String(deposit.id));

      // Check the same deposit is found
      await expect(find.resultRows).toHaveCount(1);
      await expect(find.resultRow('Deposit via Web Service')).toContainText('$73.19');
    });

    await test.step('FIND_003: Search by date range finds all of today’s activity', async () => {
      // Work out a date range from yesterday to tomorrow
      const { from, to } = dateWindowAroundToday();
      // Open the page again and choose the account
      await find.load();
      await find.selectAccount(primaryAccount.id);

      // Enter the from and to dates and search
      await find.findByDateRange(from, to);

      // A new customer's starting balance is not a transaction: only the deposit
      await expect(find.resultRows).toHaveCount(1);
      await expect(find.resultRow('Deposit via Web Service')).toBeVisible();
    });

    await test.step('FIND_004: An invalid transaction id is flagged, not searched', async () => {
      // Open the page again and choose the account
      await find.load();
      await find.selectAccount(primaryAccount.id);

      // Type letters instead of a number as the transaction ID and search
      await find.findById('abc');

      // Check an error appears under the field and no search results are shown
      await expect(find.transactionIdError).toBeVisible();
      await expect(find.transactionIdError).not.toBeEmpty();
      await expect(find.results).toBeHidden();
    });
  },
);
