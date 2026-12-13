# Bugs found by the hybrid (API + browser) tests

Tests: `tests/hybrid/`

| ID      | What goes wrong                                                                                                                                                                             | How serious | Status       | Found      | Test that shows it                |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------ | ---------- | --------------------------------- |
| DEF-007 | Paying a bill in the browser says "Bill Payment Complete", but no money leaves the account and the payment isn't recorded. Only happens when ParaBank's settings are switched to SOAP mode. | High        | Not resolved | 8 Dec 2026 | `api-and-ui.spec.ts` › HYBRID_004 |

Checked on 13 Dec 2026 with ParaBank in REST-JSON mode: bill pay worked correctly there.
So HYBRID_004 is expected to fail only in SOAP mode, and runs as a normal test in every
other mode.
