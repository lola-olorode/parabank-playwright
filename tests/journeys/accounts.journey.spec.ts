/**
 * Accounts journey: see accounts, open a new one, drill into its activity.
 */

import { test, expect } from '../../shared/fixtures';
import { formatCurrency, toCents } from '../../shared/utils/money';
import { AccountActivityPage } from '../../src/pages/account-activity.page';
import { AccountsOverviewPage } from '../../src/pages/accounts-overview.page';
import { OpenAccountPage } from '../../src/pages/open-account.page';

test(
  'Accounts journey',
  { tag: ['@smoke', '@regression'] },
  async ({ page, rest, signedInCustomer }) => {
    const { primaryAccount, customer } = signedInCustomer;
    const overview = new AccountsOverviewPage(page);
    const openAccount = new OpenAccountPage(page);
    const activity = new AccountActivityPage(page);
    let newAccountId = 0;
    let openingDeposit = 0;

    await test.step('ACCT_001: Overview lists the primary account with its balance', async () => {
      await expect(overview.title).toHaveText('Accounts Overview');
      await expect(overview.accountRows).toHaveCount(1);
      await expect(overview.accountRow(primaryAccount.id)).toContainText(
        formatCurrency(primaryAccount.balance),
      );
      expect(await overview.total()).toBe(primaryAccount.balance);
    });

    await test.step('ACCT_002: Open a SAVINGS account funded from the primary account', async () => {
      await overview.menu.openNewAccount.click();
      await expect(openAccount.title).toHaveText('Open New Account');

      newAccountId = await openAccount.openAccount('SAVINGS', primaryAccount.id);

      await expect(openAccount.title).toHaveText('Account Opened!');
      await expect(openAccount.result).toContainText('Congratulations, your account is now open.');
      expect(newAccountId).toBeGreaterThan(0);
    });

    await test.step('ACCT_003: Overview shows both accounts and an unchanged total', async () => {
      await openAccount.menu.accountsOverview.click();
      await overview.waitForAccounts();

      await expect(overview.accountRows).toHaveCount(2);
      // The opening deposit is server configuration, so take it from the API
      openingDeposit = (await rest.getAccount(newAccountId)).balance;
      expect(openingDeposit).toBeGreaterThan(0);
      expect(await overview.balanceOf(newAccountId)).toBe(openingDeposit);
      expect(toCents(await overview.balanceOf(primaryAccount.id))).toBe(
        toCents(primaryAccount.balance - openingDeposit),
      );
      // Money moved between the customer's own accounts, so the total is the same
      expect(await overview.total()).toBe(primaryAccount.balance);
    });

    await test.step('ACCT_004: The new account matches what the API reports', async () => {
      const account = await rest.getAccount(newAccountId);
      expect(account).toMatchObject({ customerId: customer.id, type: 'SAVINGS' });
    });

    await test.step('ACCT_005: Account activity shows details and the opening deposit', async () => {
      await overview.accountLink(newAccountId).click();

      await expect(activity.accountId).toHaveText(String(newAccountId));
      await expect(activity.accountType).toHaveText('SAVINGS');
      await expect(activity.balance).toHaveText(formatCurrency(openingDeposit));
      await expect(activity.transactionRows).toHaveCount(1);
      await expect(activity.transaction('Funds Transfer Received')).toContainText(
        formatCurrency(openingDeposit),
      );
    });
  },
);
