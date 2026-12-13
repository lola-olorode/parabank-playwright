import type { CustomerProfile } from '../api/models';
import { BaseFlow } from '../../shared/base-flow';
import { AccountsOverviewPage } from '../pages/accounts-overview.page';
import { HomePage } from '../pages/home.page';
import { RegisterPage } from '../pages/register.page';

export class AuthFlow extends BaseFlow {
  /** Registers through the browser form (the journey under test, not setup) */
  async registerViaUi(profile: CustomerProfile): Promise<RegisterPage> {
    return this.step(`Register '${profile.username}' through the sign-up form`, async () => {
      // Open the Register page, fill in the form and click "Register"
      const registerPage = new RegisterPage(this.page);
      await registerPage.load();
      await registerPage.fill(profile);
      await registerPage.submit();
      return registerPage;
    });
  }

  async login(username: string, password: string): Promise<HomePage> {
    return this.step(`Log in as '${username}'`, async () => {
      const home = new HomePage(this.page);
      // Open the home page
      await home.load();
      // Enter the username and password and click "Log In"
      await home.loginPanel.login(username, password);
      return home;
    });
  }

  async loginToOverview(username: string, password: string): Promise<AccountsOverviewPage> {
    await this.login(username, password);
    // Wait for the Accounts Overview page to show the accounts
    const overview = new AccountsOverviewPage(this.page);
    await overview.waitForAccounts();
    return overview;
  }

  async logout(): Promise<HomePage> {
    return this.step('Log out', async () => {
      // Click "Log Out"
      await new AccountsOverviewPage(this.page).menu.logOut.click();
      const home = new HomePage(this.page);
      // Wait for the login box to come back
      await home.loginPanel.loginButton.waitFor();
      return home;
    });
  }
}
