"""Graph engine readiness on demo-shop (Person 4). Needs graphifyy installed.

Covers the tests the P4 task asks to leave behind:
  * a clean setup builds a nonempty demo-shop graph, without scanning an unrelated repository;
  * functions from both services appear, and the missing HTTP link is reported, not invented;
  * `affected` keeps caller/dependency direction and flags unmatched paths (graphMatch);
  * the graph records its commit and whether the tree was clean;
  * the extension's bundled engine is the same code and still runs.

Run: python -m unittest tests/test_engine_demo_shop.py -v
"""

import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
CLI = REPO / "src" / "engine" / "cli.py"
BUNDLED_CLI = REPO / "extension" / "engine" / "cli.py"


def git(cwd: Path, *args: str) -> str:
    return subprocess.run(
        ["git", "-c", "user.name=test", "-c", "user.email=test@example.com", *args],
        cwd=cwd, check=True, capture_output=True, text=True,
    ).stdout.strip()


def engine(cli: Path, *args: str) -> dict:
    proc = subprocess.run(
        [sys.executable, str(cli), *args], capture_output=True, text=True, encoding="utf-8", timeout=600,
    )
    lines = [line for line in proc.stdout.splitlines() if line.strip()]
    if not lines:
        raise AssertionError(f"engine printed nothing; stderr:\n{proc.stderr[-2000:]}")
    return json.loads(lines[-1])


class DemoShopGraphTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = Path(tempfile.mkdtemp(prefix="fl-demo-shop-"))
        cls.repo = cls.tmp / "demo-shop"
        shutil.copytree(REPO / "demo-shop", cls.repo, ignore=shutil.ignore_patterns("__pycache__", ".failurelens"))
        git(cls.repo, "init", "-q")
        git(cls.repo, "add", "-A")
        git(cls.repo, "commit", "-qm", "demo-shop snapshot")
        cls.head = git(cls.repo, "rev-parse", "HEAD")
        cls.init = engine(CLI, "init", str(cls.repo))
        cls.graph = json.loads((cls.repo / ".failurelens" / "graph.json").read_text(encoding="utf-8"))
        cls.files = {n.get("source_file") for n in cls.graph["nodes"]} - {None, ""}

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp, ignore_errors=True)

    def test_clean_setup_builds_nonempty_graph_of_this_repo_only(self):
        self.assertEqual(self.init["status"], "success")
        self.assertGreater(self.init["nodes"], 0)
        # Every scanned file is a demo-shop path, never the FailureLens repo around it.
        for f in self.files:
            self.assertTrue(str(f).replace("\\", "/").startswith(("checkout/", "payment/", "tests/")), f)

    def test_graph_records_commit_and_clean_tree(self):
        self.assertEqual(self.graph.get("built_at_commit"), self.head)
        self.assertIs(self.graph.get("built_from_clean_tree"), True)
        self.assertIs(self.init["workingTreeClean"], True)
        self.assertEqual(self.init["builtAtCommit"], self.head)

    def test_functions_from_both_services_appear(self):
        labels = {(n.get("source_file"), n.get("label")) for n in self.graph["nodes"]}
        self.assertIn(("checkout/app.py", "call_payment()"), labels)
        self.assertIn(("checkout/config.py", "payment_timeout_seconds()"), labels)
        self.assertTrue(any(f == "payment/app.py" for f, _ in labels))

    def test_http_link_checkout_to_payment_is_absent_not_invented(self):
        # Known limitation: Checkout calls Payment by URL, which static extraction cannot see.
        # If this starts failing, the engine began detecting it: update the P3 handoff note.
        by_id = {n["id"]: n.get("source_file") or "" for n in self.graph["nodes"]}
        edges = self.graph.get("links") or self.graph.get("edges") or []
        cross = [
            e for e in edges
            if {by_id.get(e["source"], "").split("/")[0], by_id.get(e["target"], "").split("/")[0]} == {"checkout", "payment"}
        ]
        self.assertEqual(cross, [])

    def test_affected_keeps_direction_from_config_to_its_caller(self):
        out = engine(CLI, "affected", str(self.repo), "checkout/config.py")
        self.assertEqual(out["status"], "success")
        by_file = {}
        for c in out["affectedComponents"]:
            by_file.setdefault(c["filePath"], set()).add(c["viaRelation"])
        self.assertIn("modified", by_file["checkout/config.py"])
        self.assertIn("checkout/app.py", by_file)  # app.py calls config.py, so it is impacted
        self.assertNotIn("payment/app.py", by_file)  # no detected link (see the HTTP test)

    def test_graph_match_flags_unmatched_paths(self):
        out = engine(CLI, "affected", str(self.repo), "checkout/config.py", "README.md", "checkout/deleted_old.py")
        self.assertEqual(
            out["graphMatch"],
            {"checkout/config.py": True, "README.md": False, "checkout/deleted_old.py": False},
        )

    def test_bundled_extension_engine_matches_and_runs(self):
        normalize = lambda p: p.read_text(encoding="utf-8").replace("\r\n", "\n")
        self.assertEqual(normalize(CLI), normalize(BUNDLED_CLI))
        out = engine(BUNDLED_CLI, "affected", str(self.repo), "checkout/config.py")
        self.assertEqual(out["status"], "success")
        self.assertIs(out["graphMatch"]["checkout/config.py"], True)


class DirtyTreeTest(unittest.TestCase):
    def test_dirty_tree_is_flagged_not_refused(self):
        with tempfile.TemporaryDirectory(prefix="fl-dirty-") as tmp:
            repo = Path(tmp) / "demo-shop"
            shutil.copytree(REPO / "demo-shop", repo, ignore=shutil.ignore_patterns("__pycache__", ".failurelens"))
            git(repo, "init", "-q")
            git(repo, "add", "-A")
            git(repo, "commit", "-qm", "base")
            config = repo / "checkout" / "config.py"
            config.write_text(config.read_text(encoding="utf-8") + "\n# local edit\n", encoding="utf-8")
            out = engine(CLI, "init", str(repo))
            self.assertEqual(out["status"], "success")
            self.assertIs(out["workingTreeClean"], False)
            self.assertIn("checkout/config.py", out["dirtyPaths"])
            graph = json.loads((repo / ".failurelens" / "graph.json").read_text(encoding="utf-8"))
            self.assertIs(graph["built_from_clean_tree"], False)


if __name__ == "__main__":
    unittest.main()
