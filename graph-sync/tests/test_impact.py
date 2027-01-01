import gzip
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from snapshot import snapshot


class ImpactSnapshotTests(unittest.TestCase):
    def export(self, nodes, links, multigraph=False):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            folder = root / "graphify-out"
            folder.mkdir()
            graph = {"nodes": nodes, "links": links, "built_at_commit": "abc",
                     "multigraph": multigraph, "directed": False,
                     "graph": {"schema_version": 1, "graphify_version": "0.9.136"}}
            (folder / "graph.json").write_text(json.dumps(graph), encoding="utf-8")
            raw, _, _ = snapshot(root, "test/sample", "abc", "2026-01-01T00:00:00Z")
            return json.loads(gzip.decompress(raw))

    def test_site_lines_and_networkx_order(self):
        nodes = [{"id": i, "label": i} for i in ("a", "b", "c")]
        links = [
            {"source": "b", "target": "c", "relation": "uses"},
            {"source": "a", "target": "c", "relation": "imports",
             "also_seen": [{"source_location": "L7"}, {"source_location": "L4"}]},
            {"source": "b", "target": "c", "relation": "calls",
             "source_file": "client.ts", "source_location": "L16",
             "also_seen": [{"source_location": "L3"}, {"source_location": "L3"},
                           {"source_location": "L5", "source_file": "other.ts"}]},
        ]
        data = self.export(nodes, links)
        self.assertEqual(data["graph"]["impact_version"], 1)
        self.assertEqual(data["links"], [
            {"source": "b", "target": "c", "relation": "calls",
             "source_file": "client.ts", "source_location": "L3,L16"},
            {"source": "a", "target": "c", "relation": "imports"},
        ])
        parallel = self.export(nodes, links, multigraph=True)
        self.assertEqual([e["relation"] for e in parallel["links"]], ["uses", "calls", "imports"])

    def test_resolve_java_override_without_shipping_signature(self):
        nodes = [{"id": i, "label": i} for i in ("base", "child")]
        for key, signature in [("impl", "int"), ("match", "int"), ("other", "double")]:
            nodes.append({"id": key, "label": "run", "source_file": "sample.java",
                          "metadata": {"arity": 1, "signature": signature}, "_private": "ignored"})
        links = [{"source": "child", "target": "base", "relation": "extends"},
                 {"source": "child", "target": "impl", "relation": "method"},
                 {"source": "base", "target": "match", "relation": "method"},
                 {"source": "base", "target": "other", "relation": "method"}]
        data = self.export(nodes, links)
        self.assertEqual(data["nodes"][2]["overrides"], ["match"])
        self.assertTrue(all("metadata" not in n and "_private" not in n for n in data["nodes"]))
