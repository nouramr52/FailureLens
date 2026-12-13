"""Check that invalid component maps are rejected clearly."""

import json
import tempfile
import unittest
from pathlib import Path

from src.change_analysis.component_mapper import load_component_map


class ComponentMapValidationTests(unittest.TestCase):

    def setUp(self):
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary_directory.cleanup)

        self.map_path = (
            Path(self.temporary_directory.name) / "component_map.json"
        )

    def write_map(self, data):
        """Write a temporary map without changing project examples."""

        self.map_path.write_text(
            json.dumps(data),
            encoding="utf-8",
        )

    def test_duplicate_component_ids_are_rejected(self):
        self.write_map({
            "map_version": "test_v1",
            "components": [
                {
                    "id": "checkout",
                    "name": "Checkout",
                    "files": ["checkout.py"],
                },
                {
                    "id": "checkout",
                    "name": "Payment",
                    "files": ["payment.py"],
                },
            ],
        })

        with self.assertRaisesRegex(
            ValueError,
            "Duplicate component ID",
        ):
            load_component_map(str(self.map_path))

    def test_missing_component_name_is_rejected(self):
        self.write_map({
            "map_version": "test_v1",
            "components": [
                {
                    "id": "checkout",
                    "files": ["checkout.py"],
                }
            ],
        })

        with self.assertRaisesRegex(
            ValueError,
            "non-empty name",
        ):
            load_component_map(str(self.map_path))

    def test_files_must_be_a_list(self):
        self.write_map({
            "map_version": "test_v1",
            "components": [
                {
                    "id": "checkout",
                    "name": "Checkout",
                    "files": "checkout.py",
                }
            ],
        })

        with self.assertRaisesRegex(
            ValueError,
            "files must be a list of strings",
        ):
            load_component_map(str(self.map_path))

    def test_parent_directory_path_is_rejected(self):
        self.write_map({
            "map_version": "test_v1",
            "components": [
                {
                    "id": "checkout",
                    "name": "Checkout",
                    "files": ["../outside.py"],
                }
            ],
        })

        with self.assertRaisesRegex(
            ValueError,
            "repository-relative path",
        ):
            load_component_map(str(self.map_path))


if __name__ == "__main__":
    unittest.main()