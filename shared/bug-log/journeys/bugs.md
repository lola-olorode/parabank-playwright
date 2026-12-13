# Bugs found by the browser journey tests

Tests: `tests/journeys/`

| ID      | What goes wrong                                                                                                                                            | How serious | Status       | Found      | Test that shows it                                   |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------ | ---------- | ---------------------------------------------------- |
| DEF-006 | The login page lets anyone in with any username and password, even ones that don't exist. Only happens when ParaBank's settings are switched to SOAP mode. | Critical    | Not resolved | 8 Dec 2026 | `registration-and-login.journey.spec.ts` › LOGIN_003 |

The bill pay journey also runs into DEF-007 (a bill payment that says it worked but moves no
money). It is logged in [hybrid/](../hybrid/bugs.md), because the hybrid test is the one that
checks the money really moved.
