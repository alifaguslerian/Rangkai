"""Parity oracle for impact-parity.test.ts. Only emit JSON through its private pipe."""
from base64 import b64encode
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from graphify.affected import affected_nodes, load_graph

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "graph-sync"))
from snapshot import snapshot

SEEDS = ("graph_sync_snapshot", "src_features_home_data_readhome", "src_features_graph_data_readgraph",
         "src_server_owner_isowner", "src_features_graph_renderer_mount", "src_server_database_graph_receive")


def reference(root):
    # Freeze the exact bytes for both readers in case a background update runs.
    path = root / "graphify-out" / "graph.json"
    path.parent.mkdir()
    path.write_bytes((ROOT / "graphify-out" / "graph.json").read_bytes())
    graph = load_graph(path)
    sha = json.loads(path.read_bytes())["built_at_commit"]
    payload, _, _ = snapshot(root, "test/sample", sha, "2026-01-01T00:00:00Z")
    cli = Path(sys.executable).with_name("graphify.exe" if os.name == "nt" else "graphify")
    commands = {}
    for seed in SEEDS:
        result = subprocess.run(
            [str(cli), "affected", seed], cwd=root, capture_output=True,
            encoding="utf-8", env={**os.environ, "PYTHONUTF8": "1"}, check=True, timeout=15,
        )
        commands[seed] = [line for line in result.stdout.splitlines() if line.startswith("- ")]

    # Graphify CLI doesn't print per-hit depths. Read them from the same installed library.
    expected = {}
    for seed in graph:
        records = []
        for hit in affected_nodes(graph, seed):
            node = graph.nodes[hit.node_id]
            file = node.get("source_file") or "-"
            location = node.get("source_location") or ""
            if hit.via_location:
                file = hit.via_file or file
                location = hit.via_location
                if len(hit.via_lines) > 1:
                    location = ",".join(f"L{line}" for line in hit.via_lines)
            records.append([hit.node_id, hit.depth, hit.via_relation, file, location])
        expected[seed] = records
    return dict(sha=sha, payload=b64encode(payload).decode("ascii"), commands=commands, expected=expected)


if __name__ == "__main__":
    with TemporaryDirectory(prefix="rakitin-parity-") as work:
        json.dump(reference(Path(work)), sys.stdout)
