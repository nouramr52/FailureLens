"""Test rename and binary handling using temporary Git repositories."""

import subprocess
import tempfile
import unittest
from pathlib import Path

from src.change_analysis.git_reader import get_changed_files


class GitSpecialFileTests(unittest.TestCase):

    def setUp(self):
        """Create a temporary repository with one committed text file."""

        self.temporary_directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary_directory.cleanup)

        self.repo = Path(self.temporary_directory.name)

        self.git("init")
        self.git("config", "user.name", "P3 Test")
        self.git("config", "user.email", "p3-test@example.invalid")
        self.git("config", "commit.gpgsign", "false")

        (self.repo / "payment.py").write_text(
            'def pay():\n    return "paid"\n',
            encoding="utf-8",
        )

        self.git("add", "--", "payment.py")
        self.git("commit", "-m", "Add payment baseline")

        self.base_commit = self.git("rev-parse", "HEAD")

    def git(self, *arguments):
        """Run Git only inside the temporary repository."""

        result = subprocess.run(
            ["git", "-C", str(self.repo), *arguments],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            check=True,
        )

        return result.stdout.strip()

    def test_identical_file_rename_preserves_paths_and_status(self):
        """Renaming unchanged content must preserve its previous path."""

        self.git("mv", "--", "payment.py", "payment gateway.py")
        self.git("commit", "-m", "Rename payment file")

        head_commit = self.git("rev-parse", "HEAD")

        result = get_changed_files(
            str(self.repo),
            self.base_commit,
            head_commit,
        )

        self.assertEqual(result["changed_file_count"], 1)

        file = result["changed_files"][0]

        self.assertEqual(file["path"], "payment gateway.py")
        self.assertEqual(file["old_path"], "payment.py")
        self.assertEqual(file["status"], "renamed")
        self.assertEqual(file["git_status"], "R100")

        self.assertFalse(file["is_binary"])
        self.assertEqual(file["lines_added"], 0)
        self.assertEqual(file["lines_deleted"], 0)
        self.assertEqual(file["old_changed_lines"], [])
        self.assertEqual(file["new_changed_lines"], [])

    def test_binary_file_has_unavailable_line_information(self):
        """Binary line information must remain null rather than zero."""

        (self.repo / "sample.bin").write_bytes(
            bytes([0, 1, 2, 0, 255])
        )

        self.git("add", "--", "sample.bin")
        self.git("commit", "-m", "Add binary example")

        head_commit = self.git("rev-parse", "HEAD")

        result = get_changed_files(
            str(self.repo),
            self.base_commit,
            head_commit,
        )

        self.assertEqual(result["changed_file_count"], 1)

        file = result["changed_files"][0]

        self.assertEqual(file["path"], "sample.bin")
        self.assertEqual(file["status"], "added")
        self.assertTrue(file["is_binary"])

        self.assertIsNone(file["lines_added"])
        self.assertIsNone(file["lines_deleted"])
        self.assertIsNone(file["old_changed_lines"])
        self.assertIsNone(file["new_changed_lines"])
        self.assertTrue(file["line_location_note"])


if __name__ == "__main__":
    unittest.main()