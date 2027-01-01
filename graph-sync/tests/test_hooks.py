from pathlib import Path
import subprocess
import tempfile
import time
import unittest

from hooks import HOOKS, install, queue_dir


def git(cwd, *args, stdin=None):
    result = subprocess.run(["git", "-c", "user.name=Test", "-c", "user.email=test@example.invalid",
                             "-c", "commit.gpgSign=false", *args], cwd=cwd, text=True,
                            input=stdin, capture_output=True, timeout=15)
    if result.returncode or "tertunda" in result.stderr:
        raise AssertionError(result.stderr)
    return result.stdout.strip()


class HookTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.base = Path(temp.name)
        self.repo = self.base / "repo with space"
        git(self.base, "init", "-b", "main", self.repo.name)
        self.hooks = self.repo / ".git/hooks"
        self.script = self.base / "graph's script.py"
        self.script.write_text(f"""
from pathlib import Path
import sys
sys.path.insert(0, {str(Path(__file__).resolve().parents[1])!r})
import hooks
if sys.argv[1:] == ['hook']:
    hooks.launch(Path.cwd(), Path(__file__))
elif sys.argv[1:] == ['sync', '--queued']:
    import socket
    Path('.git/background').touch()
    socket.create_connection(('127.0.0.1', 0), timeout=0.2)
else:
    raise ValueError('unexpected arguments')
""", encoding="utf-8")

    def wait_for_attempt(self):
        marker = self.repo / ".git/background"
        for _ in range(100):
            if marker.exists():
                marker.unlink()
                return
            time.sleep(0.05)
        self.fail("no sync attempt")

    def test_commit_pull_and_rewrite_while_offline(self):
        previous = self.hooks / "post-rewrite"
        content = b'#!/bin/sh\necho "$1" >.git/received\ncat >>.git/received\n'
        previous.write_bytes(content)
        previous.chmod(0o755)
        install(self.repo, self.script)
        install(self.repo, self.script)
        self.assertEqual(previous.with_name("post-rewrite.before-rakitin").read_bytes(), content)
        git(self.repo, "commit", "--allow-empty", "-m", "one")
        self.wait_for_attempt()
        first = git(self.repo, "rev-parse", "HEAD")
        upstream = self.base / "remote"
        git(self.base, "clone", str(self.repo), str(upstream))
        git(upstream, "commit", "--allow-empty", "-m", "two")
        second = git(upstream, "rev-parse", "HEAD")
        git(self.repo, "pull", "--ff-only", str(upstream), "main")
        self.wait_for_attempt()
        self.assertEqual({file.name for file in queue_dir(self.repo).iterdir()}, {first, second})
        git(self.repo, "hook", "run", "post-rewrite", "--to-stdin=.git/HEAD", "--", "rebase")
        self.wait_for_attempt()
        self.assertEqual((self.repo / ".git/received").read_text(),
                         "rebase\n" + (self.repo / ".git/HEAD").read_text())

    def test_refuse_graphify_before_modifying_any_hook(self):
        path = self.hooks / HOOKS[-1]
        path.write_bytes(b"#!/bin/sh\ngraphify update .\n")
        with self.assertRaisesRegex(ValueError, "Graphify"):
            install(self.repo, self.script)
        self.assertFalse((self.hooks / HOOKS[0]).exists())
