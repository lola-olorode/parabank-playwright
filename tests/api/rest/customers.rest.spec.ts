/**
 * REST: customer login and profile endpoints.
 */

import { test, expect } from '../../../shared/fixtures';
import { getProfileTemplate } from '../../../dataloader/customer-factory';

test.describe('REST customers', { tag: '@rest' }, () => {
  test(
    'REST_CUST_001: login returns the registered customer',
    { tag: '@smoke' },
    async ({ rest, customer }) => {
      const { profile } = customer;
      // Log in over the API with the customer's username and password
      const loggedIn = await rest.login(profile.username, profile.password);

      // Check the right customer comes back, with the details they signed up with
      expect(loggedIn.id).toBe(customer.customer.id);
      expect(loggedIn).toMatchObject({
        firstName: profile.firstName,
        lastName: profile.lastName,
        address: profile.address,
        phoneNumber: profile.phoneNumber,
        ssn: profile.ssn,
      });
    },
  );

  test('REST_CUST_002: login with a wrong password is rejected with 400', async ({
    rest,
    customer,
  }) => {
    // Try to log in with the wrong password
    const response = await rest.raw('GET', `/login/${customer.profile.username}/not-the-password`);

    // Check it is refused with a clear message
    expect(response.status()).toBe(400);
    expect(await response.text()).toBe('Invalid username and/or password');
  });

  test('REST_CUST_003: get customer by id matches login', async ({ rest, customer }) => {
    // Fetch the customer by ID and check it matches what login returned
    expect(await rest.getCustomer(customer.customer.id)).toEqual(customer.customer);
  });

  test('REST_CUST_004: unknown customer id returns 400 with a message', async ({ rest }) => {
    // Ask for a customer ID that doesn't exist
    const response = await rest.raw('GET', '/customers/1');

    // Check it is refused with a clear message
    expect(response.status()).toBe(400);
    expect(await response.text()).toBe('Could not find customer #1');
  });

  test('REST_CUST_005: responses are JSON or XML depending on Accept', async ({
    rest,
    customer,
  }) => {
    const id = customer.customer.id;

    // Ask for the customer as JSON and check JSON comes back
    const json = await rest.raw('GET', `/customers/${id}`, { accept: 'application/json' });
    expect(json.headers()['content-type']).toContain('application/json');
    expect((await json.json()).id).toBe(id);

    // Ask for the same customer as XML and check XML comes back
    const xml = await rest.raw('GET', `/customers/${id}`, { accept: 'application/xml' });
    expect(xml.headers()['content-type']).toContain('application/xml');
    const body = await xml.text();
    expect(body).toMatch(/^<\?xml/);
    expect(body).toContain(`<customer><id>${id}</id>`);
  });

  test('REST_CUST_006: update customer changes contact details', async ({ rest, customer }) => {
    // Get a new address and phone number to change to
    const moved = getProfileTemplate('relocated');
    const { profile } = customer;

    // Send the new details, keeping the same SSN, username and password
    const message = await rest.updateCustomer(customer.customer.id, {
      ...moved,
      ssn: profile.ssn,
      username: profile.username,
      password: profile.password,
    });
    // Check the update is confirmed
    expect(message).toBe('Successfully updated customer profile');

    // Fetch the customer again and check the new details were saved
    const updated = await rest.getCustomer(customer.customer.id);
    expect(updated).toMatchObject({
      firstName: moved.firstName,
      lastName: moved.lastName,
      address: moved.address,
      phoneNumber: moved.phoneNumber,
    });
    // Sending the current credentials back leaves the login working
    expect((await rest.login(profile.username, profile.password)).id).toBe(customer.customer.id);
  });

  test('REST_CUST_007: non-numeric customer id is a 404, not a server error', async ({ rest }) => {
    // Ask for a customer using letters instead of a number
    const response = await rest.raw('GET', '/customers/abc');
    // Check it is a clean "not found", not a server crash
    expect(response.status()).toBe(404);
  });
});
