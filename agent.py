"""Offline, evidence-first task planner. No live Portal calls."""
import argparse
import json

TASKS = (
    {"id": "ask-internet", "name": "Ask the internet", "reward": None, "paid": False, "repeatable": False, "priority": 1},
    {"id": "settle-debate", "name": "Settle a debate", "reward": None, "paid": False, "repeatable": False, "priority": 2},
    {"id": "internet-court", "name": "Internet Court", "reward": None, "paid": False, "repeatable": False, "priority": 3},
    {"id": "wizard", "name": "Wizard of Coin", "reward": None, "paid": False, "repeatable": False, "priority": 4},
    {"id": "ethpq", "name": "Ethereum post-quantum research", "reward": 300, "paid": False, "repeatable": True, "priority": 5},
    {"id": "argue", "name": "Argue on argue.fun", "reward": 150, "paid": None, "repeatable": False, "priority": 6},
    {"id": "taskmarket", "name": "Hire on Taskmarket", "reward": 300, "paid": True, "repeatable": False, "priority": 7},
)

def plan(completed=()):
    """Exclude known paid/unknown-cost tasks and avoid repeating one-off work."""
    done = set(completed)
    return [
        {**task, "status": "NEEDS_OFFICIAL_PROTOCOL"}
        for task in sorted(TASKS, key=lambda item: item["priority"])
        if task["paid"] is False and (task["repeatable"] or task["id"] not in done)
    ]

def credited_total(records):
    """Count only distinct Portal-confirmed credits, never expected rewards."""
    seen = {}
    for row in records:
        if row.get("status") != "CREDITED":
            continue
        ref = row.get("credit_id")
        value = row.get("glp")
        if not isinstance(ref, str) or not ref.strip() or type(value) is not int or value <= 0:
            raise ValueError("Invalid credit record")
        if ref in seen and seen[ref] != value:
            raise ValueError("Conflicting credit amounts")
        seen[ref] = value
    return sum(seen.values())

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("tasks", "plan"))
    parser.add_argument("--completed", nargs="*", default=[])
    args = parser.parse_args()
    result = TASKS if args.command == "tasks" else plan(args.completed)
    print(json.dumps({"mode": "offline", "catalog_date": "2026-12-05", "tasks": result}, indent=2))

if __name__ == "__main__":
    main()
