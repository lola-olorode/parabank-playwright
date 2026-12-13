/**
 * SOAP: customer, account and money-movement operations.
 */

import { test, expect } from '../../../shared/fixtures';
import { toCents } from '../../../shared/utils/money';

test.describe('SOAP banking operations', { tag: '@soap' }, () => {
  test(
    'SOAP_CUST_001: login returns the registered customer',
    { tag: '@smoke' },
    async ({ soap, customer }) => {
      const { profile } = customer;

      // Log in over SOAP with the customer's username and password
      const loggedIn = await soap.login(profile.username, profile.password);

      // Check the right customer comes back
      expect(loggedIn).toEqual(customer.customer);
    },
  );

  test('SOAP_CUST_002: getCustomer returns the same customer', async ({ soap, customer }) => {
    // Fetch the customer by ID over SOAP and check it is the same customer
    expect(await soap.getCustomer(customer.customer.id)).toEqual(customer.customer);
  });

  test('SOAP_ACCT_001: getAccounts lists the primary CHECKING account', async ({
    soap,
    customer,
  }) => {
    // Ask SOAP for the new customer's accounts
    const accounts = await soap.getAccounts(customer.customer.id);

    // Check the only account is the CHECKING account every new customer gets
    expect(accounts).toEqual([customer.primaryAccount]);
  });

  test('SOAP_ACCT_002: createAccount opens a funded SAVINGS account', async ({
    soap,
    customer,
  }) => {
    const { customer: owner, primaryAccount } = customer;

    // Open a SAVINGS account over SOAP, funded from the first account
    const opened = await soap.createAccount(owner.id, 'SAVINGS', primaryAccount.id);

    // Check it has the right owner and type
    expect(opened).toMatchObject({ customerId: owner.id, type: 'SAVINGS' });
    // Check the new account got money, and exactly that much left the first account
    const funded = await soap.getAccount(opened.id);
    expect(funded.balance).toBeGreaterThan(0);
    expect(toCents((await soap.getAccount(primaryAccount.id)).balance)).toBe(
      toCents(primaryAccount.balance - funded.balance),
    );
    // Check the customer now has two accounts
    expect(await soap.getAccounts(owner.id)).toHaveLength(2);
  });

  test(
    'SOAP_TXN_001: transfer, deposit and withdraw update balances and history',
    {
      tag: '@smoke',
    },
    async ({ soap, customer }) => {
      const { customer: owner, primaryAccount } = customer;
      // Open a second (SAVINGS) account
      const savings = await soap.openAccount(owner.id, 'SAVINGS', primaryAccount.id);

      // Transfer $30 into it and check the transfer is confirmed
      expect(await soap.transfer(primaryAccount.id, savings.id, 30)).toBe(
        `Successfully transferred $30 from account #${primaryAccount.id} to account #${savings.id}`,
      );
      // Deposit $7.25 and check it is confirmed
      expect(await soap.deposit(savings.id, 7.25)).toBe(
        `Successfully deposited $7.25 to account #${savings.id}`,
      );
      // Withdraw $2.25 and check it is confirmed
      expect(await soap.withdraw(savings.id, 2.25)).toBe(
        `Successfully withdrew $2.25 from account #${savings.id}`,
      );

      // Check the balance reflects all three
      expect(toCents((await soap.getAccount(savings.id)).balance)).toBe(
        toCents(savings.balance + 30 + 7.25 - 2.25),
      );
      // Check the history lists the opening deposit, transfer, deposit and withdrawal, in order
      const history = await soap.getTransactions(savings.id);
      expect(history.map((t) => [t.type, t.amount])).toEqual([
        ['Credit', savings.balance],
        ['Credit', 30],
        ['Credit', 7.25],
        ['Debit', 2.25],
      ]);
    },
  );

  test('SOAP_LOAN_001: requestLoan approves an affordable loan', async ({ soap, customer }) => {
    const { customer: owner, primaryAccount } = customer;

    // Ask for a $250 loan with a $25 down payment
    const loan = await soap.requestLoan(owner.id, 250, 25, primaryAccount.id);

    // Check it is approved and a LOAN account was created for this customer
    expect(loan.approved).toBe(true);
    const loanAccount = await soap.getAccount(loan.accountId!);
    expect(loanAccount).toMatchObject({ type: 'LOAN', customerId: owner.id });
  });

  test('SOAP_LOAN_002: requestLoan denies an unaffordable loan', async ({ soap, customer }) => {
    const { customer: owner, primaryAccount } = customer;

    // Ask for a $5,000,000 loan with only a $1 down payment
    const loan = await soap.requestLoan(owner.id, 5_000_000, 1, primaryAccount.id);

    // Check it is denied and no loan account was created
    expect(loan.approved).toBe(false);
    expect(loan.accountId).toBeNull();
  });
});
