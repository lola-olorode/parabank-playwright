# Bugs found by the browser journey tests

Tests: `tests/journeys/`

| ID      | What goes wrong                                                                                                                                                                                                                    | How serious | Status       | Found       | Test that shows it                                   |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------ | ----------- | ---------------------------------------------------- |
| DEF-006 | The login page lets anyone in with any username and password, even ones that don't exist. Only happens when ParaBank's settings are switched to SOAP mode.                                                                         | Critical    | Not resolved | 8 Dec 2026  | `registration-and-login.journey.spec.ts` › LOGIN_003 |
| DEF-008 | Logging in with a wrong password shows "An internal error has occurred" instead of "The username and password could not be verified". It doesn't let you in. Only happens when ParaBank's settings are switched to REST-JSON mode. | Low         | Not resolved | 13 Dec 2026 | `registration-and-login.journey.spec.ts` › LOGIN_003 |

LOGIN_003 is expected to fail only in the modes listed above. In the default mode, or any
mode it hasn't been seen in yet, it runs as a normal test.

The bill pay journey also runs into DEF-007 (a bill payment that says it worked but moves no
money). It is logged in [hybrid/](../hybrid/bugs.md), because the hybrid test is the one that
checks the money really moved.
