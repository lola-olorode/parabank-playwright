/**
 * Unit tests for the framework's helpers: money, dates, environments and
 * request throttling. No network. The dataloader has its own file, dataloader.spec.ts.
 */

import { test, expect } from '@playwright/test';
import { buildEnvironment, getEnvironment } from '../../shared/environments';
import { dateWindowAroundToday, toParaBankDate } from '../../shared/utils/dates';
import { formatCurrency, parseCurrency, toCents } from '../../shared/utils/money';
import { throttle } from '../../src/api/http';

test.describe('Framework helpers', { tag: '@unit' }, () => {
  test('UNIT_MONEY_001: currency text parses to numbers', () => {
    // Check money text such as "$1,234.50" turns into a number
    expect(parseCurrency('$1,234.50')).toBe(1234.5);
    // Check both ways of writing a negative amount are understood
    expect(parseCurrency('-$5.00')).toBe(-5);
    expect(parseCurrency('($5.00)')).toBe(-5);
    // Check text that isn't money is refused
    expect(() => parseCurrency('N/A')).toThrow('Not a currency amount');
  });

  test('UNIT_MONEY_002: formatting matches the UI and cents avoid float drift', () => {
    // Check numbers are written as money the same way the website shows them
    expect(formatCurrency(1234.5)).toBe('$1,234.50');
    expect(formatCurrency(-5)).toBe('-$5.00');
    // Check sums in cents don't suffer from rounding errors
    expect(toCents(515.5 - 100.1)).toBe(toCents(415.4));
  });

  test('UNIT_DATE_001: dates use MM-dd-yyyy and the window spans a day each side', () => {
    // Check dates are written month-day-year, as ParaBank expects
    expect(toParaBankDate(new Date(2026, 0, 5))).toBe('01-05-2026');
    // Check the search window runs from the day before to the day after, even across a new year
    expect(dateWindowAroundToday(new Date(2026, 11, 31, 12))).toEqual({
      from: '12-30-2026',
      to: '01-01-2027',
    });
  });

  test('UNIT_ENV_001: REST and SOAP URLs derive from one base URL', () => {
    // Build the settings from one base address
    const env = buildEnvironment('x', 'http://host:8080/parabank/', 5);

    // Check the REST and SOAP addresses are worked out from it correctly
    expect(env.baseUrl).toBe('http://host:8080/parabank');
    expect(env.restUrl).toBe('http://host:8080/parabank/services/bank');
    expect(env.soapUrl).toBe('http://host:8080/parabank/services/ParaBank');
  });

  test('UNIT_ENV_002: ENV selects an environment and rejects unknown names', () => {
    // Remember the current settings so they can be put back afterwards
    const saved = { ENV: process.env.ENV, BASE_URL: process.env.BASE_URL };
    try {
      delete process.env.BASE_URL;
      // Choose the local environment and check its address
      process.env.ENV = 'local';
      expect(getEnvironment().baseUrl).toBe('http://localhost:8080/parabank');

      // Give a custom address and check it is used instead
      process.env.BASE_URL = 'http://other/parabank';
      expect(getEnvironment()).toMatchObject({
        name: 'local-custom',
        baseUrl: 'http://other/parabank',
      });

      // Choose an environment that doesn't exist and check it is refused
      process.env.ENV = 'nope';
      expect(() => getEnvironment()).toThrow("Unknown ENV 'nope'");
    } finally {
      // Put each setting back the way it was
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  test('UNIT_HTTP_001: throttle spaces consecutive requests apart', async () => {
    // Note the start time
    const start = Date.now();
    // Ask to send 4 requests in a row, at most one every 50ms
    for (let i = 0; i < 4; i++) await throttle(50);
    // First slot is immediate, then three 50ms gaps
    // Check they were spaced out rather than sent all at once
    expect(Date.now() - start).toBeGreaterThanOrEqual(140);
  });
});
