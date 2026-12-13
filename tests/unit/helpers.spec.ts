/**
 * Unit tests for the framework's helpers: money, dates, environments,
 * test-data factory and request throttling. No network.
 */

import { test, expect } from '@playwright/test';
import {
  getPayee,
  newCustomerProfile,
  randomSsn,
  uniqueUsername,
} from '../../dataloader/customer-factory';
import { buildEnvironment, getEnvironment } from '../../shared/environments';
import { dateWindowAroundToday, toParaBankDate } from '../../shared/utils/dates';
import { formatCurrency, parseCurrency, toCents } from '../../shared/utils/money';
import { throttle } from '../../src/api/http';

test.describe('Framework helpers', { tag: '@unit' }, () => {
  test('UNIT_MONEY_001: currency text parses to numbers', () => {
    expect(parseCurrency('$1,234.50')).toBe(1234.5);
    expect(parseCurrency('-$5.00')).toBe(-5);
    expect(parseCurrency('($5.00)')).toBe(-5);
    expect(() => parseCurrency('N/A')).toThrow('Not a currency amount');
  });

  test('UNIT_MONEY_002: formatting matches the UI and cents avoid float drift', () => {
    expect(formatCurrency(1234.5)).toBe('$1,234.50');
    expect(formatCurrency(-5)).toBe('-$5.00');
    expect(toCents(515.5 - 100.1)).toBe(toCents(415.4));
  });

  test('UNIT_DATE_001: dates use MM-dd-yyyy and the window spans a day each side', () => {
    expect(toParaBankDate(new Date(2026, 0, 5))).toBe('01-05-2026');
    expect(dateWindowAroundToday(new Date(2026, 11, 31, 12))).toEqual({
      from: '12-30-2026',
      to: '01-01-2027',
    });
  });

  test('UNIT_ENV_001: REST and SOAP URLs derive from one base URL', () => {
    const env = buildEnvironment('x', 'http://host:8080/parabank/', 5);

    expect(env.baseUrl).toBe('http://host:8080/parabank');
    expect(env.restUrl).toBe('http://host:8080/parabank/services/bank');
    expect(env.soapUrl).toBe('http://host:8080/parabank/services/ParaBank');
  });

  test('UNIT_ENV_002: ENV selects an environment and rejects unknown names', () => {
    const saved = { ENV: process.env.ENV, BASE_URL: process.env.BASE_URL };
    try {
      delete process.env.BASE_URL;
      process.env.ENV = 'local';
      expect(getEnvironment().baseUrl).toBe('http://localhost:8080/parabank');

      process.env.BASE_URL = 'http://other/parabank';
      expect(getEnvironment()).toMatchObject({
        name: 'local-custom',
        baseUrl: 'http://other/parabank',
      });

      process.env.ENV = 'nope';
      expect(() => getEnvironment()).toThrow("Unknown ENV 'nope'");
    } finally {
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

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

  test('UNIT_HTTP_001: throttle spaces consecutive requests apart', async () => {
    const start = Date.now();
    for (let i = 0; i < 4; i++) await throttle(50);
    // First slot is immediate, then three 50ms gaps
    expect(Date.now() - start).toBeGreaterThanOrEqual(140);
  });
});
