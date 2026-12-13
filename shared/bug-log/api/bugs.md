# Bugs found by the API tests

Tests: `tests/api/`

| ID      | What goes wrong                                                                                                                        | How serious | Status        | Found       | Test that shows it                                                                  |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------- | ----------- | ----------------------------------------------------------------------------------- |
| DEF-001 | You can transfer more money than the account has. The account goes below zero.                                                         | High        | Not resolved  | 8 Dec 2026  | `known-defects.spec.ts` › DEF-001                                                   |
| DEF-002 | You can deposit a negative amount. This quietly takes money out of the account.                                                        | High        | Not resolved  | 8 Dec 2026  | `known-defects.spec.ts` › DEF-002                                                   |
| DEF-003 | Anyone who knows a customer's ID can change that customer's username and password, without knowing the old password.                   | Critical    | Not resolved  | 8 Dec 2026  | `known-defects.spec.ts` › DEF-003                                                   |
| DEF-004 | The API never asks who you are. Anyone can read any account, customer or transaction just by its ID.                                   | Critical    | Not resolved  | 8 Dec 2026  | `known-defects.spec.ts` › DEF-004                                                   |
| DEF-005 | Leaving out a required value gives a server crash page instead of a clear "bad request" message.                                       | Low         | Not resolved  | 8 Dec 2026  | `known-defects.spec.ts` › DEF-005                                                   |
| DEF-008 | When several people sign up at the same moment, ParaBank sometimes says "This username already exists" for a username nobody has used. | Medium      | Worked around | 13 Dec 2026 | Seen in CI; sign-up now tries again with a new username (`src/api/registration.ts`) |
| DEF-009 | When several accounts are opened at the same moment, opening one sometimes fails with a server error.                                  | Medium      | Worked around | 13 Dec 2026 | Seen in CI (PARITY_003, SOAP_ACCT_002); passes when the test is retried             |

## Problems in our own test setup

| What went wrong                                                                                                       | Status   | Fixed       |
| --------------------------------------------------------------------------------------------------------------------- | -------- | ----------- |
| On GitHub, every test that needs a customer failed: sign-up didn't work because the test server's database was empty. | Resolved | 13 Dec 2026 |
