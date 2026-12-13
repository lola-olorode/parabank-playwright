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
    // Make 200 usernames and check they are all different
    const names = new Set(Array.from({ length: 200 }, () => uniqueUsername()));
    expect(names.size).toBe(200);
    // Check a made-up SSN has the right format
    expect(randomSsn()).toMatch(/^9\d{2}-\d{2}-\d{4}$/);
  });

  test('UNIT_DATA_002: profiles come from fixtures and unknown keys fail clearly', () => {
    // Make a customer from the saved template, changing just the first name
    const profile = newCustomerProfile('default', { firstName: 'Override' });

    // Check the change was applied and the rest came from the template
    expect(profile.firstName).toBe('Override');
    expect(profile.address.city).toBe('Austin');
    // Check a saved payee loads
    expect(getPayee('utility').accountNumber).toBeGreaterThan(0);
    // Check asking for a payee that doesn't exist gives a clear error
    expect(() => getPayee('nobody')).toThrow("No payee named 'nobody'");
  });

  test('UNIT_DATA_003: each profile gets its own username and SSN', () => {
    // Make two customers
    const a = newCustomerProfile();
    const b = newCustomerProfile();

    // Check they don't share a username or an SSN
    expect(a.username).not.toBe(b.username);
    expect(a.ssn).not.toBe(b.ssn);
    // Check asking for a template that doesn't exist gives a clear error
    expect(() => getProfileTemplate('nobody')).toThrow("No customer profile named 'nobody'");
  });

  test('UNIT_DATA_004: fixtures are copies, so a test cannot change them for others', () => {
    // Load a payee and change its name
    const first = getPayee('utility');
    first.name = 'Changed';

    // Load it again and check the change didn't stick
    expect(getPayee('utility').name).not.toBe('Changed');
  });
});
