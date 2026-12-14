"""A feature's untested files and new tests must show up as hypotheses, never be dropped."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import networkx as nx

from src.engine.analyzer import generate_hypotheses_from_graph, find_relevant_tests


def test_untested_files_and_edited_tests_are_reported():
    G = nx.DiGraph()
    G.add_node("svc", source_file="src/svc.ts", label="scan()")
    G.add_node("ctl", source_file="src/ctl.ts", label="handler()")
    G.add_node("route", source_file="src/routes.ts", label="routes.ts")
    G.add_node("t_svc", source_file="src/svc.test.ts", label="svc.test.ts")
    G.add_edge("ctl", "svc", relation="calls")
    G.add_edge("t_svc", "svc", relation="calls")
    affected = [
        {"nodeId": "svc", "filePath": "src/svc.ts", "label": "scan()", "isModified": True, "depth": 0},
        {"nodeId": "route", "filePath": "src/routes.ts", "label": "routes.ts", "isModified": True, "depth": 0},
        {"nodeId": "ctl", "filePath": "src/ctl.ts", "label": "handler()", "isModified": False, "depth": 1},
        {"nodeId": None, "filePath": "src/new.test.ts", "label": "new.test.ts", "isModified": True, "depth": 0},
    ]
    tests = find_relevant_tests(G, affected)
    assert "src/new.test.ts" in [t["file"] for t in tests]

    hyps = generate_hypotheses_from_graph(G, affected, tests)
    titles = [h["title"] for h in hyps]
    assert any("svc.test.ts" in t["file"] for h in hyps for t in h["testScripts"])
    assert "Run the edited test new.test.ts" in titles
    gap = [h for h in hyps if h.get("uncoveredFiles")]
    assert gap and gap[0]["uncoveredFiles"] == ["src/routes.ts"] and gap[0]["testScripts"] == []
    assert [h["id"] for h in hyps] == [f"h{i}" for i in range(1, len(hyps) + 1)]


def test_route_file_import_counts_as_handler_caller():
    from src.engine.analyzer import _direct_callers

    G = nx.DiGraph()
    G.add_node("h", source_file="src/controllers/c.ts", label="attendClass")
    G.add_node("r", source_file="src/routes/member-routes.ts", label="member-routes.ts")
    G.add_node("same", source_file="src/controllers/c.ts", label="c.ts")
    G.add_node("t", source_file="src/c.test.ts", label="c.test.ts")
    G.add_edge("r", "h", relation="imports")
    G.add_edge("same", "h", relation="imports")
    G.add_edge("t", "h", relation="imports")
    callers = _direct_callers(G, "h")
    assert [(c["nodeId"], c["viaRelation"]) for c in callers] == [("r", "imports")]
