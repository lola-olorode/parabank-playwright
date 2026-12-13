import { type Page } from '@playwright/test';
import { BasePage } from '../../shared/base-page';
import { LoginPanel } from '../components/login-panel.component';

export class HomePage extends BasePage {
  readonly path = 'index.htm';
  readonly loginPanel: LoginPanel;

  constructor(page: Page) {
    super(page);
    this.loginPanel = new LoginPanel(page);
  }
}
