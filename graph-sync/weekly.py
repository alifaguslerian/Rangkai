"""Unduh statistik mingguan tanpa menunggu aktivitas Git."""

import gzip
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from urllib.error import URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

MAX_JSON = 256 * 1024 * 1024
WEEK = 7 * 86400
COLUMNS = {
    "repositories": "github_repo_id owner_id full_name description visibility verified_at archived",
    "traffic_daily": "github_repo_id day kind total uniques",
    "traffic_snapshots": "github_repo_id fetched_at kind total uniques",
    "collection_runs": "id github_repo_id kind fetched_at first_day last_day success error_message",
}
NULLABLE = {"description", "verified_at", "error_message"}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise ValueError("Endpoint backup tidak boleh mengalihkan permintaan.")


def validate(path: Path):
    with gzip.open(path, "rb") as stream:
        raw = stream.read(MAX_JSON + 1)
    if len(raw) > MAX_JSON:
        raise ValueError("Ukuran JSON backup melewati batas.")
    archive = json.loads(raw.decode("utf-8"))
    invalid = ValueError("Format atau isi backup tidak valid.")
    if not isinstance(archive, dict) or archive.get("format") != "rakitin-statistics":
        raise invalid
    if type(archive.get("version")) is not int or archive["version"] != 1:
        raise invalid
    if not isinstance(archive.get("createdAt"), str):
        raise invalid
    datetime.fromisoformat(archive["createdAt"].replace("Z", "+00:00"))
    data = archive.get("data")
    if not isinstance(data, dict) or data.keys() != COLUMNS.keys():
        raise invalid
    for name, columns in COLUMNS.items():
        fields = set(columns.split())
        if not isinstance(data[name], list):
            raise invalid
        for row in data[name]:
            if not isinstance(row, dict) or row.keys() != fields:
                raise invalid
            for field, value in row.items():
                if not isinstance(value, str) and not (value is None and field in NULLABLE):
                    raise invalid


def backup(url: str, key: str, force: bool = False) -> Path | None:
    url = url.rstrip("/")
    parsed = urlsplit(url)
    local = parsed.scheme == "http" and parsed.hostname in ("localhost", "127.0.0.1", "::1")
    if not key or not parsed.hostname or parsed.username is not None or parsed.query or parsed.fragment:
        raise ValueError("Periksa alamat dashboard dan key backup.")
    if parsed.scheme != "https" and not local:
        raise ValueError("Backup memerlukan HTTPS di luar localhost.")
    folder = (Path.home() / "Documents" / "Rakitin" / "backups").resolve()
    if folder.is_relative_to(Path(__file__).resolve().parents[1]) or any(
        (p / ".git").exists() for p in (folder, *folder.parents)
    ):
        raise ValueError("Folder backup harus di luar repo.")
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    prefix = "rakitin-" + hashlib.sha256(url.encode()).hexdigest()[:12] + "-"
    now = time.time()
    if not force and any(
        not p.is_symlink() and p.is_file() and 0 <= now - p.stat().st_mtime < WEEK
        for p in folder.glob("rakitin-*.json.gz")
        if p.name.startswith(prefix) or (local and p.name.startswith("rakitin-20") and p.name[12:13] == "-")
    ):
        return None

    request = Request(url + "/api/sync/backup", headers={"Authorization": "Bearer " + key})
    try:
        response = build_opener(NoRedirect()).open(request, timeout=120)
    except URLError as exc:
        if not local or not isinstance(exc.reason, ConnectionRefusedError):
            raise
        # Before deployment, the local Next server may be off at the scheduled time.
        # Reuse the existing verified exporter. No secrets on the command line.
        project = Path(__file__).resolve().parents[1]
        result = subprocess.run(
            ["node", "--env-file=.env", "database/backup-cli.ts", "backup"],
            cwd=project, capture_output=True, check=True, timeout=180, encoding="utf-8",
        )
        final = Path(result.stdout.strip().split("Backup terverifikasi: ")[-1])
        if final.parent.resolve() != folder or not final.is_file():
            raise ValueError("Backup lokal gagal diverifikasi.")
        validate(final)
        return final
    with response:
        if response.status != 200:
            raise ValueError("Unduhan backup gagal.")
        file = tempfile.NamedTemporaryFile(dir=folder, suffix=".partial", delete=False)
        temporary = Path(file.name)
        try:
            with file:
                while chunk := response.read(65536):
                    if file.tell() + len(chunk) > MAX_JSON + 1024 * 1024:
                        raise ValueError("Arsip terlalu besar.")
                    file.write(chunk)
                file.flush()
                os.fsync(file.fileno())
            validate(temporary)
            stamp = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H-%M-%S-%fZ")
            final = folder / (prefix + stamp + ".json.gz")
            # Di Windows rename atomis dan menolak target yang sudah ada.
            if os.name == "nt":
                temporary.rename(final)
            else:
                os.link(temporary, final)
            return final
        finally:
            temporary.unlink(missing_ok=True)


def schedule(script: Path):
    if os.name != "nt":
        raise RuntimeError("Jadwalkan perintah backup setiap hari lewat cron atau launchd.")
    # Path dikirim sebagai data. Task hanya menyimpan executable, script dan subperintah.
    command = """
    $ErrorActionPreference = 'Stop'
    if (Get-ScheduledTask -TaskName 'Rakitin-WeeklyBackup' -ErrorAction SilentlyContinue) {
        throw 'Jadwal Rakitin sudah ada. Tidak ditimpa.'
    }
    $action = New-ScheduledTaskAction -Execute $env:RAKITIN_PYTHON -Argument ('"' + $env:RAKITIN_SCRIPT + '" backup')
    $daily = New-ScheduledTaskTrigger -Daily -At '09:00'
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
    Register-ScheduledTask -TaskName 'Rakitin-WeeklyBackup' -Action $action -Trigger $daily -Settings $settings | Out-Null
    """
    python = Path(sys.executable).with_name("pythonw.exe")
    subprocess.run(
        ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", command],
        env={**os.environ, "RAKITIN_PYTHON": str(python) if python.exists() else sys.executable,
             "RAKITIN_SCRIPT": str(script.resolve())},
        check=True,
    )
