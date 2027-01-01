import gzip
import io
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import weekly


class BackupTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name)
        home = patch.object(Path, "home", return_value=self.home)
        home.start()
        self.addCleanup(home.stop)
        opener = patch.object(weekly, "build_opener")
        self.download = opener.start().return_value.open
        self.addCleanup(opener.stop)
        self.archive = {"format": "rakitin-statistics", "version": 1,
                        "createdAt": "2026-12-29T02:00:00.000Z",
                        "data": {name: [] for name in weekly.COLUMNS}}
        self.url = "https://example.org"

    def response(self, payload=None):
        body = io.BytesIO(payload if payload is not None else gzip.compress(json.dumps(self.archive).encode()))
        body.status = 200
        self.download.return_value = body

    def test_weekly(self):
        self.response()
        path = weekly.backup(self.url, "test")
        self.assertEqual(path.parent, self.home / "Documents" / "Rakitin" / "backups")
        self.assertEqual(json.loads(gzip.decompress(path.read_bytes())), self.archive)
        request = self.download.call_args.args[0]
        self.assertEqual(request.full_url, self.url + "/api/sync/backup")
        self.assertEqual(request.get_header("Authorization"), "Bearer test")
        self.assertIsNone(weekly.backup(self.url, "test"))
        self.download.assert_called_once()
        os.utime(path, (0, 0))
        self.response()
        self.assertNotEqual(path, weekly.backup(self.url, "test"))
        self.assertTrue(path.exists())

    def test_reject_corrupt_or_unexpected_data_and_retry(self):
        self.response(b"error")
        with self.assertRaises(gzip.BadGzipFile):
            weekly.backup(self.url, "test")
        self.archive["data"]["traffic_daily"] = [{"total": 1}]
        self.response()
        with self.assertRaises(ValueError):
            weekly.backup(self.url, "test")
        self.assertFalse(any(p.is_file() for p in self.home.rglob("*")))
        self.archive["data"]["traffic_daily"] = []
        self.response()
        self.assertTrue(weekly.backup(self.url, "test").is_file())

    def test_transport_and_size(self):
        with self.assertRaises(ValueError):
            weekly.backup("http://example.org", "test")
        with self.assertRaises(ValueError):
            weekly.NoRedirect().redirect_request()
        self.download.assert_not_called()
        self.response()
        with patch.object(weekly, "MAX_JSON", 32), self.assertRaises(ValueError):
            weekly.backup(self.url, "test")
        self.assertFalse(any(p.is_file() for p in self.home.rglob("*")))

    @unittest.skipUnless(os.name == "nt", "Windows")
    @patch("weekly.subprocess.run")
    def test_schedule_without_real_task(self, run):
        script = self.home / "space here" / "main.py"
        weekly.schedule(script)
        self.assertEqual(run.call_args.kwargs["env"]["RAKITIN_SCRIPT"], str(script.resolve()))
        self.assertIn("StartWhenAvailable", run.call_args.args[0][-1])
        self.assertIn("backup", run.call_args.args[0][-1])


if __name__ == "__main__":
    unittest.main()
