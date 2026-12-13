import { type Locator, type Page } from '@playwright/test';

/** Left-hand "Customer Login" panel shown when nobody is logged in */
export class LoginPanel {
  readonly root: Locator;
  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly loginButton: Locator;
  readonly registerLink: Locator;

  constructor(page: Page) {
    this.root = page.locator('#loginPanel');
    this.usernameInput = this.root.locator('input[name="username"]');
    this.passwordInput = this.root.locator('input[name="password"]');
    this.loginButton = this.root.locator('input[type="submit"][value="Log In"]');
    this.registerLink = this.root.getByRole('link', { name: 'Register' });
  }

  async login(username: string, password: string): Promise<void> {
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);
    await this.loginButton.click();
    await this.root.page().waitForLoadState('domcontentloaded');
  }
}
