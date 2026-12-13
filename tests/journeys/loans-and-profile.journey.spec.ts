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
    await loan.menu.requestLoan.click();
    await expect(loan.title).toHaveText('Apply for a Loan');

    await loan.apply('1000000', '10', primaryAccount.id);

    await expect(loan.status).toHaveText('Denied');
    await expect(loan.deniedMessage).toHaveText(
      'We cannot grant a loan in that amount with your available funds.',
    );
    await expect(loan.newAccountLink).toBeHidden();
  });

  await test.step('LOAN_002: An affordable loan is approved and opens an account', async () => {
    await loan.load();
    await loan.apply('400', '40', primaryAccount.id);

    await expect(loan.title).toHaveText('Loan Request Processed');
    await expect(loan.status).toHaveText('Approved');
    await expect(loan.provider).not.toBeEmpty();
    await expect(loan.approvedMessage).toHaveText('Congratulations, your loan has been approved.');
    loanAccountId = Number(await loan.newAccountLink.innerText());
    expect(loanAccountId).toBeGreaterThan(0);
  });

  await test.step('LOAN_003: The loan account appears on the overview', async () => {
    await loan.menu.accountsOverview.click();
    await overview.waitForAccounts();

    await expect(overview.accountRows).toHaveCount(2);
    expect(await overview.balanceOf(loanAccountId)).toBe(400);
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
      await updateProfile.menu.updateContactInfo.click();
      await updateProfile.waitForPrefill();

      await expect(updateProfile.firstName).toHaveValue(profile.firstName);
      await expect(updateProfile.street).toHaveValue(profile.address.street);
      await expect(updateProfile.zipCode).toHaveValue(profile.address.zipCode);
      await expect(updateProfile.phone).toHaveValue(profile.phoneNumber);
    });

    await test.step('PROFILE_002: Clearing required fields blocks the update', async () => {
      await updateProfile.firstName.fill('');
      await updateProfile.city.fill('');
      await updateProfile.submit();

      await expect(updateProfile.requiredError('firstName')).toHaveText('First name is required.');
      await expect(updateProfile.requiredError('city')).toHaveText('City is required.');
      await expect(updateProfile.result).toBeHidden();
    });

    await test.step('PROFILE_003: A valid update is confirmed', async () => {
      await updateProfile.fill(moved);
      await updateProfile.submit();

      await expect(updateProfile.title).toHaveText('Profile Updated');
    });

    await test.step('PROFILE_004: The change is stored and the login still works', async () => {
      expect(await rest.getCustomer(customer.id)).toMatchObject({
        lastName: moved.lastName,
        address: moved.address,
        phoneNumber: moved.phoneNumber,
      });
      expect((await rest.login(profile.username, profile.password)).id).toBe(customer.id);
    });
  },
);
