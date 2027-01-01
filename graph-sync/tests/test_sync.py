import gzip
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import os
from pathlib import Path
import tempfile
from threading import Thread
import time
import unittest
from unittest.mock import patch

from hooks import queue_dir, install
from rakitin import SCRIPT, origin, sync
from snapshot import snapshot
from .test_hooks import git


class SyncTests(unittest.TestCase):
    def test_unknown_schema_and_wrong_commit(self):
        with tempfile.TemporaryDirectory() as base:
            root = Path(base)
            (root / "graphify-out").mkdir()
            for version in (1, 2):
                data = {"graph": {"schema_version": version, "graphify_version": "0.9.136"},
                        "built_at_commit": "other"}
                (root / "graphify-out/graph.json").write_text(json.dumps(data))
                with self.assertRaises(ValueError):
                    snapshot(root, "test/sample", "abc", "")

    def test_real_commit_pull_and_payload(self):
        received = {}
        offline = False

        class Receiver(BaseHTTPRequestHandler):
            def do_POST(self):
                body = self.rfile.read(int(self.headers["Content-Length"]))
                if offline:
                    self.send_response(503)
                    self.end_headers()
                    return
                received[self.headers["X-Commit"]] = gzip.decompress(body)
                self.send_response(204)
                self.end_headers()

            def log_message(self, *args):
                pass

        with tempfile.TemporaryDirectory() as base:
            http = HTTPServer(("127.0.0.1", 0), Receiver)
            self.addCleanup(http.server_close)
            Thread(target=http.serve_forever, daemon=True).start()
            self.addCleanup(http.shutdown)
            root = Path(base) / "source"
            git(base, "init", "-b", "main", str(root))
            with self.assertRaises(ValueError):
                origin(root)
            git(root, "remote", "add", "origin", "git@github.com:test/sample.git")
            self.assertEqual(origin(root), "test/sample")
            install(root, SCRIPT)
            (root / "main.py").write_text('def first():\n    return "PRIVATE_SOURCE_MARKER"\n')
            (root / ".env").write_text("PASSWORD=PRIVATE_ENV_MARKER")
            (root / "README.md").write_text("Project\n```py\nPRIVATE_DOC_MARKER\n```")
            (root / "package.json").write_text('{"dependencies":{"abc":"1.2"},"scripts":{"x":"PRIVATE_SCRIPT_MARKER"}}')
            git(root, "add", "main.py", ".env", "README.md", "package.json")

            def wait_for_upload():
                sha = git(root, "rev-parse", "HEAD")
                for _ in range(300):
                    if sha in received and not (queue_dir(root) / sha).exists():
                        break
                    time.sleep(0.1)
                self.assertIn(sha, received)
                self.assertFalse((queue_dir(root) / sha).exists())
                self.assertTrue((queue_dir(root).parent / "history.json").is_file())
                self.assertNotIn(b"PRIVATE_", received[sha])
                self.assertNotIn(b".env", received[sha])
                data = json.loads(received[sha])
                self.assertEqual(data["built_at_commit"], sha)
                self.assertEqual(data["documents"]["README"], "Project")
                self.assertTrue(data["nodes"])
                self.assertTrue(all("metadata" not in n for n in data["nodes"]))
                return len(data["nodes"])

            with patch.dict(os.environ, RAKITIN_URL=f"http://127.0.0.1:{http.server_port}",
                            GRAPH_SYNC_KEY="t"*40):
                git(root, "commit", "-m", "first")
                before = wait_for_upload()
                upstream = Path(base) / "upstream"
                git(base, "clone", str(root), str(upstream))
                (upstream / "more.py").write_text("def second():\n    return 123\n")
                git(upstream, "add", "more.py")
                git(upstream, "commit", "-m", "second")
                git(root, "pull", "--ff-only", str(upstream), "main")
                self.assertGreater(wait_for_upload(), before)
                offline = True
                with self.assertRaisesRegex(ValueError, "503"):
                    sync(root)
                latest = git(root, "rev-parse", "HEAD")
                self.assertTrue((queue_dir(root) / latest).exists())
                offline = False
                sync(root, queued=True)
                self.assertFalse((queue_dir(root) / latest).exists())
