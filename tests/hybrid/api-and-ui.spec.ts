/**
 * Hybrid tests: change state through one channel, verify it in another.
 *
 * This is where the three interfaces meet. A REST or SOAP change must show
 * up in the browser, and a browser action must be visible to both web
 * services, because all three are views of the same bank.
 */

import { getPayee } from '../../dataloader/customer-factory';
import { test, expect } from '../../shared/fixtures';
import { getAppConfig } from '../../src/api/app-config';
import { formatCurrency, toCents } from '../../shared/utils/money';
import { AccountActivityPage } from '../../src/pages/account-activity.page';
import { AccountsOverviewPage } from '../../src/pages/accounts-overview.page';
import { BillPayPage } from '../../src/pages/bill-pay.page';
import { TransferFundsPage } from '../../src/pages/transfer-funds.page';

test.describe('API and UI agree', { tag: ['@hybrid', '@regression'] }, () => {
  test('HYBRID_001: accounts and deposits made over REST appear in the browser', async ({
    page,
    rest,
    signedInCustomer,
  }) => {
    const { customer, primaryAccount } = signedInCustomer;
    const overview = new AccountsOverviewPage(page);
    const activity = new AccountActivityPage(page);

    // Over the API: open a second CHECKING account and deposit $250 into it
    const checking = await rest.openAccount(customer.id, 'CHECKING', primaryAccount.id);
    await rest.deposit(checking.id, 250);

    // In the browser: open Accounts Overview and wait for the accounts to load
    await overview.load();
    await overview.waitForAccounts();
    // Check the new account is listed with the deposit added to its balance
    await expect(overview.accountRows).toHaveCount(2);
    expect(toCents(await overview.balanceOf(checking.id))).toBe(toCents(checking.balance + 250));

    // Click the new account to open its activity page
    await overview.accountLink(checking.id).click();
    // Check it is a CHECKING account and the $250 deposit is listed
    await expect(activity.accountType).toHaveText('CHECKING');
    await expect(activity.transaction('Deposit via Web Service')).toContainText('$250.00');
  });

  test('HYBRID_002: a transfer made over SOAP appears in the browser', async ({
    page,
    rest,
    soap,
    signedInCustomer,
  }) => {
    const { customer, primaryAccount } = signedInCustomer;
    // Over the API: open a second (SAVINGS) account
    const savings = await rest.openAccount(customer.id, 'SAVINGS', primaryAccount.id);

    // Over SOAP: transfer $12.34 into it
    await soap.transfer(primaryAccount.id, savings.id, 12.34);

    // In the browser: open the savings account's activity page
    const activity = new AccountActivityPage(page);
    await activity.loadFor(savings.id);
    // Check the balance went up and the transfer is listed once
    await expect(activity.balance).toHaveText(formatCurrency(savings.balance + 12.34));
    await expect(
      activity.transaction('Funds Transfer Received').filter({ hasText: '$12.34' }),
    ).toHaveCount(1);
  });

  test(
    'HYBRID_003: a transfer made in the browser is visible over REST and SOAP',
    {
      tag: '@smoke',
    },
    async ({ page, rest, soap, signedInCustomer }) => {
      const { customer, primaryAccount } = signedInCustomer;
      // Over the API: open a second (SAVINGS) account
      const savings = await rest.openAccount(customer.id, 'SAVINGS', primaryAccount.id);
      const transfer = new TransferFundsPage(page);

      // In the browser: open Transfer Funds, move $48.75 into savings, and check it completes
      await transfer.load();
      await transfer.transfer('48.75', primaryAccount.id, savings.id);
      await expect(transfer.title).toHaveText('Transfer Complete!');

      // Ask REST and SOAP for the savings account at the same time
      const [viaRest, viaSoap] = await Promise.all([
        rest.getAccount(savings.id),
        soap.getAccount(savings.id),
      ]);
      // Check both give the same answer, with the $48.75 added
      expect(viaRest).toEqual(viaSoap);
      expect(toCents(viaRest.balance)).toBe(toCents(savings.balance + 48.75));

      // Check the newest transaction in the SOAP history is this transfer coming in
      const soapHistory = await soap.getTransactions(savings.id);
      expect(soapHistory.at(-1)).toMatchObject({
        type: 'Credit',
        amount: 48.75,
        description: 'Funds Transfer Received',
      });
    },
  );

  test(
    'HYBRID_004: a bill paid in the browser is debited and recorded',
    { tag: '@known_defect' },
    async ({ page, rest, signedInCustomer }) => {
      // Expected to fail only where it has been seen: SOAP mode. (In REST-JSON
      // mode, seen 13 Dec 2026, the payment goes through correctly.) In any
      // other mode this runs as a normal test, so we learn instead of guessing.
      const { accessMode } = getAppConfig();
      test.fail(
        accessMode === 'soap',
        'DEF-007: in SOAP access mode the UI confirms bill payments that never debit',
      );
      const { primaryAccount } = signedInCustomer;
      const payee = getPayee('utility');
      const billPay = new BillPayPage(page);

      // In the browser: open Bill Pay, fill in the payee, pay $64.20, and check it says complete
      await billPay.load();
      await billPay.fillPayee(payee);
      await billPay.pay('64.20', primaryAccount.id);
      await expect(billPay.title).toHaveText('Bill Payment Complete');

      // Over the API: check $64.20 really left the account
      expect(toCents((await rest.getAccount(primaryAccount.id)).balance)).toBe(
        toCents(primaryAccount.balance - 64.2),
      );
      // In the browser: check the payment is listed on the account's activity page
      const activity = new AccountActivityPage(page);
      await activity.loadFor(primaryAccount.id);
      await expect(activity.transaction(`Bill Payment to ${payee.name}`)).toContainText('$64.20');
    },
  );
});
