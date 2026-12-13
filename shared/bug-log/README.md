# Bug log

Every bug found while testing ParaBank, written in plain English, with its status.
The bugs are grouped by the kind of test that found them:

| Folder                        | Bugs found by                                            |
| ----------------------------- | -------------------------------------------------------- |
| [api/](api/bugs.md)           | REST and SOAP API tests (`tests/api/`)                   |
| [hybrid/](hybrid/bugs.md)     | Tests that mix the API and the browser (`tests/hybrid/`) |
| [journeys/](journeys/bugs.md) | Browser journey tests (`tests/journeys/`)                |
| [unit/](unit/bugs.md)         | Unit tests of the framework itself (`tests/unit/`)       |

## Status

- **Not resolved**: the bug is still there.
- **Resolved**: the bug has been fixed and the test that found it now passes.
- **Worked around**: the bug is still in ParaBank, but the tests handle it so it doesn't
  stop them running. It still counts as a bug.

## How to log a new bug

1. Add a row to the `bugs.md` in the folder of the test that found it.
2. Give it the next free ID (`DEF-` plus a number; IDs are shared across all folders).
3. Describe what goes wrong in plain words, as a user or tester would see it.
4. Name the test that shows it. If the bug is still there, mark that test with
   `test.fail()` and the `@known_defect` tag, so the run stays green until it is fixed.
5. When a bug is fixed, change its status to **Resolved**, add the date, and remove the
   `test.fail()` marker from its test.

`pnpm test:defects` runs every test that is linked to an open bug.
