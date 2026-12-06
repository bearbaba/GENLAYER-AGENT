# Private Vercel operator — staged prototype, NOT active

This is a proposed separate operator runtime using the existing project's protected production credentials. It requires no new Portal profile, wallet, API key or signing URL. It does NOT run during Vercel builds and is not exposed through the public dashboard.

## Architecture

- Vercel Schedules static function target, with the only trigger `schedule/v1beta`; Vercel states this function has no public URL. The example config is not the active `vercel.json`.
- Existing production credentials remain inside the trusted Vercel function. It reuses the exact current Odyssey worker and all recovery/fee/history gates.
- A nonpersistent 1-vCPU Sandbox has no exposed ports and deny-all network policy. It receives no wallet key, Portal key, OIDC token, or arbitrary code input. It mounts a previously provisioned single-writer Drive solely to execute the fixed journal program.
- The approved Drive must have the exact identity recorded in server-side configuration, a private initialized state directory, a fixed marker, and a durable state file. Missing/corrupt state, a lock, a failed or uncertain filesystem operation, unexpected schedule, or wrong environment blocks execution. Lock is not auto-expired.
- Every potentially effectful operation is preceded by a durable journal acknowledgement; no second attempt is opened while a prior one is uncertain. The sandbox is stopped after each invocation, without a snapshot.
- Production writes need BOTH explicit nonsecret enable flags. In the current prototype the handler is outside `api/` and no schedule is declared.

## Required acceptance before deployment

1. Verify the account's actual plan/remaining included quota and no paid overages or upgrades. Vercel currently documents Hobby limits of 5,000 schedule runs/month, 5 h sandbox active CPU/month, and included Drive storage/read/write. An hourly schedule alone is under the schedule limit; this is not proof of account-specific free capacity. Do not provision a billable resource without approval.
2. Confirm no other operator is running. Provision one dedicated small Drive in iad1 only after billing is confirmed. Initialize the private `/odyssey-state/agent197` directory once, mode 0700, marker `GENLAYER-ODYSSEY-JOURNAL/1:197:61997`, journal `{"version":1,"phase":"CLEARED"}`, files mode 0600, and verify fsync/rename/persistence across separate sandbox sessions. Never reinitialize a lost or uncertain journal.
3. Pin official dependencies and review full dependency lock. Test the exact Vercel SDK method signatures and Drive identity fields. No production secret values in CI, sandbox or logs. Verify the function's build-output identifier and trigger privacy; direct HTTP invocation must not reach it. Keep all flags disabled during dry-run testing.
4. Only after successful integration tests and plan verification, move the handler to `api/private-operator.mjs` and merge the example schedule configuration. Set the fixed Drive name and ID as nonsecret configuration. Verify production is READY and scheduler runtime checks pass without writes. Activate only the explicit nonsecret flags after verifying the operator and current Portal status, never by changing credentials.
5. Run exactly one guarded invocation. Independently verify Portal and chain evidence. Do not resubmit an uncertain transaction. After all three stops and the exact 50 GLP receipt, disable the schedule. If a journal/lock is left behind, manually reconcile before any later invocation.

## Official sources

- https://vercel.com/docs/schedules/configuration
- https://vercel.com/docs/schedules/handle-runs
- https://vercel.com/docs/schedules/limits
- https://vercel.com/changelog/vercel-drives-is-now-generally-available
- https://vercel.com/pricing

The operator remains unactivated until the above gates pass. Do not claim GLP or production runtime readiness from offline test results.

## Verified infrastructure (2026-12-06)

The account reports active Hobby and the intended team is its default team. Dedicated journal Drive was initialized once, mode 0700, and its marker/journal plus a fsync/rename probe were successfully read from a second independent Sandbox session. Both sessions were stopped. The deployed `api/private-operator.mjs` is a read-only smoke test, not the transaction-capable prototype under `ops/`. The schedule is temporarily every 15 minutes to validate private runtime credential availability and OIDC Drive access; remove or replace it after verified runtime logs. The actual worker must not be activated until the private trigger and real runtime probe pass.

## Production runtime fix (2026-12-06)

The first scheduled invocation at 04:12 UTC reached the private function but failed before any operator code ran: Vercel's runtime disables CommonJS require(ESM) by default, while the pinned Drive SDK imports an ESM-only dependency. Set the nonsecret production variable NODE_OPTIONS=--experimental-require-module, as documented at https://vercel.com/docs/functions/runtimes/node-js/advanced-node-configuration . Redeploy and verify the next dry-run reaches the readiness log. No transaction writes have been enabled.
