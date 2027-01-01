import os
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from snapshot import documents

SCRIPT = Path(__file__).resolve().parents[1] / "rakitin.py"


class InitTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.repo = Path(temp.name) / "project baru"
        self.repo.mkdir()
        subprocess.run(["git", "init", "-q"], cwd=self.repo, check=True)

    def init(self, cwd=None, success=True):
        result = subprocess.run([sys.executable, str(SCRIPT), "init"], cwd=cwd or self.repo,
                                capture_output=True, encoding="utf-8", timeout=15,
                                env={**os.environ, "PYTHONUTF8": "1"})
        self.assertEqual(result.returncode == 0, success, result.stderr)
        return result.stdout + result.stderr

    def test_new_repo_from_subfolder_and_repeat(self):
        sub = self.repo / "src"
        sub.mkdir()
        self.init(sub)
        paths = ["AGENTS.md", "docs/STATUS.md", "docs/DECISIONS.md"]
        before = [(self.repo / name).stat().st_mtime_ns for name in paths]
        self.assertEqual(set(documents(self.repo)), {"STATUS", "DECISIONS"})
        self.assertIn("graphify affected", (self.repo / paths[0]).read_text(encoding="utf-8"))
        self.assertIn("## Status sekarang", documents(self.repo)["STATUS"])
        self.assertNotIn("Usulan", self.init())
        self.assertEqual(before, [(self.repo / name).stat().st_mtime_ns for name in paths])
        self.assertFalse(list(sub.iterdir()))
        self.assertFalse((self.repo / ".git/hooks/post-commit").exists())
        self.assertFalse(subprocess.check_output(["git", "ls-files"], cwd=self.repo))

    def test_existing_files_untouched_and_proposal_only_in_terminal(self):
        (self.repo / "docs").mkdir()
        files = {"AGENTS.md": b"# aturan lama\r\nPRIVATE_MARKER", "STATUS.md": b"",
                 "docs/DECISIONS.md": b"\xef\xbb\xbf# Lama\r\n"}
        for name, content in files.items():
            (self.repo / name).write_bytes(content)
        output = self.init()
        self.assertIn("Usulan", output)
        self.assertIn("graphify affected", output)
        self.assertNotIn("PRIVATE_MARKER", output)
        self.assertFalse((self.repo / "docs/STATUS.md").exists())
        for name, content in files.items():
            self.assertEqual((self.repo / name).read_bytes(), content)

    def test_partial_project_and_deleted_file(self):
        agents = self.repo / "AGENTS.md"
        agents.write_text("aturan")
        subprocess.run(["git", "add", "AGENTS.md"], cwd=self.repo, check=True)
        agents.unlink()
        (self.repo / "DECISIONS.md").write_text("lama")
        self.init()
        self.assertFalse(agents.exists())
        self.assertTrue((self.repo / "docs/STATUS.md").exists())
        self.assertFalse((self.repo / "docs/DECISIONS.md").exists())

    def test_other_writer_wins_between_check_and_create(self):
        from project_init import initialize
        original = Path.open
        target = self.repo / "docs/STATUS.md"

        def competing_open(path, mode="r", *args, **kwargs):
            if path == target and not target.exists():
                with original(target, "xb") as stream:
                    stream.write(b"datang duluan")
            return original(path, mode, *args, **kwargs)

        with patch.object(Path, "open", competing_open), redirect_stdout(StringIO()):
            initialize(self.repo)
        self.assertEqual(target.read_bytes(), b"datang duluan")

    def test_conflicting_docs_file_stops_before_writing(self):
        (self.repo / "docs").write_bytes(b"lama")
        self.init(success=False)
        self.assertEqual((self.repo / "docs").read_bytes(), b"lama")
        self.assertFalse((self.repo / "AGENTS.md").exists())

    def test_staged_deletion_and_mixed_locations(self):
        (self.repo / "docs").mkdir()
        (self.repo / "STATUS.md").write_text("lama")
        (self.repo / "docs/DECISIONS.md").write_text("lama")
        def git(*args):
            subprocess.run(["git", "-c", "user.name=Test", "-c", "user.email=test@example.org",
                            *args], cwd=self.repo, capture_output=True, check=True)
        git("add", ".")
        git("commit", "--no-gpg-sign", "-m", "Initial")
        (self.repo / "docs/DECISIONS.md").unlink()
        git("add", "-u")
        self.init()
        self.assertFalse((self.repo / "docs/DECISIONS.md").exists())
        rules = (self.repo / "AGENTS.md").read_text(encoding="utf-8")
        self.assertIn("STATUS.md dan docs/DECISIONS.md", rules)
        self.assertNotIn("docs/STATUS.md", rules)

    def test_docs_redirect_is_refused(self):
        outside = self.repo.parent / "elsewhere"
        outside.mkdir()
        docs = self.repo / "docs"
        if os.name == "nt":
            subprocess.run(["cmd.exe", "/d", "/c", "mklink", "/J", str(docs), str(outside)],
                           check=True, capture_output=True)
        else:
            docs.symlink_to(outside, target_is_directory=True)
        self.init(success=False)
        self.assertFalse(list(outside.iterdir()))
        self.assertFalse((self.repo / "AGENTS.md").exists())
