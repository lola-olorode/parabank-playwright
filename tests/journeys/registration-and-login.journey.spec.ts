/**
 * Registration and login journey.
 *
 * The only journey that registers through the browser form. Everywhere
 * else, customers are created over HTTP in setup (see shared/fixtures.ts),
 * so this flow is tested once, here, rather than by every test's setup.
 */

import { newCustomerProfile } from '../../dataloader/customer-factory';
import { test, expect } from '../../shared/fixtures';
import { getAppConfig } from '../../src/api/app-config';
import { AuthFlow } from '../../src/flows/auth.flow';
import { AccountsOverviewPage } from '../../src/pages/accounts-overview.page';
import { HomePage } from '../../src/pages/home.page';
import { RegisterPage } from '../../src/pages/register.page';

test(
  'Registration and login journey',
  { tag: ['@smoke', '@critical_path'] },
  async ({ page, rest }) => {
    const auth = new AuthFlow(page);
    const registerPage = new RegisterPage(page);
    const overview = new AccountsOverviewPage(page);
    const home = new HomePage(page);
    const profile = newCustomerProfile();

    await test.step('REG_001: Submitting an empty form flags every required field', async () => {
      await registerPage.load();
      await registerPage.submit();

      await expect(registerPage.fieldError('customer.firstName')).toHaveText(
        'First name is required.',
      );
      await expect(registerPage.fieldError('customer.lastName')).toHaveText(
        'Last name is required.',
      );
      await expect(registerPage.fieldError('customer.address.street')).toHaveText(
        'Address is required.',
      );
      await expect(registerPage.fieldError('customer.ssn')).toHaveText(
        'Social Security Number is required.',
      );
      await expect(registerPage.fieldError('customer.username')).toHaveText(
        'Username is required.',
      );
      await expect(registerPage.fieldError('customer.password')).toHaveText(
        'Password is required.',
      );
      await expect(registerPage.fieldError('repeatedPassword')).toHaveText(
        'Password confirmation is required.',
      );
    });

    await test.step('REG_002: Mismatched password confirmation is rejected', async () => {
      await registerPage.fill(profile, `${profile.password}-different`);
      await registerPage.submit();

      await expect(registerPage.fieldError('repeatedPassword')).toHaveText(
        'Passwords did not match.',
      );
      await expect(registerPage.title).toHaveText('Signing up is easy!');
    });

    await test.step('REG_003: A valid registration creates the customer and logs them in', async () => {
      await auth.registerViaUi(profile);

      await expect(registerPage.title).toHaveText(`Welcome ${profile.username}`);
      await expect(registerPage.welcomeText).toHaveText(
        'Your account was created successfully. You are now logged in.',
      );
      await expect(overview.menu.welcome).toContainText(`${profile.firstName} ${profile.lastName}`);
      await expect(overview.menu.logOut).toBeVisible();
    });

    await test.step('REG_004: The new customer exists in the back end with one account', async () => {
      const customer = await rest.login(profile.username, profile.password);
      expect(customer).toMatchObject({ firstName: profile.firstName, ssn: profile.ssn });
      expect(await rest.getAccounts(customer.id)).toHaveLength(1);
    });

    await test.step('LOGIN_001: Logging out returns to the login panel', async () => {
      await auth.logout();

      await expect(home.loginPanel.loginButton).toBeVisible();
      await expect(overview.menu.logOut).toBeHidden();
    });

    await test.step('REG_005: The same username cannot be registered twice', async () => {
      await auth.registerViaUi({ ...newCustomerProfile(), username: profile.username });

      await expect(registerPage.fieldError('customer.username')).toHaveText(
        'This username already exists.',
      );
    });

    await test.step('LOGIN_002: Empty credentials are rejected', async () => {
      await auth.login('', '');

      await expect(home.title).toHaveText('Error!');
      await expect(home.errorMessage).toHaveText('Please enter a username and password.');
    });

    await test.step('LOGIN_004: Valid credentials land on Accounts Overview', async () => {
      await auth.loginToOverview(profile.username, profile.password);

      await expect(page).toHaveURL(/overview\.htm/);
      await expect(overview.title).toHaveText('Accounts Overview');
      await expect(overview.accountRows).toHaveCount(1);
    });
  },
);

/**
 * Kept out of the journey above because its result depends on the target's
 * data access mode: with ParaBank switched to SOAP mode (as the public demo
 * was found to be), the web login accepts any credentials. See DEF-006.
 */
test(
  'LOGIN_003: wrong credentials are rejected by the web login',
  { tag: ['@smoke', '@critical_path', '@security', '@known_defect'] },
  async ({ page, customer }) => {
    const { accessMode } = getAppConfig();
    test.fail(
      accessMode !== 'jdbc',
      `DEF-006: in '${accessMode}' access mode the web login accepts any username/password`,
    );
    const auth = new AuthFlow(page);
    const home = new HomePage(page);

    await test.step('LOGIN_003a: A wrong password is rejected', async () => {
      await auth.login(customer.profile.username, 'not-the-password');

      await expect(home.title).toHaveText('Error!');
      await expect(home.errorMessage).toHaveText(
        'The username and password could not be verified.',
      );
    });

    await test.step('LOGIN_003b: An unknown username is rejected', async () => {
      await auth.login(`nobody_${Date.now()}`, 'whatever');

      await expect(home.title).toHaveText('Error!');
      await expect(new AccountsOverviewPage(page).menu.logOut).toBeHidden();
    });
  },
);
