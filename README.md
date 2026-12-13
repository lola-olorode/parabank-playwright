# ParaBank: Playwright Test Automation Framework (TypeScript)

[![Automated Test Suite](https://github.com/lola-olorode/parabank-playwright/actions/workflows/tests.yml/badge.svg)](https://github.com/lola-olorode/parabank-playwright/actions/workflows/tests.yml)

Automated tests for [ParaBank](https://parabank.parasoft.com/parabank/index.htm), a demo
online bank. One Playwright + TypeScript framework tests the bank in three ways: through
the website, through its REST API and through its SOAP web service. Some tests use two of
these at once, to check they all agree.

It uses the Page Object Model, reusable flows, test data in JSON files, and unit tests
for the framework's own code.

## What's being tested

| Area                     | What the tests check                                                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Website**              | Sign-up, log in and out, accounts overview, opening an account, transfers, bill pay, searching transactions, loans, updating details |
| **REST API**             | The same banking actions, plus how the API handles mistakes (unknown IDs, missing or bad input) and JSON vs XML replies              |
| **SOAP API**             | Every banking operation, the service's published contract (WSDL), and its error replies                                              |
| **REST vs SOAP**         | Both give exactly the same answers for the same customer, accounts and transactions                                                  |
| **API and website**      | A change made through the API shows up on the website, and a change made on the website shows up in the API                          |
| **The framework itself** | Unit tests for its own helper code: money and dates, test data, settings, SOAP messages                                              |
| **Bugs found**           | Real bugs found while building this suite, logged in [shared/bug-log/](shared/bug-log/README.md)                                     |

## How it's organized

```
parabank-playwright/
├── src/
│   ├── api/
│   │   ├── rest-client.ts         # Typed REST client, one method per endpoint
│   │   ├── soap-client.ts         # SOAP envelope builder/parser + typed operations
│   │   ├── registration.ts        # Creates customers via the web form (no API for it)
│   │   ├── http.ts                # Paces requests and retries when the server is busy
│   │   └── models.ts              # Customer/Account/Transaction shared by REST and SOAP
│   ├── components/                # Left-panel login box and account-services menu
│   ├── flows/auth.flow.ts         # Register / log in / log out journeys
│   └── pages/                     # One class per screen (Page Object Model)
├── shared/
│   ├── base-page.ts               # Visible-title/error locators, AJAX-select waits
│   ├── base-flow.ts               # Named report steps + step logging
│   ├── environments.ts            # prod / local / BASE_URL switching
│   ├── fixtures.ts                # rest, soap, customer, signedInCustomer
│   ├── bug-log/                   # Bugs found, by test type, with status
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

## How it works

- **A new customer for every test.** The public demo is shared with everyone, so each
  test signs up its own customer. That way it knows exactly what every balance should be.
- **Fast setup.** Customers are created behind the scenes in about a second and are
  already logged in when the test starts. The sign-up form itself is tested once, in its
  own journey.
- **Page Object Model.** Each screen has its own class, so the tests read like the steps
  a user would take: open the page, enter the amount, click "Transfer".
- **One journey per feature, with numbered steps.** Each website test follows one feature
  from start to finish. Every check has an ID (for example `XFER_003`) that shows up in
  the reports, so a failure points straight to the step that broke.
- **REST and SOAP compared directly.** Both are turned into the same data format, so a
  test can check that the two give identical answers.
- **Money checked in cents.** This avoids rounding errors when adding up balances.
- **Bugs stay in the suite.** A test that exposes a bug is marked as expected to fail. The
  run stays green while the bug is there, and tells us when it has been fixed.
- **Runs on GitHub.** Every change runs the full suite against a private copy of ParaBank,
  after checking formatting, code style and types.

## Bugs found

Bugs were found while building this suite. Each one is logged, in plain English and with
its status, in the bug log: [shared/bug-log/](shared/bug-log/README.md). It is split into
folders by the kind of test that found the bug (API, hybrid, journeys and unit).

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
each test registered and any retries.
