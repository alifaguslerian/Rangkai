"""Git hooks only enqueue the commit. Analysis and HTTP run in a separate process."""
import os
from pathlib import Path
import shlex
import subprocess
import sys

HOOKS = ("post-commit", "post-merge", "post-rewrite")
MARKER = b"#!/bin/sh\n# Rakitin graph-sync v1\n"


def _git(repo: Path, *args: str) -> str:
    return subprocess.check_output(
        ["git", *args], cwd=repo, text=True, encoding="utf-8", stderr=subprocess.DEVNULL
    ).strip()


def queue_dir(repo: Path) -> Path:
    common = _git(repo, "rev-parse", "--path-format=absolute", "--git-common-dir")
    return Path(common) / "rakitin" / "queue"


def launch(repo: Path, script: Path) -> None:
    sha = _git(repo, "rev-parse", "--verify", "HEAD^{commit}")
    queue = queue_dir(repo)
    queue.mkdir(parents=True, exist_ok=True)
    (queue / sha).touch(exist_ok=True)
    # Git exports repository-local variables to hooks. A later worktree checkout
    # must not inherit the original working tree's index or repository path.
    local = set(_git(repo, "rev-parse", "--local-env-vars").splitlines())
    env = {key: val for key, val in os.environ.items() if key not in local}
    options = ({"creationflags": subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.CREATE_NO_WINDOW}
               if os.name == "nt" else {"start_new_session": True})
    subprocess.Popen(
        [sys.executable, str(script.resolve()), "sync", "--queued"],
        cwd=repo, env=env, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL, close_fds=True, **options,
    )


def install(repo: Path, script: Path) -> None:
    hooks = Path(_git(repo, "rev-parse", "--path-format=absolute", "--git-path", "hooks"))
    common = queue_dir(repo).parents[1]
    if not hooks.resolve().is_relative_to(common.resolve()):
        raise ValueError("Direktori hook di luar folder Git. Hubungkan secara manual.")
    hooks.mkdir(parents=True, exist_ok=True)
    command = shlex.join([Path(sys.executable).as_posix(), script.resolve(strict=True).as_posix(), "hook"])
    command += " </dev/null || echo 'Graph-sync tertunda. Coba sync manual.' >&2\n"
    # Preflight all three hooks before touching any of them. Keep earlier hooks
    # byte-for-byte intact, including hooks implemented in other languages.
    pending = []
    for name in HOOKS:
        path = hooks / name
        previous = hooks / (name + ".before-rakitin")
        if path.is_symlink() or previous.is_symlink():
            raise ValueError(f"Hook {name} berupa symlink. Periksa manual.")
        original = path.read_bytes() if path.exists() else None
        managed = original is not None and original.startswith(MARKER)
        if not managed and previous.exists():
            raise ValueError(f"Cadangan hook {name} sudah ada. Periksa manual.")
        if original and not managed and b"graphify" in original.lower():
            raise ValueError(f"Hook {name} memuat Graphify. Lepaskan dulu untuk menghindari proses ganda.")
        preserve = original is not None and not managed
        tail = 'exit 0\n'
        if (preserve and os.access(path, os.X_OK)) or (managed and os.access(previous, os.X_OK)):
            tail = 'exec "$0.before-rakitin" "$@"\n'
        content = MARKER + (command + tail).encode("utf-8")
        if content != original:
            pending.append((path, previous, preserve, content))

    for path, previous, preserve, content in pending:
        staged = path.with_suffix(".rakitin-new")
        with staged.open("xb") as output:
            output.write(content)
        staged.chmod(0o755)
        if preserve:
            path.rename(previous)
        try:
            staged.replace(path)
        except OSError:
            if preserve:
                previous.rename(path)
            raise
