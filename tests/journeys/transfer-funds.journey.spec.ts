/**
 * Transfer funds journey: move money between the customer's own accounts
 * and see it reflected on the overview and in both accounts' activity.
 *
 * The second account is opened over REST in setup: opening accounts has
 * its own journey, so here it's just a precondition.
 */

import { test, expect } from '../../shared/fixtures';
import { toCents } from '../../shared/utils/money';
import { AccountActivityPage } from '../../src/pages/account-activity.page';
import { AccountsOverviewPage } from '../../src/pages/accounts-overview.page';
import { TransferFundsPage } from '../../src/pages/transfer-funds.page';

test(
  'Transfer funds journey',
  { tag: ['@smoke', '@critical_path'] },
  async ({ page, rest, signedInCustomer }) => {
    const { customer, primaryAccount } = signedInCustomer;
    // Before the test: open a second account over the API, so there is somewhere to transfer to
    const savings = await rest.openAccount(customer.id, 'SAVINGS', primaryAccount.id);
    const checkingBefore = primaryAccount.balance - savings.balance;

    const transfer = new TransferFundsPage(page);
    const overview = new AccountsOverviewPage(page);
    const activity = new AccountActivityPage(page);

    await test.step('XFER_001: Transfer page offers both accounts', async () => {
      // Open the Transfer Funds page
      await transfer.load();

      // Check the page opened and both accounts are in the "From account" list
      await expect(transfer.title).toHaveText('Transfer Funds');
      await expect(transfer.fromAccount.locator('option')).toHaveText(
        [String(primaryAccount.id), String(savings.id)],
        { useInnerText: true },
      );
    });

    await test.step('XFER_002: A transfer completes and confirms the details', async () => {
      // Enter the amount, choose the from and to accounts, and click "Transfer"
      await transfer.transfer('35.50', primaryAccount.id, savings.id);

      // Check the confirmation shows the right amount and accounts
      await expect(transfer.title).toHaveText('Transfer Complete!');
      await expect(transfer.amountResult).toHaveText('$35.50');
      await expect(transfer.fromAccountResult).toHaveText(String(primaryAccount.id));
      await expect(transfer.toAccountResult).toHaveText(String(savings.id));
    });

    await test.step('XFER_003: Overview shows the new balances', async () => {
      // Go to the Accounts Overview page and wait for the accounts to load
      await transfer.menu.accountsOverview.click();
      await overview.waitForAccounts();

      // Check the money left the first account and arrived in the second
      expect(toCents(await overview.balanceOf(primaryAccount.id))).toBe(
        toCents(checkingBefore - 35.5),
      );
      expect(toCents(await overview.balanceOf(savings.id))).toBe(toCents(savings.balance + 35.5));
    });

    await test.step('XFER_004: Both accounts record their side of the transfer', async () => {
      // Open the first account's activity page
      await activity.loadFor(primaryAccount.id);
      // Opening the savings account is also a 'Funds Transfer Sent', so match the amount too
      await expect(
        activity.transaction('Funds Transfer Sent').filter({ hasText: '$35.50' }),
      ).toHaveCount(1);

      // Open the second account's activity page and check the money coming in is listed
      await activity.loadFor(savings.id);
      await expect(
        activity.transaction('Funds Transfer Received').filter({ hasText: '$35.50' }),
      ).toHaveCount(1);
    });

    await test.step('XFER_005: The API agrees with what the UI showed', async () => {
      // Ask the API for the second account and check its balance matches the page
      expect(toCents((await rest.getAccount(savings.id)).balance)).toBe(
        toCents(savings.balance + 35.5),
      );
    });
  },
);
