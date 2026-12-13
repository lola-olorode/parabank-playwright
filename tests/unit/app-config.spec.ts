/**
 * Unit tests for reading ParaBank's runtime configuration. No network:
 * fixtures/admin-page.html is admin.htm as captured from the public demo
 * on 2026-12-08, when it had been switched to SOAP mode with a $90 deposit.
 */

import fs from 'fs';
import path from 'path';
import { test, expect } from '@playwright/test';
import { DEFAULT_CONFIG, configDrift, parseAdminPage } from '../../src/api/app-config';

const adminPage = fs.readFileSync(path.join(__dirname, 'fixtures', 'admin-page.html'), 'utf-8');

test.describe('App configuration', { tag: '@unit' }, () => {
  test('UNIT_CONFIG_001: the admin page parses into a configuration', () => {
    expect(parseAdminPage(adminPage)).toEqual({
      accessMode: 'soap',
      initialBalance: 515.5,
      minimumBalance: 90,
      loanProvider: 'ws',
      loanProcessor: 'funds',
      loanProcessorThreshold: 20,
    });
  });

  test('UNIT_CONFIG_002: drift from the defaults is reported per setting', () => {
    expect(configDrift(DEFAULT_CONFIG)).toEqual([]);
    expect(configDrift(parseAdminPage(adminPage))).toEqual([
      'accessMode=soap (default jdbc)',
      'minimumBalance=90 (default 100)',
    ]);
  });

  test('UNIT_CONFIG_003: a page that is not the admin page is rejected', () => {
    expect(() => parseAdminPage('<html>error code: 1015</html>')).toThrow(
      'Could not read the configuration',
    );
  });
});
