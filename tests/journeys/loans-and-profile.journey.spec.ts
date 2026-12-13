/**
 * Loans and profile journeys.
 */

import { getProfileTemplate } from '../../dataloader/customer-factory';
import { test, expect } from '../../shared/fixtures';
import { AccountsOverviewPage } from '../../src/pages/accounts-overview.page';
import { RequestLoanPage } from '../../src/pages/request-loan.page';
import { UpdateProfilePage } from '../../src/pages/update-profile.page';

test('Request loan journey', { tag: ['@regression'] }, async ({ page, rest, signedInCustomer }) => {
  const { customer, primaryAccount } = signedInCustomer;
  const loan = new RequestLoanPage(page);
  const overview = new AccountsOverviewPage(page);
  let loanAccountId = 0;

  await test.step('LOAN_001: An unaffordable loan is denied with a reason', async () => {
    // Click "Request Loan" in the menu and check the page opens
    await loan.menu.requestLoan.click();
    await expect(loan.title).toHaveText('Apply for a Loan');

    // Ask for a huge loan with a tiny down payment, and apply
    await loan.apply('1000000', '10', primaryAccount.id);

    // Check the loan is denied, the reason is given, and no loan account is created
    await expect(loan.status).toHaveText('Denied');
    await expect(loan.deniedMessage).toHaveText(
      'We cannot grant a loan in that amount with your available funds.',
    );
    await expect(loan.newAccountLink).toBeHidden();
  });

  await test.step('LOAN_002: An affordable loan is approved and opens an account', async () => {
    // Open the loan page again, ask for a small loan, and apply
    await loan.load();
    await loan.apply('400', '40', primaryAccount.id);

    // Check the loan is approved and a lender is named
    await expect(loan.title).toHaveText('Loan Request Processed');
    await expect(loan.status).toHaveText('Approved');
    await expect(loan.provider).not.toBeEmpty();
    await expect(loan.approvedMessage).toHaveText('Congratulations, your loan has been approved.');
    // Note the new loan account's number shown on the page
    loanAccountId = Number(await loan.newAccountLink.innerText());
    expect(loanAccountId).toBeGreaterThan(0);
  });

  await test.step('LOAN_003: The loan account appears on the overview', async () => {
    // Go to the Accounts Overview page and wait for the accounts to load
    await loan.menu.accountsOverview.click();
    await overview.waitForAccounts();

    // Check the loan account is listed and holds the loan amount
    await expect(overview.accountRows).toHaveCount(2);
    expect(await overview.balanceOf(loanAccountId)).toBe(400);
    // Check the API also sees it as a LOAN account owned by this customer
    expect(await rest.getAccount(loanAccountId)).toMatchObject({
      customerId: customer.id,
      type: 'LOAN',
    });
  });
});

test(
  'Update contact info journey',
  { tag: ['@regression'] },
  async ({ page, rest, signedInCustomer }) => {
    const { customer, profile } = signedInCustomer;
    const updateProfile = new UpdateProfilePage(page);
    const moved = getProfileTemplate('relocated');

    await test.step('PROFILE_001: The form is pre-filled with the current details', async () => {
      // Click "Update Contact Info" in the menu and wait for the form to fill in
      await updateProfile.menu.updateContactInfo.click();
      await updateProfile.waitForPrefill();

      // Check the form shows the customer's current details
      await expect(updateProfile.firstName).toHaveValue(profile.firstName);
      await expect(updateProfile.street).toHaveValue(profile.address.street);
      await expect(updateProfile.zipCode).toHaveValue(profile.address.zipCode);
      await expect(updateProfile.phone).toHaveValue(profile.phoneNumber);
    });

    await test.step('PROFILE_002: Clearing required fields blocks the update', async () => {
      // Clear the first name
      await updateProfile.firstName.fill('');
      // Clear the city
      await updateProfile.city.fill('');
      // Click "Update Profile"
      await updateProfile.submit();

      // Check both fields show an error and nothing was saved
      await expect(updateProfile.requiredError('firstName')).toHaveText('First name is required.');
      await expect(updateProfile.requiredError('city')).toHaveText('City is required.');
      await expect(updateProfile.result).toBeHidden();
    });

    await test.step('PROFILE_003: A valid update is confirmed', async () => {
      // Fill in a complete new address and phone number
      await updateProfile.fill(moved);
      // Click "Update Profile"
      await updateProfile.submit();

      // Check the update is confirmed
      await expect(updateProfile.title).toHaveText('Profile Updated');
    });

    await test.step('PROFILE_004: The change is stored and the login still works', async () => {
      // Ask the API for the customer and check the new details were saved
      expect(await rest.getCustomer(customer.id)).toMatchObject({
        lastName: moved.lastName,
        address: moved.address,
        phoneNumber: moved.phoneNumber,
      });
      // Check the customer can still log in with the same username and password
      expect((await rest.login(profile.username, profile.password)).id).toBe(customer.id);
    });
  },
);
