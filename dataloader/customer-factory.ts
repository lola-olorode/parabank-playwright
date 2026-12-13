/**
 * Customer and payee test data.
 *
 * Profiles live in fixtures/*.json; the factory stamps each one with a
 * unique username and SSN so every test gets its own customer. That matters
 * on the public demo, which everyone shares: a test that reused "john/demo"
 * would see balances other people changed, and would change them in turn.
 */

import fs from 'fs';
import path from 'path';
import type { CustomerProfile, Payee } from '../src/api/models';

type ProfileTemplate = Omit<CustomerProfile, 'username' | 'ssn'>;

const FIXTURES = path.join(__dirname, 'fixtures');

function readJson<T>(file: string): Record<string, T> {
  return JSON.parse(fs.readFileSync(path.join(FIXTURES, file), 'utf-8'));
}

function pick<T>(records: Record<string, T>, key: string, kind: string): T {
  if (!(key in records)) {
    throw new Error(`No ${kind} named '${key}'. Available: ${Object.keys(records).join(', ')}`);
  }
  return structuredClone(records[key]);
}

let counter = 0;

/**
 * A username no other test (or other person on the demo site) will have:
 * prefix + base-36 time + worker/process id + per-process counter.
 */
export function uniqueUsername(prefix = 'qa'): string {
  const time = Date.now().toString(36);
  const worker = (process.env.TEST_WORKER_INDEX ?? String(process.pid % 100)).padStart(2, '0');
  counter += 1;
  return `${prefix}${time}${worker}${counter.toString(36)}`;
}

/** A random, well-formed (not real) SSN: 9xx is never issued */
export function randomSsn(): string {
  const digits = (n: number) =>
    Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');
  return `9${digits(2)}-${digits(2)}-${digits(4)}`;
}

export function getProfileTemplate(key = 'default'): ProfileTemplate {
  return pick(readJson<ProfileTemplate>('customers.json'), key, 'customer profile');
}

/** A complete, unique registration profile based on a fixture template */
export function newCustomerProfile(
  key = 'default',
  overrides: Partial<CustomerProfile> = {},
): CustomerProfile {
  return {
    ...getProfileTemplate(key),
    username: uniqueUsername(),
    ssn: randomSsn(),
    ...overrides,
  };
}

export function getPayee(key = 'utility'): Payee {
  return pick(readJson<Payee>('payees.json'), key, 'payee');
}
