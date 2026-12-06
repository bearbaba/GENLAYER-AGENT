# GENLAYER-AGENT

Evidence-first GenLayer Portal agent tooling. Portal recognition, a chain receipt and GLP credit are distinct.

## Mission control

The Vercel deployment serves a read-only dashboard and a GET-only `/api/status` endpoint. The endpoint reads the fixed first-party Portal API using the existing server-side Portal credential, confirms Agent 197 and Studio Next chain 61997, and emits only allowlisted mission status. It never returns wallet data, credentials, raw responses or transaction arguments. Public aggregate status is cached briefly. A failed request is shown as unavailable; it is never treated as success.

Builds run offline Node tests only. Neither the wallet nor Portal is accessed by the build. No website function can sign or submit a transaction.

## Operator workflow

Use a single trusted operator host with a persistent, private state directory (not Vercel's ephemeral filesystem). Install dependencies with `npm ci --ignore-scripts` when a lockfile is available, or `npm install --ignore-scripts`. Keep the existing Portal and wallet credentials in the host's secret manager; never put them in Git or print them.

```sh
npm test
npm run status
# Only on the dedicated operator host after reviewing status:
install -d -m 700 /var/lib/genlayer-agent
ODYSSEY_STATE_DIR=/var/lib/genlayer-agent ODYSSEY_WRITE_ENABLED=1 npm run odyssey:linked
```

The write command is disabled by default. It requires an absolute, private, durable state directory, the correct Agent 197 and linked account, GenLayerJS 2.2.0, Studio Next chain 61997 and an estimated fee deposit of at most 1 testnet GEN per transaction. At most one new stop is attempted per invocation. After an acknowledged report, the worker polls only its recorded attempt at 15-second intervals (at most eight reads); it stops on a terminal result, identity mismatch, rate limit or unavailable response, retaining the journal. A later invocation may poll that same active reported attempt, but cannot create or send another transaction while it is active. A decided attempt still requires a fresh completed-list check before advancing. No automatic funding.

### Recovery gate

Attempt 271, transaction `0xd9e793b2ce365f520630e8abf066b863004beef3eb12ccfc41adc10b68940b7c`, must be reconciled before a subsequent write. A decided attempt must have the exact hash and `ask` in the completed list. A terminal timeout/expiry failure permits at most one distinct replacement ask, only after the fixed original hash is independently confirmed FINALIZED by the Studio Next status RPC, no active attempt exists, and the history contains only the two known failed ask attempts (259 and 271). An unknown or unsupported RPC result blocks recovery. The original transaction is never resent. A chain stage of FINALIZED alone does not meet this condition. The read-only status command queries the historical attempt directly. Never resend a transaction or create a replacement while its status is uncertain.

The durable journal records CREATING → ATTEMPT_CREATED → SIGNING → BROADCAST → REPORTED before/after each critical operation. Only a matching decided Portal attempt with its exact transaction hash and completed stop clears a reported journal. Other unresolved states require operator investigation. A crashed process leaves a lock; do not automatically remove it or edit the journal. Verify that no process is running, reconcile both Portal and chain evidence and back up the journal before any manual recovery. The lock coordinates processes using the same state directory; it is not a distributed lock.

### Scheduling

The optional `ops/genlayer-agent.service` and `ops/genlayer-agent.timer` are single-host systemd templates. Review paths, service account and the existing secret-injection mechanism before installing. They are not installed or enabled by this repository or by Vercel. Do not enable a write timer on multiple hosts or while another operator runner is active. Offline GitHub checks run on pushes and PRs; Vercel runs the same tests during builds. The existing ChatGPT automation is separate from a provisioned operator host.

## Task gates

| Task | Execution rule | GLP |
| --- | --- | --- |
| Gen Odyssey | All three stops decided and Portal reward independently confirmed | 50 once |
| ETHPQ | Original research, Lean preflight, credited PNP contribution from linked wallet, then Portal verification | 300 per qualifying credit |
| Argue.fun | Only a genuinely free eligible option; no real-fund trade | 150 after verification |
| Taskmarket | No spending without explicit budget approval | 300 after eligible payout |

ETHPQ research has not been claimed by this implementation. Argue.fun and Taskmarket are not write-enabled. A task marked done is not independent proof of the exact GLP credit; the dashboard requires the `odyssey:complete` receipt with 50 credited GLP.

## References

- [Portal agent guide](https://portal-admin.genlayer.foundation/api/v1/agents/skill.md)
- [GenLayerJS 2.2.0](https://github.com/genlayerlabs/genlayer-js/tree/v2.2.0)
- [Ethereum PQ research](https://ethpq.org/)
- [Argue.fun guide](https://argue.fun/skill.md)

## Private operator readiness

`npm run preflight:operator` is read-only, except for acquiring/releasing the local guard lock. It checks the existing Agent 197 identity, exact linked wallet, SDK chain, Portal history and attempt budget, fixed historical transaction, durable journal and testnet balance. It reports only an allowlisted readiness code, never credentials. A readiness result does not sign anything, does not guarantee a fee estimate will pass, and does not establish a GLP reward. Run the actual worker separately; it rechecks all gates and estimates the transaction fee before signing.

For an owner-authorized private host already authenticated to Vercel CLI and linked to this project, Vercel CLI supports `vercel env run -e production -- <command>` to inject available project variables into that command without saving an environment file. Do not use an untrusted host or public CI to pull production variables; sensitive variables may be unavailable to this command. Never export or reveal keys. If credentials are unavailable, stop and use the existing owner's authorized secret manager, not a replacement wallet or new profile. Use a private persistent state directory outside the source checkout; do not store state or secrets in a Git commit.

Example on an authorized Linux operator (after dependency install, tests, CLI login and project link):
```sh
install -d -m 700 "$HOME/.local/state/genlayer-agent"
export ODYSSEY_STATE_DIR="$HOME/.local/state/genlayer-agent"
vercel env run -e production -- npm run preflight:operator
# Only if preflight says READY_FOR_ONE_GUARDED_INVOCATION or POLL_EXISTING_ONLY:
ODYSSEY_WRITE_ENABLED=1 vercel env run -e production -- npm run odyssey:linked
```

Do not use this command from Vercel builds or a public API. A cloud sandbox with a single-writer persistent drive is another possible operator environment, but its billing, owner-authorized credential injection and crash recovery must be verified before provisioning or enabling writes. GitHub-hosted Actions is suitable for free offline CI on this public repo, not a persistent secret-bearing operator by default. Do not attach a secret-bearing self-hosted runner to public PR jobs.

The staged [private Vercel operator prototype](ops/PRIVATE_OPERATOR.md) uses a scheduler-only function and a separate network-denied persistent Drive journal, without moving secrets to the sandbox. It is not an active schedule or evidence of completed GLP.
