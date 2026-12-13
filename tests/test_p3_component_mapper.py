"""Check declared file-to-component ownership."""

import unittest

from src.change_analysis.component_mapper import map_file_to_component


class ComponentMapperTests(unittest.TestCase):

    def setUp(self):
        """Create a small map used only by these tests."""

        self.component_map = {
            "map_version": "test_components_v1",
            "components": [
                {
                    "id": "checkout",
                    "name": "Checkout",
                    "path_prefixes": ["checkout/"],
                    "files": ["settings.py"],
                },
                {
                    "id": "payment",
                    "name": "Payment",
                    "path_prefixes": ["payment/"],
                    "files": ["settings.py"],
                },
            ],
        }

    def test_folder_maps_to_one_component(self):
        result = map_file_to_component(
            "checkout/service.py",
            self.component_map,
        )

        self.assertEqual(result["mapping_status"], "mapped")
        self.assertEqual(len(result["matches"]), 1)
        self.assertEqual(
            result["matches"][0]["component_id"],
            "checkout",
        )
        self.assertIsNone(result["warning"])

    def test_unknown_path_stays_unmapped(self):
        result = map_file_to_component(
            "README.md",
            self.component_map,
        )

        self.assertEqual(result["mapping_status"], "unmapped")
        self.assertEqual(result["matches"], [])
        self.assertTrue(result["warning"])

    def test_conflicting_owners_remain_ambiguous(self):
        result = map_file_to_component(
            "settings.py",
            self.component_map,
        )

        self.assertEqual(result["mapping_status"], "ambiguous")

        owners = {
            match["component_id"]
            for match in result["matches"]
        }

        self.assertEqual(owners, {"checkout", "payment"})
        self.assertTrue(result["warning"])

    def test_similar_folder_name_does_not_match(self):
        """checkout/ must not also claim checkout_backup/."""

        result = map_file_to_component(
            "checkout_backup/service.py",
            self.component_map,
        )

        self.assertEqual(result["mapping_status"], "unmapped")
        self.assertEqual(result["matches"], [])


if __name__ == "__main__":
    unittest.main()