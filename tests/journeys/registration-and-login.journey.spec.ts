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
      // Open the Register page and click "Register" without filling anything in
      await registerPage.load();
      await registerPage.submit();

      // Check every required field shows its error message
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
      // Fill in the whole form, but type a different password in "Confirm"
      await registerPage.fill(profile, `${profile.password}-different`);
      // Click "Register"
      await registerPage.submit();

      // Check the mismatch is flagged and we are still on the sign-up page
      await expect(registerPage.fieldError('repeatedPassword')).toHaveText(
        'Passwords did not match.',
      );
      await expect(registerPage.title).toHaveText('Signing up is easy!');
    });

    await test.step('REG_003: A valid registration creates the customer and logs them in', async () => {
      // Open the Register page, fill in every field correctly, and click "Register"
      await auth.registerViaUi(profile);

      // Check the welcome message and that the customer is now logged in
      await expect(registerPage.title).toHaveText(`Welcome ${profile.username}`);
      await expect(registerPage.welcomeText).toHaveText(
        'Your account was created successfully. You are now logged in.',
      );
      await expect(overview.menu.welcome).toContainText(`${profile.firstName} ${profile.lastName}`);
      await expect(overview.menu.logOut).toBeVisible();
    });

    await test.step('REG_004: The new customer exists in the back end with one account', async () => {
      // Log in over the API and check the saved details match what was typed in
      const customer = await rest.login(profile.username, profile.password);
      expect(customer).toMatchObject({ firstName: profile.firstName, ssn: profile.ssn });
      // Check the new customer got exactly one account
      expect(await rest.getAccounts(customer.id)).toHaveLength(1);
    });

    await test.step('LOGIN_001: Logging out returns to the login panel', async () => {
      // Click "Log Out"
      await auth.logout();

      // Check the login box is back and the "Log Out" link is gone
      await expect(home.loginPanel.loginButton).toBeVisible();
      await expect(overview.menu.logOut).toBeHidden();
    });

    await test.step('REG_005: The same username cannot be registered twice', async () => {
      // Try to sign up a different person with the same username
      await auth.registerViaUi({ ...newCustomerProfile(), username: profile.username });

      // Check the username is rejected as taken
      await expect(registerPage.fieldError('customer.username')).toHaveText(
        'This username already exists.',
      );
    });

    await test.step('LOGIN_002: Empty credentials are rejected', async () => {
      // Leave the username and password empty and click "Log In"
      await auth.login('', '');

      // Check an error page asks for a username and password
      await expect(home.title).toHaveText('Error!');
      await expect(home.errorMessage).toHaveText('Please enter a username and password.');
    });

    await test.step('LOGIN_004: Valid credentials land on Accounts Overview', async () => {
      // Enter the correct username and password and click "Log In"
      await auth.loginToOverview(profile.username, profile.password);

      // Check we land on the Accounts Overview page with one account
      await expect(page).toHaveURL(/overview\.htm/);
      await expect(overview.title).toHaveText('Accounts Overview');
      await expect(overview.accountRows).toHaveCount(1);
    });
  },
);

/**
 * How the web login breaks in each data access mode it has been seen
 * breaking in on the public demo. Modes not listed (JDBC, the default, and
 * REST-XML, not yet seen) run LOGIN_003 as a normal test.
 */
const LOGIN_DEFECTS: Record<string, string> = {
  soap: 'DEF-006: in SOAP access mode the web login accepts any username/password',
  restjson:
    'DEF-008: in REST-JSON access mode a wrong password shows "An internal error has ' +
    'occurred" instead of saying the login could not be verified',
};

/**
 * Kept out of the journey above because its result depends on the target's
 * data access mode (see LOGIN_DEFECTS).
 */
test(
  'LOGIN_003: wrong credentials are rejected by the web login',
  { tag: ['@smoke', '@critical_path', '@security', '@known_defect'] },
  async ({ page, customer }) => {
    const defect = LOGIN_DEFECTS[getAppConfig().accessMode];
    test.fail(defect !== undefined, defect);
    const auth = new AuthFlow(page);
    const home = new HomePage(page);

    await test.step('LOGIN_003a: A wrong password is rejected', async () => {
      // Enter the right username with the wrong password and click "Log In"
      await auth.login(customer.profile.username, 'not-the-password');

      // Check an error page says the login could not be verified
      await expect(home.title).toHaveText('Error!');
      await expect(home.errorMessage).toHaveText(
        'The username and password could not be verified.',
      );
    });

    await test.step('LOGIN_003b: An unknown username is rejected', async () => {
      // Enter a username that doesn't exist and click "Log In"
      await auth.login(`nobody_${Date.now()}`, 'whatever');

      // Check an error page appears and the customer is not logged in
      await expect(home.title).toHaveText('Error!');
      await expect(new AccountsOverviewPage(page).menu.logOut).toBeHidden();
    });
  },
);
