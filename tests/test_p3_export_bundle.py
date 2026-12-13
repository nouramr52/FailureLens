"""Test bundle generation without an API server or database."""

import unittest
from copy import deepcopy

from src.change_analysis.component_mapper import map_file_to_component
from src.change_analysis.export_bundle import build_analysis_bundle


PROJECT_ID = "11111111-1111-4111-8111-111111111111"


class ExportBundleTests(unittest.TestCase):

    def setUp(self):
        self.component_map = {
            "map_version": "export_test_v1",
            "components": [
                {
                    "id": "checkout",
                    "name": "Checkout",
                    "path_prefixes": ["checkout/"],
                    "files": ["settings.py"],
                }
            ],
        }

        self.collection = {
            "status": "success",
            "base_commit": "a" * 40,
            "head_commit": "b" * 40,
            "component_map_version": "export_test_v1",
            "changed_files": [
                {
                    "path": "settings.py",
                    "old_path": None,
                    "status": "modified",
                    "component_mapping": map_file_to_component(
                        "settings.py",
                        self.component_map,
                    ),
                    "old_path_component_mapping": None,
                    "configuration_comparison": {
                        "status": "compared",
                        "comparisons": [
                            {
                                "setting": "PAYMENT_TIMEOUT",
                                "old": {
                                    "status": "known",
                                    "value": 5,
                                },
                                "new": {
                                    "status": "known",
                                    "value": 1,
                                },
                                "comparison_status": "changed",
                            }
                        ],
                    },
                    "dependency_comparison": {
                        "status": "not_applicable",
                        "comparisons": [],
                    },
                }
            ],
        }

    def test_export_preserves_observations_and_declared_owner(self):
        original = deepcopy(self.collection)

        bundle = build_analysis_bundle(
            self.collection,
            PROJECT_ID,
            self.component_map,
        )

        self.assertEqual(
            bundle["change_set"]["changed_files"],
            original["changed_files"],
        )
        self.assertEqual(self.collection, original)

        self.assertEqual(
            bundle["components"][0]["name"],
            "Checkout",
        )
        self.assertEqual(
            bundle["components"][0]["path_mapping"]["files"],
            ["settings.py"],
        )
        self.assertEqual(
            bundle["affected_component_names"],
            ["Checkout"],
        )

        observation = bundle["change_set"]["diff_details"][
            "configuration_observations"
        ][0]

        self.assertEqual(observation["path"], "settings.py")
        self.assertEqual(
            observation["result"],
            original["changed_files"][0]["configuration_comparison"],
        )

        self.assertEqual(
            bundle["snapshot"]["commit_id"],
            self.collection["head_commit"],
        )
        self.assertEqual(bundle["snapshot"]["config"], {})
        self.assertIn(
            "full_effective_runtime_configuration",
            bundle["snapshot"]["missing_fields"],
        )
        self.assertEqual(bundle["relationships"], [])
        self.assertEqual(bundle["hypotheses"], [])

    def test_without_map_exports_no_component_links(self):
        bundle = build_analysis_bundle(
            self.collection,
            PROJECT_ID,
        )

        self.assertEqual(bundle["components"], [])
        self.assertEqual(bundle["affected_component_names"], [])
        self.assertTrue(bundle["warnings"])

    def test_different_map_version_is_rejected(self):
        changed_map = deepcopy(self.component_map)
        changed_map["map_version"] = "another_version"

        with self.assertRaisesRegex(
            ValueError,
            "map version",
        ):
            build_analysis_bundle(
                self.collection,
                PROJECT_ID,
                changed_map,
            )

    def test_changed_ownership_with_same_version_is_rejected(self):
        changed_map = deepcopy(self.component_map)
        changed_map["components"][0]["files"] = ["another.py"]

        with self.assertRaisesRegex(
            ValueError,
            "Ownership differs",
        ):
            build_analysis_bundle(
                self.collection,
                PROJECT_ID,
                changed_map,
            )

    def test_ambiguous_owner_is_not_selected(self):
        ambiguous_map = deepcopy(self.component_map)
        ambiguous_map["components"].append(
            {
                "id": "payment",
                "name": "Payment",
                "path_prefixes": [],
                "files": ["settings.py"],
            }
        )

        collection = deepcopy(self.collection)
        collection["changed_files"][0]["component_mapping"] = (
            map_file_to_component("settings.py", ambiguous_map)
        )

        bundle = build_analysis_bundle(
            collection,
            PROJECT_ID,
            ambiguous_map,
        )

        self.assertEqual(len(bundle["components"]), 2)
        self.assertEqual(bundle["affected_component_names"], [])
        self.assertTrue(
            any("ambiguous" in warning for warning in bundle["warnings"])
        )

    def test_invalid_project_id_is_rejected(self):
        with self.assertRaises(ValueError):
            build_analysis_bundle(
                self.collection,
                "not-a-uuid",
                self.component_map,
            )


if __name__ == "__main__":
    unittest.main()