/**
 * REST: bill pay and loan requests.
 */

import { test, expect } from '../../../shared/fixtures';
import { getPayee } from '../../../dataloader/customer-factory';
import { toCents } from '../../../shared/utils/money';

test.describe('REST bill pay', { tag: '@rest' }, () => {
  test(
    'REST_PAY_001: paying a bill debits the account and names the payee',
    {
      tag: '@smoke',
    },
    async ({ rest, customer }) => {
      const { primaryAccount } = customer;
      const payee = getPayee('utility');

      const result = await rest.billPay(primaryAccount.id, 42.1, payee);

      expect(result).toEqual({ payeeName: payee.name, amount: 42.1, accountId: primaryAccount.id });
      expect(toCents((await rest.getAccount(primaryAccount.id)).balance)).toBe(
        toCents(primaryAccount.balance - 42.1),
      );
      expect(await rest.getTransactionsByAmount(primaryAccount.id, 42.1)).toEqual([
        expect.objectContaining({ type: 'Debit', description: `Bill Payment to ${payee.name}` }),
      ]);
    },
  );

  test('REST_PAY_002: bill pay without a payee body is rejected', async ({ rest, customer }) => {
    const response = await rest.raw('POST', '/billpay', {
      params: { accountId: customer.primaryAccount.id, amount: 5 },
    });

    expect(response.status()).toBeGreaterThanOrEqual(400);
    expect(response.status()).toBeLessThan(500);
  });
});

test.describe('REST loans', { tag: '@rest' }, () => {
  test('REST_LOAN_001: an affordable loan is approved and opens a LOAN account', async ({
    rest,
    customer,
  }) => {
    const { customer: owner, primaryAccount } = customer;

    const loan = await rest.requestLoan(owner.id, 300, 20, primaryAccount.id);

    expect(loan.approved).toBe(true);
    expect(loan.loanProviderName).not.toBe('');
    expect(loan.accountId).not.toBeNull();

    const loanAccount = await rest.getAccount(loan.accountId!);
    expect(loanAccount).toMatchObject({ customerId: owner.id, type: 'LOAN', balance: 300 });
    // The down payment comes out of the funding account
    expect(toCents((await rest.getAccount(primaryAccount.id)).balance)).toBe(
      toCents(primaryAccount.balance - 20),
    );
  });

  test('REST_LOAN_002: a loan far beyond available funds is denied', async ({ rest, customer }) => {
    const { customer: owner, primaryAccount } = customer;

    const loan = await rest.requestLoan(owner.id, 1_000_000, 10, primaryAccount.id);

    expect(loan).toMatchObject({ approved: false, accountId: null });
    expect(loan.message).toMatch(/^error\.insufficient\./);
    // A denied loan opens nothing and takes nothing
    expect(await rest.getAccounts(owner.id)).toHaveLength(1);
    expect(toCents((await rest.getAccount(primaryAccount.id)).balance)).toBe(
      toCents(primaryAccount.balance),
    );
  });

  test('REST_LOAN_003: a down payment larger than the balance is denied', async ({
    rest,
    customer,
  }) => {
    const { customer: owner, primaryAccount } = customer;

    const loan = await rest.requestLoan(
      owner.id,
      100,
      primaryAccount.balance + 1000,
      primaryAccount.id,
    );

    expect(loan.approved).toBe(false);
    expect(loan.message).toBe('error.insufficient.funds.for.down.payment');
  });
});
