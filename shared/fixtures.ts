/**
 * Shared fixtures. Specs import { test, expect } from here instead of from
 * @playwright/test.
 *
 * Every test that needs a customer gets a brand-new one, registered over
 * HTTP in setup. On a shared public bank that's the only way to know a
 * balance hasn't been changed by someone else between two assertions.
 */

import { test as base, expect } from '@playwright/test';
import { newCustomerProfile } from '../dataloader/customer-factory';
import { registerCustomer, type RegisteredCustomer } from '../src/api/registration';
import { ParaBankRestClient } from '../src/api/rest-client';
import { ParaBankSoapClient } from '../src/api/soap-client';
import { AccountsOverviewPage } from '../src/pages/accounts-overview.page';
import { getEnvironment } from './environments';
import { getLogger } from './utils/logger';

const log = getLogger('fixtures');

type Fixtures = {
  /** Logs each test start to the run log, so step lines below it have context */
  testLogger: void;
  rest: ParaBankRestClient;
  soap: ParaBankSoapClient;
  /** A fresh customer for API tests (registered on the API request context) */
  customer: RegisteredCustomer;
  /**
   * A fresh customer whose browser session is already logged in, with the
   * page on Accounts Overview. Registration goes through page.request,
   * which shares cookies with the browser, so no UI login is needed.
   */
  signedInCustomer: RegisteredCustomer;
};

export const test = base.extend<Fixtures>({
  testLogger: [
    async ({}, use, testInfo) => {
      log.info(`START ${testInfo.titlePath.join(' > ')} | environment=${getEnvironment().name}`);
      await use();
    },
    { auto: true },
  ],

  rest: async ({ request }, use) => {
    await use(new ParaBankRestClient(request));
  },

  soap: async ({ request }, use) => {
    await use(new ParaBankSoapClient(request));
  },

  customer: async ({ request }, use) => {
    const registered = await registerCustomer(request, newCustomerProfile());
    log.info(
      `Registered customer ${registered.customer.id} (${registered.profile.username}), ` +
        `primary account ${registered.primaryAccount.id}`,
    );
    await use(registered);
  },

  signedInCustomer: async ({ page }, use) => {
    const registered = await registerCustomer(page.request, newCustomerProfile());
    log.info(
      `Registered + signed in customer ${registered.customer.id} (${registered.profile.username})`,
    );
    const overview = new AccountsOverviewPage(page);
    await overview.load();
    await overview.waitForAccounts();
    await use(registered);
  },
});

export { expect };
