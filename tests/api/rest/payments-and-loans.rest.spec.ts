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
      // Get a test payee (a utility company)
      const payee = getPayee('utility');

      // Pay the payee $42.10 from the customer's account
      const result = await rest.billPay(primaryAccount.id, 42.1, payee);

      // Check the receipt names the right payee, amount and account
      expect(result).toEqual({ payeeName: payee.name, amount: 42.1, accountId: primaryAccount.id });
      // Check $42.10 left the account
      expect(toCents((await rest.getAccount(primaryAccount.id)).balance)).toBe(
        toCents(primaryAccount.balance - 42.1),
      );
      // Check the payment is recorded as a bill payment to that payee
      expect(await rest.getTransactionsByAmount(primaryAccount.id, 42.1)).toEqual([
        expect.objectContaining({ type: 'Debit', description: `Bill Payment to ${payee.name}` }),
      ]);
    },
  );

  test('REST_PAY_002: bill pay without a payee body is rejected', async ({ rest, customer }) => {
    // Try to pay a bill without saying who the payee is
    const response = await rest.raw('POST', '/billpay', {
      params: { accountId: customer.primaryAccount.id, amount: 5 },
    });

    // Check it is refused as a bad request (a 4xx error, not a server crash)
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

    // Ask for a $300 loan with a $20 down payment
    const loan = await rest.requestLoan(owner.id, 300, 20, primaryAccount.id);

    // Check the loan is approved, a lender is named, and a loan account is created
    expect(loan.approved).toBe(true);
    expect(loan.loanProviderName).not.toBe('');
    expect(loan.accountId).not.toBeNull();

    // Check the loan account belongs to the customer and holds $300
    const loanAccount = await rest.getAccount(loan.accountId!);
    expect(loanAccount).toMatchObject({ customerId: owner.id, type: 'LOAN', balance: 300 });
    // The down payment comes out of the funding account
    expect(toCents((await rest.getAccount(primaryAccount.id)).balance)).toBe(
      toCents(primaryAccount.balance - 20),
    );
  });

  test('REST_LOAN_002: a loan far beyond available funds is denied', async ({ rest, customer }) => {
    const { customer: owner, primaryAccount } = customer;

    // Ask for a $1,000,000 loan with only a $10 down payment
    const loan = await rest.requestLoan(owner.id, 1_000_000, 10, primaryAccount.id);

    // Check the loan is denied with an "insufficient funds" reason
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

    // Ask for a small loan with a down payment bigger than the account balance
    const loan = await rest.requestLoan(
      owner.id,
      100,
      primaryAccount.balance + 1000,
      primaryAccount.id,
    );

    // Check the loan is denied because the down payment can't be covered
    expect(loan.approved).toBe(false);
    expect(loan.message).toBe('error.insufficient.funds.for.down.payment');
  });
});
