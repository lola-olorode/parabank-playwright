import type { CustomerProfile } from '../api/models';
import { BaseFlow } from '../../shared/base-flow';
import { AccountsOverviewPage } from '../pages/accounts-overview.page';
import { HomePage } from '../pages/home.page';
import { RegisterPage } from '../pages/register.page';

export class AuthFlow extends BaseFlow {
  /** Registers through the browser form (the journey under test, not setup) */
  async registerViaUi(profile: CustomerProfile): Promise<RegisterPage> {
    return this.step(`Register '${profile.username}' through the sign-up form`, async () => {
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
      await home.load();
      await home.loginPanel.login(username, password);
      return home;
    });
  }

  async loginToOverview(username: string, password: string): Promise<AccountsOverviewPage> {
    await this.login(username, password);
    const overview = new AccountsOverviewPage(this.page);
    await overview.waitForAccounts();
    return overview;
  }

  async logout(): Promise<HomePage> {
    return this.step('Log out', async () => {
      await new AccountsOverviewPage(this.page).menu.logOut.click();
      const home = new HomePage(this.page);
      await home.loginPanel.loginButton.waitFor();
      return home;
    });
  }
}
