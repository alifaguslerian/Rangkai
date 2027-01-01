import gzip
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import push
from .test_hooks import git


class PushTest(unittest.TestCase):
    def test_public_push_snapshot_and_workflow(self):
        with TemporaryDirectory() as temp:
            base = Path(temp).resolve()
            source = base / "source"
            git(base, "init", "-b", "main", source.name)
            git(source, "remote", "add", "origin", "https://github.com/sample/repo.git")
            (source / "module.py").write_text("def run():\n    return 1\n")
            git(source, "add", "module.py")
            git(source, "commit", "-m", "example")
            sha = git(source, "rev-parse", "HEAD")
            with patch.object(push, "TOOLS", source):
                with self.assertRaises(ValueError):
                    push.prepare(source, "http://localhost")
                push.prepare(source, "https://example.org")
                with self.assertRaises(FileExistsError):
                    push.prepare(source, "https://example.org")
                workflow = (source / ".github/workflows/rakitin.yml").read_text()
                self.assertIn(sha, workflow)
                self.assertIn("TOOLS_REPO: sample/repo", workflow)
                self.assertIn('https://github.com/$TOOLS_REPO.git', workflow)
                self.assertIn('github.event.repository.default_branch', workflow)
                self.assertIn('!github.event.deleted', workflow)
                self.assertIn('for delay in', workflow)
                self.assertEqual(workflow.count('secrets.RAKITIN_PROJECT_KEY'), 1)
                self.assertNotIn("GRAPH_SYNC_KEY", workflow)
                self.assertNotIn("__SITE__", workflow)
            project = base / "project"
            git(base, "init", "-b", "main", project.name)
            git(project, "remote", "add", "origin", "https://github.com/sample/repo.git")
            git(project, "fetch", "--depth", "1", str(source), sha)
            key = push.project_key("test" * 8, "Sample/Repo")
            self.assertNotEqual(key, push.project_key("test" * 8, "sample/other"))
            # Restoring os.environ in place on Windows drops empty Git config values.
            with patch.object(Path, "cwd", return_value=base), patch.object(os, "environ", {
                **os.environ,
                "GITHUB_SHA": sha, "GITHUB_REPOSITORY": "sample/repo",
                "RAKITIN_URL": "https://example.org",
            }):
                push.ci("build")
                data = (base / "snapshot.gz").read_bytes()
                self.assertEqual(json.loads(gzip.decompress(data))["built_at_commit"], sha)
                with patch.dict(os.environ, RAKITIN_PROJECT_KEY=key), patch.object(push, "upload") as send:
                    push.ci("upload")
                    send.assert_called_once_with("https://example.org", key, "sample/repo", sha, data)
                with patch.dict(os.environ, GITHUB_REPOSITORY="sample/other"), self.assertRaises(ValueError):
                    push.ci("upload")
