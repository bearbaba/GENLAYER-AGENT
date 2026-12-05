# GENLAYER-AGENT

Evidence-first task planning and execution tooling for the GenLayer Portal agent ecosystem.

## Scope

- Discover and prioritize legitimate Portal tasks.
- Prepare task inputs and research contributions.
- Track unique work, transaction references, verification and actual GLP credit separately.
- Require explicit approval for paid work and never store wallet keys or connection credentials in Git.

## Quick start

Python 3.10+; no external dependencies for the local planner.

```sh
python agent.py tasks
python agent.py plan
python -m unittest discover -s tests -v
```

## Integration status

The local planner is an offline component, not a connected Portal agent. Live registration, task execution, and reward verification require the official Portal connection instructions and task protocols. No undocumented endpoints, fabricated receipts, or simulated rewards are used.

The initial task catalog is a snapshot of the Portal UI supplied on 2026-12-05, not a live feed. Research credit requires genuine accepted contributions; unlimited advertised runs do not imply guaranteed rewards. Paid Taskmarket activities are disabled by default.

## Official references

- [GenLayer Portal](https://portal.genlayer.foundation/agents)
- [GenLayer documentation](https://docs.genlayer.com/)
- [GenLayer skills](https://skills.genlayer.com/)
- [Announcement](https://x.com/genlayer/status/2128951026640187792)

Never commit API keys, wallet seed phrases, private keys, or Portal pairing credentials.
