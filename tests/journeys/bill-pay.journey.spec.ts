/**
 * Bill pay journey: client-side validation, then a confirmed payment.
 * Whether the money actually moves is checked against the API in
 * tests/hybrid/api-and-ui.spec.ts (HYBRID_004), which depends on the
 * target's access mode (DEF-007).
 */

import { getPayee } from '../../dataloader/customer-factory';
import { test, expect } from '../../shared/fixtures';
import { BillPayPage } from '../../src/pages/bill-pay.page';

test('Bill pay journey', { tag: ['@regression'] }, async ({ page, signedInCustomer }) => {
  const { primaryAccount } = signedInCustomer;
  const payee = getPayee('landlord');
  const billPay = new BillPayPage(page);

  await test.step('BILL_001: Sending an empty form flags the required fields', async () => {
    await billPay.menu.billPay.click();
    await expect(billPay.title).toHaveText('Bill Payment Service');

    await billPay.sendButton.click();

    await expect(billPay.validationError('name')).toHaveText('Payee name is required.');
    await expect(billPay.validationError('address')).toHaveText('Address is required.');
    await expect(billPay.validationError('account-empty')).toHaveText(
      'Account number is required.',
    );
    await expect(billPay.validationError('amount-empty')).toHaveText('The amount cannot be empty.');
    await expect(billPay.result).toBeHidden();
  });

  await test.step('BILL_002: Mismatched account numbers are rejected', async () => {
    await billPay.fillPayee(payee, '000000');
    await billPay.pay('10', primaryAccount.id);

    await expect(billPay.validationError('verifyAccount-mismatch')).toHaveText(
      'The account numbers do not match.',
    );
    await expect(billPay.result).toBeHidden();
  });

  await test.step('BILL_003: A non-numeric amount is rejected', async () => {
    await billPay.fillPayee(payee);
    await billPay.pay('ten dollars', primaryAccount.id);

    await expect(billPay.validationError('amount-invalid')).toHaveText(
      'Please enter a valid amount.',
    );
    await expect(billPay.result).toBeHidden();
  });

  await test.step('BILL_004: A valid payment completes and confirms the details', async () => {
    await billPay.pay('64.20', primaryAccount.id);

    await expect(billPay.title).toHaveText('Bill Payment Complete');
    await expect(billPay.resultPayee).toHaveText(payee.name);
    await expect(billPay.resultAmount).toHaveText('$64.20');
    await expect(billPay.resultFromAccount).toHaveText(String(primaryAccount.id));
  });
});
