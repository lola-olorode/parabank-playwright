import { type Locator, type Page } from '@playwright/test';
import { BasePage } from '../../shared/base-page';
import type { CustomerProfile } from '../api/models';

/** Form field ids double as the Spring binding names, e.g. customer.address.city */
const FIELDS = [
  'customer.firstName',
  'customer.lastName',
  'customer.address.street',
  'customer.address.city',
  'customer.address.state',
  'customer.address.zipCode',
  'customer.phoneNumber',
  'customer.ssn',
  'customer.username',
  'customer.password',
  'repeatedPassword',
] as const;

export type RegisterField = (typeof FIELDS)[number];

export class RegisterPage extends BasePage {
  readonly path = 'register.htm';
  readonly registerButton: Locator;
  readonly welcomeText: Locator;

  constructor(page: Page) {
    super(page);
    this.registerButton = page.locator('input[type="submit"][value="Register"]');
    this.welcomeText = page.locator('#rightPanel p').first();
  }

  field(name: RegisterField): Locator {
    return this.page.locator(`[id="${name}"]`);
  }

  /** The server-side validation message rendered beside a field */
  fieldError(name: RegisterField): Locator {
    return this.page.locator(`[id="${name}.errors"]`);
  }

  async fill(profile: CustomerProfile, confirmPassword = profile.password): Promise<this> {
    // Match each form field to the value that goes in it
    const values: Record<RegisterField, string> = {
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
      repeatedPassword: confirmPassword,
    };
    // Go through the form one field at a time
    for (const name of FIELDS) {
      // Type this field's value into it
      await this.field(name).fill(values[name]);
    }
    return this;
  }

  async submit(): Promise<this> {
    // Click "Register"
    await this.registerButton.click();
    // Wait for the next page to load
    await this.page.waitForLoadState('domcontentloaded');
    return this;
  }
}
