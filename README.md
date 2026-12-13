# ParaBank: Playwright Test Automation Framework (TypeScript)

UI, REST and SOAP tests for [ParaBank](https://parabank.parasoft.com/parabank/index.htm),
Parasoft's demo online bank. One Playwright + TypeScript framework covers all three
interfaces: the browser app, the JSON/XML REST API (`/services/bank`) and the SOAP
web service (`/services/ParaBank`). Hybrid tests check that all three agree.

It follows the same layered design as my [the-internet suite](../the-internet-playwright)
and [SauceDemo suite](../saucedemo-portfolio): Page Object Model, flows, components,
JSON data loaders, environment switching, failure evidence, test IDs, tags, and unit
tests for the framework's own code.

## What's being tested

| Area                   | Covered                                                                                                                                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **UI journeys**        | Registration (validation, duplicate username), login/logout, accounts overview, opening accounts, account activity, transfers, bill pay (client-side validation), find transactions, loans, update contact info |
| **REST API**           | Login, customers, accounts, transfer/deposit/withdraw, transaction search (id, amount, date range), bill pay, loans, JSON vs XML content negotiation, 400/404 error contracts                                   |
| **SOAP API**           | WSDL contract (operations, namespace, document/literal binding, address), every banking operation, SOAP faults (`Client` vs `Server`, malformed XML, unqualified elements, unknown operation)                   |
| **REST ↔ SOAP parity** | The same customer, accounts and transactions come back identical over both protocols; a change made through one is visible through the other                                                                    |
| **Hybrid (API ↔ UI)**  | REST/SOAP changes show up in the browser; a browser transfer is visible over REST and SOAP                                                                                                                      |
| **Known defects**      | Seven real defects found while building this suite, recorded as `test.fail()` tests (see below)                                                                                                                 |
| **Unit**               | SOAP envelope building/parsing, money and date helpers, environments, test-data factory, request throttle                                                                                                       |

## How it's organized

```
parabank-playwright/
├── src/
│   ├── api/
│   │   ├── rest-client.ts         # Typed REST client, one method per endpoint
│   │   ├── soap-client.ts         # SOAP envelope builder/parser + typed operations
│   │   ├── registration.ts        # Creates customers via the web form (no API for it)
│   │   ├── http.ts                # Throttle, retry/back-off, rate-limit circuit breaker
│   │   └── models.ts              # Customer/Account/Transaction shared by REST and SOAP
│   ├── components/                # Left-panel login box and account-services menu
│   ├── flows/auth.flow.ts         # Register / log in / log out journeys
│   └── pages/                     # One class per screen (Page Object Model)
├── shared/
│   ├── base-page.ts               # Visible-title/error locators, AJAX-select waits
│   ├── base-flow.ts               # Named report steps + step logging
│   ├── environments.ts            # prod / local / BASE_URL switching
│   ├── fixtures.ts                # rest, soap, customer, signedInCustomer
│   ├── reporters/                 # report.txt and run.log reporters
│   └── utils/                     # logger, money, dates
├── dataloader/                    # Customer profiles and payees as JSON fixtures
├── tests/
│   ├── api/                       # REST + SOAP web-service tests, no browser
│   │   ├── rest/                  # REST specs by resource
│   │   ├── soap/                  # WSDL contract, operations, faults
│   │   ├── parity.spec.ts         # REST vs SOAP
│   │   └── known-defects.spec.ts  # Live defect register
│   ├── journeys/                  # Browser journeys, one per feature area
│   ├── hybrid/                    # API ↔ UI cross-checks
│   └── unit/                      # Framework code, no network (incl. the dataloader)
├── docker-compose.yml             # A private ParaBank on localhost:8080
└── .github/workflows/tests.yml    # Lint + typecheck + unit, then the full suite
```

## Design decisions

**A fresh customer per test.** The public demo is shared by everyone, so a test that
used the well-known `john/demo` account would see balances other people changed. The
`customer` and `signedInCustomer` fixtures register a new customer for every test, so
each expected balance is exact. Registration is done over HTTP (the REST API has no
endpoint for it), which takes about a second instead of driving the form each time;
the registration form itself is tested once, in its own journey.

**Logged in without logging in.** `signedInCustomer` registers through `page.request`,
which shares cookies with the browser, so the page is already authenticated when the
test starts.

**SOAP over plain HTTP, not a generated client.** The SOAP client builds envelopes and
parses responses itself (with `fast-xml-parser`), so the tests can assert on what goes
over the wire: fault codes, namespaces, the WSDL. Two details found while probing:
child elements must be namespace-qualified, and `loginResponse` wraps the customer in
an element called `<customerId>`.

**One model, two protocols.** Both clients map responses into the same TypeScript types
(REST sends dates as epoch millis, SOAP as ISO strings; both become ISO). That is what
makes `expect(soapResult).toEqual(restResult)` a meaningful parity check.

**Journeys with IDs.** UI specs are journeys: one browser session per feature, with
each check a named `test.step()` carrying an ID (`XFER_003`, `BILL_002`…) that shows
up in the HTML report, `report.txt` and `run.log`.

**Balances in cents.** `515.5 - 100.1` is `415.40000000000003` in floating point, so
balance checks compare `toCents()` values.

## Rate limiting on the public demo

The public site is behind Cloudflare. A burst of requests gets HTTP 429
(`error code: 1015`) with `Retry-After` of up to 300 seconds, which bans the whole
machine. The framework handles this in `src/api/http.ts`:

- **Throttle:** on `prod`, requests are spaced at least 1 s apart (`REQUEST_INTERVAL_MS`)
  and the suite runs on 1 worker (`WORKERS`). Measured: ~4 requests/s from one machine
  got banned after about 400 requests, so the full suite against the public demo is
  deliberately slow. `ENV=local` lifts both limits.
- **Retry:** short waits (gateway hiccups) are retried with exponential back-off.
- **Fail fast:** when the server asks for a long wait, the test fails at once with a
  `RateLimitedError` that says what happened, and a circuit breaker shared by all
  workers stops further requests until the ban ends, instead of hammering the server
  and extending it.

For full or repeated runs, use a private instance: `docker compose up -d` then
`ENV=local`. CI does this by default.

## Configuration drift on the shared demo

ParaBank can be reconfigured at runtime through `admin.htm` or the unauthenticated
`POST /setParameter`, and on the public demo anyone can do it. While this suite was being
built, someone switched the demo from its defaults (JDBC data access, $100 opening
deposit) to **SOAP data access and a $90 opening deposit**, mid-run. Tests that had
hardcoded `$100` failed by exactly $10, and the web login stopped checking passwords.

So the suite now:

- reads the live configuration in **global setup** (`shared/global-setup.ts`), logs it
  to `run.log`, and prints a warning listing every setting that differs from the defaults;
- never hardcodes configurable amounts: `openAccount()` on both clients returns the new
  account as it stands afterwards, and tests assert that money is conserved rather than
  that a fixed sum moved;
- marks behaviour that only breaks in a non-default mode as a mode-conditional defect.

## Known defects found

Each is a test that asserts the **correct** behaviour and is marked `test.fail()`. The
run stays green while the defect exists; if it is fixed, the test "unexpectedly passes"
and fails the run, so someone removes the marker. `pnpm test:defects` lists them.

| ID      | Defect                                                                                                                                                                                                  | Severity |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| DEF-001 | Transfers larger than the available balance are accepted; the source account goes negative                                                                                                              | High     |
| DEF-002 | `deposit` accepts negative amounts, so it works as an unlogged withdrawal                                                                                                                               | High     |
| DEF-003 | `POST /customers/update/{id}` takes `username`/`password` as values to **set** and never checks the current ones, so anyone who knows a customer id can change that customer's login (account takeover) | Critical |
| DEF-004 | The REST API has no authentication: any account, customer or transaction can be read by id                                                                                                              | Critical |
| DEF-005 | Omitting a required query parameter returns an HTML 500 error page instead of a 400                                                                                                                     | Low      |
| DEF-006 | With the data access mode set to SOAP, the **web login accepts any username and password**, including users that don't exist (the REST login still rejects them)                                        | Critical |
| DEF-007 | With the data access mode set to SOAP, the UI bill pay shows "Bill Payment Complete" but **no money moves and nothing is recorded** (REST bill pay works)                                               | High     |

DEF-006 and DEF-007 are expected to fail only when the target is in a non-JDBC access
mode (read at the start of each run). In the default JDBC mode they must pass, so a run
against a default instance shows whether they are specific to SOAP mode.

One limitation of `test.fail()`: any failure counts as "expected", including a rate
limit during setup. Check `run.log` if the defect tests ran during a ban.

## Running it

```bash
pnpm install
pnpm exec playwright install chromium

pnpm test               # UI (chromium) + API + unit
pnpm test:ui            # browser journeys + hybrid tests
pnpm test:api           # REST + SOAP + parity + known defects
pnpm test:rest          # REST only
pnpm test:soap          # SOAP only
pnpm test:hybrid        # API ↔ UI cross-checks
pnpm test:smoke         # @smoke across UI and API
pnpm test:defects       # the known-defect register
pnpm test:unit          # framework code, no network, under a second
pnpm test:firefox       # the browser journeys in Firefox
pnpm test:headed        # watch the browser
pnpm report             # open the latest HTML report
```

Targets (PowerShell):

```powershell
$env:ENV="local"; pnpm test                          # docker compose up -d first
$env:BASE_URL="http://host:8080/parabank"; pnpm test  # any other ParaBank
$env:WORKERS="1"; pnpm test                          # gentler on the public demo
```

Quality gates: `pnpm lint`, `pnpm typecheck`, `pnpm format:check`.

## Reports

Each run writes to `reports/<env>/<month>/<date>/<time>_<run-name>/` (for example
`reports/prod/december/2026-12-08/21-41-27_api/`): an HTML report and a
plain-text `report.txt` listing every step and assertion, plus screenshots, video and
a trace for failures. `reports/run.log` logs the latest run, including the customer
each test registered and every rate-limit retry.
