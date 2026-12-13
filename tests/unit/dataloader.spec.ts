/**
 * Unit tests for the dataloader (dataloader/customer-factory.ts): unique
 * customers, well-formed SSNs and fixture lookups. No network.
 */

import { test, expect } from '@playwright/test';
import {
  getPayee,
  getProfileTemplate,
  newCustomerProfile,
  randomSsn,
  uniqueUsername,
} from '../../dataloader/customer-factory';

test.describe('Dataloader', { tag: '@unit' }, () => {
  test('UNIT_DATA_001: usernames are unique and SSNs well-formed', () => {
    const names = new Set(Array.from({ length: 200 }, () => uniqueUsername()));
    expect(names.size).toBe(200);
    expect(randomSsn()).toMatch(/^9\d{2}-\d{2}-\d{4}$/);
  });

  test('UNIT_DATA_002: profiles come from fixtures and unknown keys fail clearly', () => {
    const profile = newCustomerProfile('default', { firstName: 'Override' });

    expect(profile.firstName).toBe('Override');
    expect(profile.address.city).toBe('Austin');
    expect(getPayee('utility').accountNumber).toBeGreaterThan(0);
    expect(() => getPayee('nobody')).toThrow("No payee named 'nobody'");
  });

  test('UNIT_DATA_003: each profile gets its own username and SSN', () => {
    const a = newCustomerProfile();
    const b = newCustomerProfile();

    expect(a.username).not.toBe(b.username);
    expect(a.ssn).not.toBe(b.ssn);
    expect(() => getProfileTemplate('nobody')).toThrow("No customer profile named 'nobody'");
  });

  test('UNIT_DATA_004: fixtures are copies, so a test cannot change them for others', () => {
    const first = getPayee('utility');
    first.name = 'Changed';

    expect(getPayee('utility').name).not.toBe('Changed');
  });
});
