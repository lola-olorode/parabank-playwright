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
      // Check we are on the Accounts Overview page
      await expect(overview.title).toHaveText('Accounts Overview');
      // Check there is only one account, the one every new customer gets
      await expect(overview.accountRows).toHaveCount(1);
      // Check that account shows the right balance
      await expect(overview.accountRow(primaryAccount.id)).toContainText(
        formatCurrency(primaryAccount.balance),
      );
      // Check the total at the bottom matches that balance
      expect(await overview.total()).toBe(primaryAccount.balance);
    });

    await test.step('ACCT_002: Open a SAVINGS account funded from the primary account', async () => {
      // Click "Open New Account" in the menu and check the page opens
      await overview.menu.openNewAccount.click();
      await expect(openAccount.title).toHaveText('Open New Account');

      // Choose SAVINGS, choose the account to fund it from, and submit
      newAccountId = await openAccount.openAccount('SAVINGS', primaryAccount.id);

      // Check the confirmation message and that a new account number was given
      await expect(openAccount.title).toHaveText('Account Opened!');
      await expect(openAccount.result).toContainText('Congratulations, your account is now open.');
      expect(newAccountId).toBeGreaterThan(0);
    });

    await test.step('ACCT_003: Overview shows both accounts and an unchanged total', async () => {
      // Go back to the Accounts Overview page and wait for the accounts to load
      await openAccount.menu.accountsOverview.click();
      await overview.waitForAccounts();

      // Check there are now two accounts
      await expect(overview.accountRows).toHaveCount(2);
      // The opening deposit is server configuration, so take it from the API
      openingDeposit = (await rest.getAccount(newAccountId)).balance;
      expect(openingDeposit).toBeGreaterThan(0);
      // Check the new account holds the opening deposit
      expect(await overview.balanceOf(newAccountId)).toBe(openingDeposit);
      // Check the same amount left the first account
      expect(toCents(await overview.balanceOf(primaryAccount.id))).toBe(
        toCents(primaryAccount.balance - openingDeposit),
      );
      // Money moved between the customer's own accounts, so the total is the same
      expect(await overview.total()).toBe(primaryAccount.balance);
    });

    await test.step('ACCT_004: The new account matches what the API reports', async () => {
      // Ask the API for the new account and check it is a SAVINGS account owned by this customer
      const account = await rest.getAccount(newAccountId);
      expect(account).toMatchObject({ customerId: customer.id, type: 'SAVINGS' });
    });

    await test.step('ACCT_005: Account activity shows details and the opening deposit', async () => {
      // Click the new account's number to open its activity page
      await overview.accountLink(newAccountId).click();

      // Check the account number, type and balance shown
      await expect(activity.accountId).toHaveText(String(newAccountId));
      await expect(activity.accountType).toHaveText('SAVINGS');
      await expect(activity.balance).toHaveText(formatCurrency(openingDeposit));
      // Check there is exactly one transaction: the opening deposit coming in
      await expect(activity.transactionRows).toHaveCount(1);
      await expect(activity.transaction('Funds Transfer Received')).toContainText(
        formatCurrency(openingDeposit),
      );
    });
  },
);
