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
    test.fail(true, 'DEF-001: ParaBank allows overdrafts on transfer; the source goes negative');
    const { customer: owner, primaryAccount } = customer;
    const target = await rest.createAccount(owner.id, 'SAVINGS', primaryAccount.id);
    const available = (await rest.getAccount(primaryAccount.id)).balance;

    const response = await rest.raw('POST', '/transfer', {
      params: {
        fromAccountId: primaryAccount.id,
        toAccountId: target.id,
        amount: available + 1000,
      },
    });

    expect(response.status(), 'overdraft transfer should be rejected').toBe(400);
    expect((await rest.getAccount(primaryAccount.id)).balance).toBeGreaterThanOrEqual(0);
  });

  test('DEF-002: a negative deposit should be refused', async ({ rest, customer }) => {
    test.fail(true, 'DEF-002: deposit accepts negative amounts, so it works as a withdrawal');
    const { primaryAccount } = customer;

    const response = await rest.raw('POST', '/deposit', {
      params: { accountId: primaryAccount.id, amount: -50 },
    });

    expect(response.status(), 'negative deposit should be rejected').toBe(400);
  });

  test('DEF-003: updating a profile should not reset the login without the current password', async ({
    rest,
    request,
    customer,
  }) => {
    test.fail(
      true,
      'DEF-003: customers/update takes username/password as new values with no check of the ' +
        'current ones, so anyone who knows a customer id can take over that login',
    );
    const { customer: victim, profile } = customer;

    // A caller with no session and no knowledge of the password
    await request.post(`${rest.baseUrl}/customers/update/${victim.id}`, {
      params: customerUpdateParams({
        ...victim,
        username: profile.username,
        password: 'attacker-chosen',
      }),
      failOnStatusCode: false,
    });

    const original = await rest.raw('GET', `/login/${profile.username}/${profile.password}`);
    expect(original.status(), 'the owner should still be able to log in').toBe(200);
  });

  test('DEF-004: account data should not be readable without authentication', async ({
    playwright,
    rest,
    customer,
  }) => {
    test.fail(true, 'DEF-004: the REST API has no authentication; any account id can be read');
    // A brand-new context: no cookies, no credentials
    const anonymous = await playwright.request.newContext();
    try {
      const response = await anonymous.get(
        `${rest.baseUrl}/accounts/${customer.primaryAccount.id}`,
        { headers: { Accept: 'application/json' }, failOnStatusCode: false },
      );
      expect(response.status(), 'anonymous read should need auth').toBe(401);
    } finally {
      await anonymous.dispose();
    }
  });

  test('DEF-005: a missing required parameter should be a 400, not an HTML 500 page', async ({
    rest,
    customer,
  }) => {
    test.fail(true, 'DEF-005: omitting a required query param returns a 500 HTML error page');

    const response = await rest.raw('POST', `/customers/update/${customer.customer.id}`, {
      params: { firstName: 'Only' },
    });

    expect(response.status()).toBe(400);
  });
});
