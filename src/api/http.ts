/**
 * Low-level HTTP helpers shared by the REST and SOAP clients.
 *
 * The public ParaBank demo sits behind Cloudflare. A burst of requests gets
 * "error code: 1015" (HTTP 429) with Retry-After: 300, i.e. a five-minute
 * ban for the whole machine. So the clients:
 *   1. throttle: space requests at least REQUEST_INTERVAL_MS apart per worker
 *      (default 1s on prod, none elsewhere), staying under the limit;
 *   2. retry short waits with back-off, which absorbs a gateway blip;
 *   3. fail fast with a clear RateLimitedError when the server asks for a
 *      long wait, instead of sitting out the ban and timing out with a
 *      misleading error.
 */

import fs from 'fs';
import path from 'path';
import { type APIResponse } from '@playwright/test';
import { getEnvironment } from '../../shared/environments';
import { getLogger } from '../../shared/utils/logger';

const log = getLogger('http');

/** Statuses that mean "try again shortly", not "the request was wrong" */
const RETRYABLE = new Set([429, 502, 503, 504]);
/** Longest server-requested wait worth sitting out inside a test */
const MAX_RETRY_WAIT_MS = 20_000;

function requestIntervalMs(): number {
  if (process.env.REQUEST_INTERVAL_MS !== undefined) return Number(process.env.REQUEST_INTERVAL_MS);
  return getEnvironment().name.startsWith('prod') ? 1000 : 0;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let nextSlot = 0;
/**
 * When the server has told us to stay away until (epoch ms). Kept in a file,
 * not memory: Playwright replaces a worker process after every failed test,
 * and all workers share the one IP that got banned.
 */
const BAN_FILE = path.join('reports', '.rate-limited-until');

function bannedUntil(): number {
  try {
    return Number(fs.readFileSync(BAN_FILE, 'utf-8')) || 0;
  } catch {
    return 0;
  }
}

function recordBan(untilMs: number): void {
  fs.mkdirSync(path.dirname(BAN_FILE), { recursive: true });
  fs.writeFileSync(BAN_FILE, String(untilMs));
}

/** Reserves the next request slot for this worker process and waits for it */
export async function throttle(intervalMs = requestIntervalMs()): Promise<void> {
  if (intervalMs <= 0) return;
  const now = Date.now();
  const startAt = Math.max(now, nextSlot);
  nextSlot = startAt + intervalMs;
  if (startAt > now) await sleep(startAt - now);
}

export class RateLimitedError extends Error {
  constructor(description: string, status: number, retryAfterSeconds: number) {
    super(
      `${description} was rate-limited (HTTP ${status}, Retry-After ${retryAfterSeconds}s). ` +
        `This is the demo site's Cloudflare limit, not a product failure. Wait a few minutes, ` +
        `run fewer workers (WORKERS=1), raise REQUEST_INTERVAL_MS, or use ENV=local.`,
    );
    this.name = 'RateLimitedError';
  }
}

/**
 * Sends a request (throttled), retrying 429/5xx-gateway answers with
 * exponential back-off. Only infrastructure statuses are retried: a 400 or
 * a SOAP fault (500) is the application's answer and is returned as-is.
 */
export async function sendWithRetry(
  description: string,
  send: () => Promise<APIResponse>,
  { attempts = 4, baseDelayMs = 2000 } = {},
): Promise<APIResponse> {
  for (let attempt = 1; ; attempt++) {
    // Circuit breaker: once banned, don't keep knocking (that can extend the
    // ban); fail every request, in every worker, until the ban has passed.
    const banEnds = bannedUntil();
    if (Date.now() < banEnds) {
      throw new RateLimitedError(description, 429, Math.ceil((banEnds - Date.now()) / 1000));
    }
    await throttle();
    const response = await send();
    const status = response.status();
    if (!RETRYABLE.has(status)) return response;

    const retryAfter = Number(response.headers()['retry-after']) || 0;
    if (retryAfter * 1000 > MAX_RETRY_WAIT_MS) {
      recordBan(Date.now() + retryAfter * 1000);
      log.error(`${description} -> ${status}, Retry-After ${retryAfter}s: giving up`);
      throw new RateLimitedError(description, status, retryAfter);
    }
    if (attempt >= attempts) return response;

    const delay = retryAfter > 0 ? retryAfter * 1000 : baseDelayMs * 2 ** (attempt - 1);
    log.info(`${description} -> ${status}, retrying in ${delay}ms (${attempt}/${attempts})`);
    await sleep(delay);
  }
}

/** Thrown when a REST call that should succeed returns a non-2xx status */
export class ApiError extends Error {
  constructor(
    readonly description: string,
    readonly status: number,
    readonly body: string,
  ) {
    super(`${description} failed: HTTP ${status} ${body.slice(0, 300)}`);
    this.name = 'ApiError';
  }
}
