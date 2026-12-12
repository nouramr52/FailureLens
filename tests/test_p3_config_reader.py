"""Check P3's limited configuration comparison.

These tests use small Python source strings.
They do not modify a repository or execute the settings code.
"""

import unittest

from src.change_analysis.config_reader import compare_settings


class ConfigurationReaderTests(unittest.TestCase):
    """Check known, unsupported and missing configuration values."""

    def comparison_for(self, old_source, new_source, setting):
        """Find one setting in the comparison result."""

        comparisons = compare_settings(old_source, new_source)

        return next(
            item
            for item in comparisons
            if item["setting"] == setting
        )

    def test_numeric_timeout_change_is_detected(self):
        """A literal timeout changing from 5 to 1 is a known change."""

        result = self.comparison_for(
            old_source="PAYMENT_TIMEOUT = 5\nRETRIES = 2\n",
            new_source="PAYMENT_TIMEOUT = 1\nRETRIES = 2\n",
            setting="PAYMENT_TIMEOUT",
        )

        self.assertEqual(
            result["old"],
            {"status": "known", "value": 5},
        )
        self.assertEqual(
            result["new"],
            {"status": "known", "value": 1},
        )
        self.assertEqual(result["comparison_status"], "changed")

    def test_dynamic_value_is_unresolved(self):
        """An environment lookup must not be guessed or executed."""

        result = self.comparison_for(
            old_source="PAYMENT_TIMEOUT = 5\n",
            new_source=(
                "import os\n"
                'PAYMENT_TIMEOUT = int(os.getenv("PAYMENT_TIMEOUT"))\n'
            ),
            setting="PAYMENT_TIMEOUT",
        )

        self.assertEqual(result["old"]["status"], "known")
        self.assertEqual(
            result["new"],
            {"status": "unsupported", "value": None},
        )
        self.assertEqual(result["comparison_status"], "unresolved")

    def test_missing_setting_is_not_zero(self):
        """Removing a declaration leaves its value unknown."""

        result = self.comparison_for(
            old_source="PAYMENT_TIMEOUT = 5\nRETRIES = 2\n",
            new_source="RETRIES = 2\n",
            setting="PAYMENT_TIMEOUT",
        )

        self.assertEqual(
            result["new"],
            {"status": "not_declared", "value": None},
        )
        self.assertEqual(result["comparison_status"], "unresolved")


if __name__ == "__main__":
    unittest.main()