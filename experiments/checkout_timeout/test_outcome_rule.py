"""Checks the pre-declared outcome rule. Run: python -m unittest experiments/checkout_timeout/test_outcome_rule.py"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from run_experiment import decide_outcome  # noqa: E402

HEALTHY = {"error_rate": 0.0, "timeout_rate": 0.0, "http_504_count": 0, "total_requests": 30}
ACTIVE = {"verified": True}


class OutcomeRuleTest(unittest.TestCase):
    def test_nothing_executed_is_not_run(self):
        self.assertEqual(decide_outcome(None, None, None)[0], "not_run")

    def test_unhealthy_baseline_is_inconclusive(self):
        self.assertEqual(decide_outcome({**HEALTHY, "error_rate": 0.2}, ACTIVE, HEALTHY)[0], "inconclusive")

    def test_unverified_activation_is_never_rejected(self):
        self.assertEqual(decide_outcome(HEALTHY, {"verified": False}, None)[0], "inconclusive")

    def test_timeouts_under_fault_are_observed(self):
        fault = {"error_rate": 1.0, "timeout_rate": 1.0, "http_504_count": 30, "total_requests": 30}
        self.assertEqual(decide_outcome(HEALTHY, ACTIVE, fault)[0], "observed")

    def test_healthy_under_fault_is_not_observed(self):
        self.assertEqual(decide_outcome(HEALTHY, ACTIVE, HEALTHY)[0], "not_observed")

    def test_mixed_result_is_inconclusive(self):
        fault = {"error_rate": 0.3, "timeout_rate": 0.1, "http_504_count": 3, "total_requests": 30}
        self.assertEqual(decide_outcome(HEALTHY, ACTIVE, fault)[0], "inconclusive")


if __name__ == "__main__":
    unittest.main()
