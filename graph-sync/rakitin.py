"""Run with the Python interpreter from Rakitin's dedicated virtual environment."""
import argparse
from hashlib import sha256
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, build_opener

import hooks
from project_init import initialize
from snapshot import snapshot
import weekly

SCRIPT = Path(__file__).resolve()
PART = 3_000_000


def git(root, *args):
    return subprocess.check_output(["git", *args], cwd=root, encoding="utf-8",
                                   stderr=subprocess.DEVNULL).strip()


def origin(root):
    try:
        remote = git(root, "remote", "get-url", "origin")
    except subprocess.CalledProcessError:
        raise ValueError("Remote origin belum ada.") from None
    found = re.fullmatch(r"(?:https://github\.com/|git@github\.com:|ssh://git@github\.com/)([\w-]+/[\w.-]+?)(?:\.git)?/?", remote, re.I)
    if not found:
        raise ValueError("Origin harus alamat GitHub tanpa token.")
    return found[1]


def settings(key):
    values = {}
    config = SCRIPT.parents[1] / ".env"
    if config.exists():
        for line in config.read_text("utf-8-sig").splitlines():
            name, _, value = line.partition("=")
            if name in ("RAKITIN_URL", key):
                values[name] = value.strip().strip("'\"")
    url = os.environ.get("RAKITIN_URL", values.get("RAKITIN_URL", "")).rstrip("/")
    token = os.environ.get(key, values.get(key, ""))
    target = urlsplit(url)
    local = target.scheme == "http" and target.hostname in ("localhost", "127.0.0.1", "::1")
    if not target.hostname or target.username or target.query or target.fragment or (target.scheme != "https" and not local):
        raise ValueError("Periksa RAKITIN_URL. Gunakan HTTPS atau localhost.")
    if len(token) < 32:
        raise ValueError("Isi " + key + " di .env Rakitin.")
    return url, token


def upload(url, key, name, sha, data):
    digest = sha256(data).hexdigest()
    count = (len(data) + PART - 1) // PART
    if count > 16:
        raise ValueError("Snapshot melewati batas 16 bagian.")
    for i in range(count):
        request = Request(url + "/api/sync/graph", data[i*PART:(i+1)*PART], headers={
            "Authorization": "Bearer " + key, "Content-Type": "application/octet-stream",
            "X-Repository": name, "X-Commit": sha, "X-Digest": digest,
            "X-Index": str(i), "X-Count": str(count)})
        try:
            with build_opener(weekly.NoRedirect()).open(request, timeout=90) as response:
                if response.status == 204:
                    return
                if response.status != 202:
                    break
        except HTTPError as exc:
            if exc.code == 404:
                raise ValueError("Origin tidak cocok dengan repo aktif di Rakitin.") from None
            raise ValueError(f"Server menolak snapshot (HTTP {exc.code}).") from None
    raise ValueError("Server belum mengonfirmasi snapshot.")


def build(root, name, sha, history=None):
    timestamp = git(root, "show", "-s", "--format=%cI", sha)
    exe = Path(sys.executable).with_name("graphify.exe" if os.name == "nt" else "graphify")
    with tempfile.TemporaryDirectory(prefix="rakitin-") as tmp:
        checkout = Path(tmp) / "tree"
        opts = ("-c", "core.hooksPath=" + str(Path(tmp) / "no-hooks"), "worktree")
        git(root, *opts, "add", "--detach", "--quiet", str(checkout), sha)
        try:
            if (checkout / "graphify-out").exists() or any(p.is_symlink() for p in checkout.rglob("*")):
                raise ValueError("Worktree memuat symlink atau graphify-out terlacak.")
            output = checkout / "graphify-out"
            if history and history.exists():
                output.mkdir()
                shutil.copyfile(history, output / "history.json")
            # Only committed files are checked out. Never forward dashboard credentials.
            env = {k: v for k, v in os.environ.items() if k not in
                   ("GRAPH_SYNC_KEY", "BACKUP_SYNC_KEY", "DATABASE_URL", "GITHUB_TOKEN", "CRON_SECRET", "OWNER_PASSWORD_HASH")}
            subprocess.run([str(exe), "update", ".", "--history"], cwd=checkout, env=env,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True, timeout=900)
            result = snapshot(checkout, name, sha, timestamp)
            if history:
                stage = history.with_suffix(".tmp")
                shutil.copyfile(output / "history.json", stage)
                stage.replace(history)
            return result
        finally:
            git(root, *opts, "remove", "--force", str(checkout))


def sync(root, queued=False, measure=False):
    name = origin(root)
    sha = git(root, "rev-parse", "HEAD")
    if measure:
        data, nodes, links = build(root, name, sha)
        print(f"{sha[:8]}: {nodes} node, {links} garis, {len(data)} byte gzip")
        return
    url, key = settings("GRAPH_SYNC_KEY")
    folder = hooks.queue_dir(root)
    folder.mkdir(parents=True, exist_ok=True)
    binding = folder.parent / "origin"
    if binding.exists() and binding.read_text().strip().lower() != name.lower():
        raise ValueError("Origin berubah. Periksa antrean sebelum menyambung ulang.")
    if not binding.exists():
        binding.write_text(name)
    if not queued:
        (folder / sha).touch()
    # Serialize history updates across simultaneous commits. OS releases on exit.
    with (folder.parent / "worker.lock").open("a+b") as lock:
        if os.name == "nt":
            import msvcrt
            lock.seek(0)
            msvcrt.locking(lock.fileno(), msvcrt.LK_LOCK, 1)
        else:
            import fcntl
            fcntl.flock(lock, fcntl.LOCK_EX)
        while True:
            pending = [f for f in folder.iterdir() if re.fullmatch("[0-9a-f]{40}", f.name)]
            if not pending:
                break
            item = min(pending, key=lambda f: f.stat().st_mtime_ns)
            data, nodes, links = build(root, name, item.name, folder.parent / "history.json")
            upload(url, key, name, item.name, data)
            item.unlink(missing_ok=True)
            print(f"{item.name[:8]} tersimpan: {nodes} node, {links} garis, {len(data)} byte gzip")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["init","connect","hook","sync","measure","backup","schedule"])
    parser.add_argument("--queued", action="store_true")
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()
    if args.action == "init":
        if args.force or args.queued:
            parser.error("init tidak menerima --force atau --queued.")
        initialize(Path(git(Path.cwd(), "rev-parse", "--show-toplevel")))
    elif args.action == "backup":
        print(weekly.backup(*settings("BACKUP_SYNC_KEY"), force=args.force) or "Backup belum jatuh tempo.")
    elif args.action == "schedule":
        settings("BACKUP_SYNC_KEY")
        weekly.schedule(SCRIPT)
    elif args.action == "hook":
        hooks.launch(Path.cwd(), SCRIPT)
    else:
        root = Path(git(Path.cwd(), "rev-parse", "--show-toplevel"))
        sync(root, args.queued, args.action == "measure")
        if args.action == "connect":
            hooks.install(root, SCRIPT)
            print("Hook graph-sync terpasang.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, RuntimeError) as error:
        sys.exit(str(error))
    except (OSError, subprocess.SubprocessError, KeyError):
        sys.exit("Gagal menjalankan Git, Graphify atau menghubungi dashboard. Cek konfigurasi dan ulangi.")
