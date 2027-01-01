import gzip
from io import StringIO
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from hooks import queue_dir
import rakitin
from .test_hooks import git


class HistoryTests(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.repo = Path(work.name) / "test repo"
        git(work.name, "init", "-b", "main", str(self.repo))

    def commit(self, filename, text):
        (self.repo / filename).write_text(text, encoding="utf-8")
        git(self.repo, "add", filename)
        git(self.repo, "commit", "-m", "test")
        return git(self.repo, "rev-parse", "HEAD")

    def test_even_spacing(self):
        commits = list(range(121))
        selected = rakitin.sample_commits(commits, 50)
        self.assertEqual(len(selected), 50)
        self.assertEqual([selected[0], selected[-1]], [0, 120])
        self.assertEqual(set(b - a for a, b in zip(selected, selected[1:])), {2, 3})
        self.assertEqual(rakitin.sample_commits(commits, 1), [120])
        self.assertEqual(rakitin.sample_commits(commits[:5], 50), commits[:5])

    def test_dry_run_no_credentials_or_remote_and_first_parent_only(self):
        first = self.commit("readme.md", "# Hello")
        git(self.repo, "switch", "-c", "side")
        side = self.commit("other.py", "x = 1")
        git(self.repo, "switch", "main")
        middle = self.commit("a.py", "x = 2")
        git(self.repo, "merge", "--no-edit", "side")
        last = git(self.repo, "rev-parse", "HEAD")

        def run(*flags):
            return subprocess.run([sys.executable, str(rakitin.SCRIPT), "history", "--dry-run", *flags],
                                  cwd=self.repo, capture_output=True, text=True, timeout=15)

        result = run()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertNotIn(side[:8], result.stdout)
        self.assertLess(result.stdout.index(first[:8]), result.stdout.index(middle[:8]))
        self.assertLess(result.stdout.index(middle[:8]), result.stdout.index(last[:8]))
        self.assertNotIn(middle[:8], run("--limit", "2").stdout)
        self.assertNotEqual(run("--limit", "0").returncode, 0)
        self.assertFalse(queue_dir(self.repo).parent.exists())
        self.assertFalse((self.repo / "graphify-out").exists())

    def test_graphify_each_commit_preserves_local_state(self):
        git(self.repo, "remote", "add", "origin", "git@github.com:test/example.git")
        first = self.commit("a.py", "def first():\n    return 1\n")
        second = self.commit("a.py", "def second():\n    return 2\n")
        (self.repo / "a.py").write_text("def uncommitted(): pass")
        history = queue_dir(self.repo).parent / "history.json"
        history.parent.mkdir()
        history.write_bytes(b"original")
        before = git(self.repo, "worktree", "list", "--porcelain")
        received = []

        def capture(url, key, name, sha, payload):
            data = json.loads(gzip.decompress(payload))
            self.assertEqual(data["built_at_commit"], sha)
            self.assertEqual(name, "test/example")
            self.assertNotIn("uncommitted", str(data))
            self.assertNotIn("history", data)
            received.append((sha, [node["label"] for node in data["nodes"]]))

        with patch.object(rakitin, "settings", return_value=("local", "key")), \
                patch.object(rakitin, "upload", side_effect=capture), patch("sys.stdout", new=StringIO()):
            rakitin.reconstruct(self.repo)
        self.assertEqual([r[0] for r in received], [first, second])
        self.assertIn("first()", received[0][1])
        self.assertIn("second()", received[1][1])
        self.assertNotIn("first()", received[1][1])
        self.assertEqual(git(self.repo, "worktree", "list", "--porcelain"), before)
        self.assertEqual(git(self.repo, "rev-parse", "HEAD"), second)
        self.assertEqual((self.repo / "a.py").read_text(), "def uncommitted(): pass")
        self.assertEqual(history.read_bytes(), b"original")
        self.assertFalse(queue_dir(self.repo).exists())

    def test_stop_after_rejection_without_changing_queue(self):
        git(self.repo, "remote", "add", "origin", "git@github.com:test/example.git")
        first = self.commit("a.py", "a = 1")
        self.commit("a.py", "a = 2")
        with patch.object(rakitin, "settings", return_value=("local", "key")), \
                patch.object(rakitin, "build", return_value=(b"payload", 1, 0)), \
                patch.object(rakitin, "upload", side_effect=ValueError("HTTP 503")) as upload, \
                self.assertRaisesRegex(ValueError, first[:8] + ".*HTTP 503"):
            rakitin.reconstruct(self.repo)
        upload.assert_called_once()
        self.assertFalse(queue_dir(self.repo).exists())
