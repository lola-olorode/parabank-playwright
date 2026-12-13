/**
 * Known defects.
 *
 * Each test asserts the CORRECT behaviour and is marked test.fail(), because
 * ParaBank currently gets it wrong. The run stays green while the defect is
 * present; the day it is fixed, the test "unexpectedly passes" and the run
 * fails, prompting someone to remove the marker. So these double as a live
 * defect register: `pnpm test:defects` lists them with their status.
 *
 * Found while building this suite against the public demo (Dec 2026).
 */

import { test, expect } from '../../shared/fixtures';
import { customerUpdateParams } from '../../src/api/rest-client';

test.describe('Known defects', { tag: ['@known_defect', '@rest'] }, () => {
  test('DEF-001: transfer larger than the available balance should be refused', async ({
    rest,
    customer,
  }) => {
    // Mark this test as expected to fail while the bug is still there
    test.fail(true, 'DEF-001: ParaBank allows overdrafts on transfer; the source goes negative');
    const { customer: owner, primaryAccount } = customer;
    // Open a second account to transfer into
    const target = await rest.createAccount(owner.id, 'SAVINGS', primaryAccount.id);
    // Check how much money the first account has
    const available = (await rest.getAccount(primaryAccount.id)).balance;

    // Try to transfer $1,000 more than that
    const response = await rest.raw('POST', '/transfer', {
      params: {
        fromAccountId: primaryAccount.id,
        toAccountId: target.id,
        amount: available + 1000,
      },
    });

    // The transfer should be refused, and the account should never go below zero
    expect(response.status(), 'overdraft transfer should be rejected').toBe(400);
    expect((await rest.getAccount(primaryAccount.id)).balance).toBeGreaterThanOrEqual(0);
  });

  test('DEF-002: a negative deposit should be refused', async ({ rest, customer }) => {
    // Mark this test as expected to fail while the bug is still there
    test.fail(true, 'DEF-002: deposit accepts negative amounts, so it works as a withdrawal');
    const { primaryAccount } = customer;

    // Try to deposit minus $50
    const response = await rest.raw('POST', '/deposit', {
      params: { accountId: primaryAccount.id, amount: -50 },
    });

    // The deposit should be refused
    expect(response.status(), 'negative deposit should be rejected').toBe(400);
  });

  test('DEF-003: updating a profile should not reset the login without the current password', async ({
    rest,
    request,
    customer,
  }) => {
    // Mark this test as expected to fail while the bug is still there
    test.fail(
      true,
      'DEF-003: customers/update takes username/password as new values with no check of the ' +
        'current ones, so anyone who knows a customer id can take over that login',
    );
    const { customer: victim, profile } = customer;

    // A caller with no session and no knowledge of the password
    // Without logging in, send a profile update that sets a new password
    await request.post(`${rest.baseUrl}/customers/update/${victim.id}`, {
      params: customerUpdateParams({
        ...victim,
        username: profile.username,
        password: 'attacker-chosen',
      }),
      failOnStatusCode: false,
    });

    // Try to log in as the customer with their real password
    const original = await rest.raw('GET', `/login/${profile.username}/${profile.password}`);
    // The real owner should still be able to log in
    expect(original.status(), 'the owner should still be able to log in').toBe(200);
  });

  test('DEF-004: account data should not be readable without authentication', async ({
    playwright,
    rest,
    customer,
  }) => {
    // Mark this test as expected to fail while the bug is still there
    test.fail(true, 'DEF-004: the REST API has no authentication; any account id can be read');
    // A brand-new context: no cookies, no credentials
    // Make a request with no login of any kind
    const anonymous = await playwright.request.newContext();
    try {
      // Ask for the customer's account
      const response = await anonymous.get(
        `${rest.baseUrl}/accounts/${customer.primaryAccount.id}`,
        { headers: { Accept: 'application/json' }, failOnStatusCode: false },
      );
      // It should be refused until you log in
      expect(response.status(), 'anonymous read should need auth').toBe(401);
    } finally {
      // Close the anonymous connection
      await anonymous.dispose();
    }
  });

  test('DEF-005: a missing required parameter should be a 400, not an HTML 500 page', async ({
    rest,
    customer,
  }) => {
    // Mark this test as expected to fail while the bug is still there
    test.fail(true, 'DEF-005: omitting a required query param returns a 500 HTML error page');

    // Send a profile update with most of the required details missing
    const response = await rest.raw('POST', `/customers/update/${customer.customer.id}`, {
      params: { firstName: 'Only' },
    });

    // It should be refused as a bad request, not crash the server
    expect(response.status()).toBe(400);
  });
});
