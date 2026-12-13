/**
 * Customer registration over HTTP.
 *
 * Neither web service can create a customer, so test setup posts the same
 * form the browser would (register.htm), then looks the customer up over
 * REST. This is much faster than driving the form in a browser, and keeps
 * UI registration itself covered by its own journey instead of being
 * re-tested by every setup.
 *
 * Pass `page.request` as the request context and the browser shares the
 * resulting session cookie, so the page is already logged in.
 */

import { type APIRequestContext } from '@playwright/test';
import { uniqueUsername } from '../../dataloader/customer-factory';
import { getEnvironment } from '../../shared/environments';
import { getLogger } from '../../shared/utils/logger';
import { sendWithRetry } from './http';
import type { Account, Customer, CustomerProfile } from './models';
import { ParaBankRestClient } from './rest-client';

const log = getLogger('registration');

export interface RegisteredCustomer {
  profile: CustomerProfile;
  customer: Customer;
  /** The CHECKING account ParaBank opens for every new customer */
  primaryAccount: Account;
}

export function registrationForm(profile: CustomerProfile): Record<string, string> {
  return {
    'customer.firstName': profile.firstName,
    'customer.lastName': profile.lastName,
    'customer.address.street': profile.address.street,
    'customer.address.city': profile.address.city,
    'customer.address.state': profile.address.state,
    'customer.address.zipCode': profile.address.zipCode,
    'customer.phoneNumber': profile.phoneNumber,
    'customer.ssn': profile.ssn,
    'customer.username': profile.username,
    'customer.password': profile.password,
    repeatedPassword: profile.password,
  };
}

/**
 * ParaBank sometimes rejects a brand-new, never-used username as "already
 * exists" when several customers register at the same moment (seen in CI
 * with 4 workers against a private container; the server logs the same
 * false claim). It is ParaBank's race, not a real duplicate, so setup tries
 * again with a fresh username rather than failing the test.
 */
const DUPLICATE_USERNAME = 'This username already exists.';
const REGISTRATION_ATTEMPTS = 3;

export async function registerCustomer(
  request: APIRequestContext,
  profile: CustomerProfile,
): Promise<RegisteredCustomer> {
  const url = `${getEnvironment().baseUrl}/register.htm`;
  for (let attempt = 1; ; attempt++) {
    // The form POST only works inside an existing session: without the
    // JSESSIONID from loading the form first, ParaBank answers "An internal
    // error has occurred". So load it first, as a browser would.
    await sendWithRetry('GET register.htm', () => request.get(url, { failOnStatusCode: false }));
    const response = await sendWithRetry('POST register.htm', () =>
      request.post(url, { form: registrationForm(profile), failOnStatusCode: false }),
    );
    const html = await response.text();
    if (response.ok() && html.includes('Your account was created successfully')) break;

    const error = /class="error">([^<]+)</.exec(html)?.[1] ?? `HTTP ${response.status()}`;
    if (error.trim() === DUPLICATE_USERNAME && attempt < REGISTRATION_ATTEMPTS) {
      const fresh = uniqueUsername();
      log.info(
        `ParaBank called new username '${profile.username}' a duplicate ` +
          `(concurrent-registration race); retrying as '${fresh}'`,
      );
      profile = { ...profile, username: fresh };
      continue;
    }
    throw new Error(`Registering '${profile.username}' failed: ${error}`);
  }

  const rest = new ParaBankRestClient(request);
  const customer = await rest.login(profile.username, profile.password);
  const [primaryAccount] = await rest.getAccounts(customer.id);
  return { profile, customer, primaryAccount };
}
