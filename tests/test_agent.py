import unittest
from agent import plan, credited_total

class PlannerTests(unittest.TestCase):
    def test_cost_gate(self):
        self.assertTrue(all(t["paid"] is False for t in plan()))
        self.assertNotIn("taskmarket", [t["id"] for t in plan()])
    def test_one_off_completion(self):
        self.assertNotIn("wizard", [t["id"] for t in plan(["wizard"])])
    def test_repeatable_research(self):
        self.assertIn("ethpq", [t["id"] for t in plan(["ethpq"])])
    def test_no_claim_of_live_integration(self):
        self.assertTrue(all(t["status"] == "NEEDS_OFFICIAL_PROTOCOL" for t in plan()))
    def test_credit_deduplication(self):
        record = {"status": "CREDITED", "credit_id": "example", "glp": 300}
        self.assertEqual(credited_total([record, record, {"status": "VERIFIED", "glp": 300}]), 300)
    def test_conflicting_credit(self):
        with self.assertRaises(ValueError):
            credited_total([{"status": "CREDITED", "credit_id": "x", "glp": n} for n in (300, 150)])
    def test_invalid_credit(self):
        with self.assertRaises(ValueError):
            credited_total([{"status": "CREDITED", "glp": 300}])

if __name__ == "__main__":
    unittest.main()
