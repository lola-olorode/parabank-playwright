import { type Locator, type Page } from '@playwright/test';
import { BasePage } from '../../shared/base-page';
import type { Address } from '../api/models';

export interface ContactInfo {
  firstName: string;
  lastName: string;
  address: Address;
  phoneNumber: string;
}

export class UpdateProfilePage extends BasePage {
  readonly path = 'updateprofile.htm';
  readonly firstName: Locator;
  readonly lastName: Locator;
  readonly street: Locator;
  readonly city: Locator;
  readonly state: Locator;
  readonly zipCode: Locator;
  readonly phone: Locator;
  readonly updateButton: Locator;
  readonly result: Locator;

  constructor(page: Page) {
    super(page);
    const field = (id: string) => page.locator(`[id="customer.${id}"]`);
    this.firstName = field('firstName');
    this.lastName = field('lastName');
    this.street = field('address.street');
    this.city = field('address.city');
    this.state = field('address.state');
    this.zipCode = field('address.zipCode');
    this.phone = field('phoneNumber');
    this.updateButton = page.locator('input[type="button"][value="Update Profile"]');
    this.result = page.locator('#updateProfileResult');
  }

  /** "First name is required." etc.; ids are firstName-error, street-error, ... */
  requiredError(field: string): Locator {
    return this.page.locator(`#${field}-error`);
  }

  /** The form is pre-filled from the REST API after load */
  async waitForPrefill(): Promise<this> {
    // The value is set as a DOM property (not the attribute), so poll it
    await this.page.waitForFunction(
      () => (document.getElementById('customer.firstName') as HTMLInputElement)?.value !== '',
    );
    return this;
  }

  async fill(info: ContactInfo): Promise<this> {
    // Enter the first name
    await this.firstName.fill(info.firstName);
    // Enter the last name
    await this.lastName.fill(info.lastName);
    // Enter the street
    await this.street.fill(info.address.street);
    // Enter the city
    await this.city.fill(info.address.city);
    // Enter the state
    await this.state.fill(info.address.state);
    // Enter the zip code
    await this.zipCode.fill(info.address.zipCode);
    // Enter the phone number
    await this.phone.fill(info.phoneNumber);
    return this;
  }

  async submit(): Promise<this> {
    // Click "Update Profile"
    await this.updateButton.click();
    return this;
  }
}
