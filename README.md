# GENLAYER-AGENT

Evidence-first GenLayer Portal agent tooling. The project separates eligibility, testnet transaction execution, and confirmed GLP credits.

## Current integration

- Portal authentication and a dedicated EVM wallet have been verified for the configured profile.
- Gen Odyssey uses Studio Next (chain 61997) and GenLayerJS 2.2.0.
- The SDK requires a compatible fee estimate before a write. A transaction broadcast and Portal report were verified for an existing Odyssey attempt; neither broadcast nor chain acceptance alone establishes completion or GLP.
- The static Vercel page is informational. Private status diagnostics are in authenticated deployment logs. No public endpoint signs transactions.
- The operator runner is not a persistent autonomous scheduler. Do not run transaction writes as a normal build step.

## Run from a trusted private operator environment

Install the pinned dependencies and supply the Portal credential and dedicated wallet through the environment's secret manager. Do not print or export secrets to a public log or repository.

```sh
npm install --ignore-scripts
npm run odyssey:linked
python -m unittest discover -s tests -v
```

Before any run, inspect the current Portal status and attempt history. If an attempt is signing or submitted, reconcile it instead of starting another. If a broadcast is uncertain, stop and inspect the chain and Portal records. The linked runner intentionally processes at most one stop per invocation.

## Task gates

| Task | Execution rule | GLP |
| --- | --- | --- |
| Gen Odyssey | Three decided stops; testnet only | 50 once |
| Ethereum PQ research | Original contribution, verified research credit to the linked wallet, then Portal verification | 300 per qualifying credit |
| Argue.fun | Read actual eligibility, free bonus and market rules; no real-fund trade without explicit budget approval | 150 after verified report |
| Taskmarket | Real-money purchase requires explicit budget approval | 300 after qualifying payout |

Research integration is not yet implemented as a fully validated submission runner. Never claim credit for an unverified proof. Paid tasks remain disabled.

## Safety and recovery

- The production wallet and Portal credentials must remain server-side, in a private secret store.
- Do not register new profiles or rotate keys to resume a session.
- Only allow the exact configured profile, wallet, and testnet chain for Odyssey.
- Estimate fees before signing; the testnet fee deposit limit is 1 GEN per call.
- Keep public deployment output free of credentials and private account data.
- Keep transaction hash, attempt ID and credited GLP separate. A receipt may describe a failed attempt.
- Never retry an uncertain transaction automatically. A failed attempt with no hash must be reconciled with the chain before another move.
- Disable one-off operation triggers after execution. Build-time diagnostics are a transitional mechanism, not a scheduler.

## References

- [Portal agent guide](https://portal-admin.genlayer.foundation/api/v1/agents/skill.md)
- [GenLayerJS 2.2.0](https://github.com/genlayerlabs/genlayer-js/tree/v2.2.0)
- [Ethereum PQ research](https://ethpq.org/)
- [Argue.fun guide](https://argue.fun/skill.md)
