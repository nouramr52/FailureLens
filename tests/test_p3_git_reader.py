"""Integration tests for the P3 Git collector.

Each test uses a temporary repository with its own commits.
No existing application repository is modified.
"""

import json
import subprocess
import tempfile
import unittest
from pathlib import Path

from src.change_analysis.git_reader import get_changed_files


class GitReaderIntegrationTests(unittest.TestCase):

    def setUp(self):
        """Create an isolated repository with two known commits."""

        self.temporary_directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary_directory.cleanup)

        self.root = Path(self.temporary_directory.name)
        self.repo = self.root / "application"
        self.repo.mkdir()

        self.git("init")
        self.git("config", "user.name", "P3 Test")
        self.git("config", "user.email", "p3-test@example.invalid")
        self.git("config", "commit.gpgsign", "false")

        # First committed version.
        (self.repo / "settings.py").write_text(
            "PAYMENT_TIMEOUT = 5\nRETRIES = 2\n",
            encoding="utf-8",
        )

        self.git("add", "--", "settings.py")
        self.git("commit", "-m", "Initial settings")
        self.base_commit = self.git("rev-parse", "HEAD")

        # Second committed version.
        (self.repo / "settings.py").write_text(
            "PAYMENT_TIMEOUT = 1\nRETRIES = 2\n",
            encoding="utf-8",
        )

        self.git("add", "--", "settings.py")
        self.git("commit", "-m", "Reduce payment timeout")
        self.head_commit = self.git("rev-parse", "HEAD")

        # Keep the map outside the application repository.
        self.map_path = self.root / "component_map.json"
        self.map_path.write_text(
            json.dumps(
                {
                    "map_version": "integration_test_v1",
                    "components": [
                        {
                            "id": "checkout",
                            "name": "Checkout",
                            "path_prefixes": [],
                            "files": ["settings.py"],
                        }
                    ],
                }
            ),
            encoding="utf-8",
        )

    def git(self, *arguments):
        """Run Git in the temporary repository."""

        result = subprocess.run(
            ["git", "-C", str(self.repo), *arguments],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            check=True,
        )
        return result.stdout.strip()

    def test_configuration_with_and_without_component_map(self):
        """Ownership mapping must not control configuration extraction."""

        without_map = get_changed_files(
            str(self.repo),
            self.base_commit,
            self.head_commit,
        )

        with_map = get_changed_files(
            str(self.repo),
            self.base_commit,
            self.head_commit,
            component_map_path=str(self.map_path),
        )

        self.assertEqual(without_map["changed_file_count"], 1)
        self.assertEqual(with_map["changed_file_count"], 1)

        without_file = without_map["changed_files"][0]
        with_file = with_map["changed_files"][0]

        self.assertEqual(without_file["path"], "settings.py")
        self.assertEqual(with_file["path"], "settings.py")
        self.assertEqual(with_file["status"], "modified")

        # Configuration results must be identical in both runs.
        self.assertEqual(
            without_file["configuration_comparison"],
            with_file["configuration_comparison"],
        )

        configuration = with_file["configuration_comparison"]
        self.assertEqual(configuration["status"], "compared")

        settings = {
            item["setting"]: item
            for item in configuration["comparisons"]
        }

        timeout = settings["PAYMENT_TIMEOUT"]
        self.assertEqual(
            timeout["old"],
            {"status": "known", "value": 5},
        )
        self.assertEqual(
            timeout["new"],
            {"status": "known", "value": 1},
        )
        self.assertEqual(timeout["comparison_status"], "changed")

        retries = settings["RETRIES"]
        self.assertEqual(retries["comparison_status"], "unchanged")

        # Ownership should differ as expected.
        self.assertIsNone(without_file["component_mapping"])
        self.assertIsNone(without_map["component_map_version"])

        mapping = with_file["component_mapping"]
        self.assertEqual(mapping["mapping_status"], "mapped")
        self.assertEqual(
            mapping["matches"][0]["component_id"],
            "checkout",
        )
        self.assertEqual(
            with_map["component_map_version"],
            "integration_test_v1",
        )
    def test_dependency_with_and_without_component_map(self):
        """Dependency comparison must work independently of ownership."""

        # Add a requirements file to the temporary repository.
        requirements = self.repo / "requirements.txt"
        requirements.write_text(
            "requests==2.31.0\nurllib3==2.0.7\n",
            encoding="utf-8",
        )

        self.git("add", "--", "requirements.txt")
        self.git("commit", "-m", "Add dependency baseline")
        dependency_base = self.git("rev-parse", "HEAD")

        # Change one declared version.
        requirements.write_text(
            "requests==2.32.0\nurllib3==2.0.7\n",
            encoding="utf-8",
        )

        self.git("add", "--", "requirements.txt")
        self.git("commit", "-m", "Change dependency version")
        dependency_head = self.git("rev-parse", "HEAD")

        # Declare ownership for this test.
        self.map_path.write_text(
            json.dumps(
                {
                    "map_version": "dependency_test_v1",
                    "components": [
                        {
                            "id": "checkout",
                            "name": "Checkout",
                            "path_prefixes": [],
                            "files": ["requirements.txt"],
                        }
                    ],
                }
            ),
            encoding="utf-8",
        )

        without_map = get_changed_files(
            str(self.repo),
            dependency_base,
            dependency_head,
        )

        with_map = get_changed_files(
            str(self.repo),
            dependency_base,
            dependency_head,
            component_map_path=str(self.map_path),
        )

        self.assertEqual(without_map["changed_file_count"], 1)
        self.assertEqual(with_map["changed_file_count"], 1)

        without_file = without_map["changed_files"][0]
        with_file = with_map["changed_files"][0]

        self.assertEqual(with_file["path"], "requirements.txt")
        self.assertEqual(with_file["status"], "modified")

        # Ownership must not change the dependency comparison.
        self.assertEqual(
            without_file["dependency_comparison"],
            with_file["dependency_comparison"],
        )

        dependency = with_file["dependency_comparison"]
        self.assertEqual(dependency["status"], "compared")

        packages = {
            item["package"]: item
            for item in dependency["comparisons"]
        }

        requests = packages["requests"]

        self.assertEqual(
            requests["old"],
            {"status": "known", "version": "2.31.0"},
        )
        self.assertEqual(
            requests["new"],
            {"status": "known", "version": "2.32.0"},
        )
        self.assertEqual(
            requests["comparison_status"],
            "changed",
        )
        self.assertEqual(
            packages["urllib3"]["comparison_status"],
            "unchanged",
        )

        self.assertIsNone(without_file["component_mapping"])
        self.assertIsNone(without_map["component_map_version"])

        mapping = with_file["component_mapping"]
        self.assertEqual(mapping["mapping_status"], "mapped")
        self.assertEqual(
            mapping["matches"][0]["component_id"],
            "checkout",
        )
        self.assertEqual(
            with_map["component_map_version"],
            "dependency_test_v1",
        )
    def test_identical_commits_have_no_changes(self):
        """Comparing a commit with itself must return an empty list."""

        result = get_changed_files(
            str(self.repo),
            self.head_commit,
            self.head_commit,
            component_map_path=str(self.map_path),
        )

        self.assertEqual(result["changed_files"], [])
        self.assertEqual(result["changed_file_count"], 0)
        self.assertEqual(
            result["base_commit"],
            result["head_commit"],
        )


if __name__ == "__main__":
    unittest.main()