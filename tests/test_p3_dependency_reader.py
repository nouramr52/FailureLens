"""Test the limited dependency declaration reader."""

import unittest

from src.change_analysis.dependency_reader import (
    compare_requirements,
    parse_requirements,
)


class DependencyReaderTests(unittest.TestCase):

    def comparison_for(self, old_source, new_source, package):
        """Find one package in the comparison result."""

        result = compare_requirements(old_source, new_source)

        return next(
            item
            for item in result["comparisons"]
            if item["package"] == package
        )

    def test_version_change_is_detected(self):
        result = self.comparison_for(
            "requests==2.31.0\n",
            "requests==2.32.0\n",
            "requests",
        )

        self.assertEqual(
            result["old"],
            {"status": "known", "version": "2.31.0"},
        )
        self.assertEqual(
            result["new"],
            {"status": "known", "version": "2.32.0"},
        )
        self.assertEqual(result["comparison_status"], "changed")

    def test_same_version_is_unchanged(self):
        result = self.comparison_for(
            "urllib3==2.0.7\n",
            "urllib3==2.0.7\n",
            "urllib3",
        )

        self.assertEqual(result["comparison_status"], "unchanged")

    def test_version_range_remains_unresolved(self):
        """An unsupported range must not look like package removal."""

        result = compare_requirements(
            "requests==2.31.0\n",
            "requests>=2.31.0\n",
        )

        comparison = result["comparisons"][0]

        self.assertEqual(comparison["package"], "requests")
        self.assertEqual(
            comparison["new"],
            {"status": "not_extracted", "version": None},
        )
        self.assertEqual(
            comparison["comparison_status"],
            "unresolved",
        )
        self.assertEqual(result["new_coverage"], "partial")
        self.assertEqual(
            result["new_unsupported_lines"][0]["line"],
            1,
        )

    def test_duplicate_normalized_names_are_ambiguous(self):
        """Equivalent spellings must not silently select a version."""

        result = parse_requirements(
            "My_Package==1.0.0\n"
            "my-package==2.0.0\n"
        )

        self.assertEqual(len(result["packages"]), 1)
        self.assertEqual(
            result["packages"]["my-package"],
            {"status": "ambiguous", "version": None},
        )

        comparison = self.comparison_for(
            "my-package==1.0.0\n",
            "My_Package==1.0.0\nmy-package==2.0.0\n",
            "my-package",
        )

        self.assertEqual(
            comparison["comparison_status"],
            "unresolved",
        )

    def test_missing_declaration_remains_unresolved(self):
        result = self.comparison_for(
            "requests==2.31.0\n",
            "",
            "requests",
        )

        self.assertEqual(result["new"]["status"], "not_extracted")
        self.assertIsNone(result["new"]["version"])
        self.assertEqual(result["comparison_status"], "unresolved")


if __name__ == "__main__":
    unittest.main()