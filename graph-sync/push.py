"""Install a public-repository workflow or run one of its isolated steps."""
import argparse
import hmac
import os
from pathlib import Path
import re
import subprocess
import sys

from rakitin import build, git, origin, settings, upload

TOOLS = Path(__file__).resolve().parents[1]


def project_key(master, repo):
    return hmac.digest(master.encode(), ("rakitin:graph:v1:" + repo.lower()).encode(), "sha256").hex()


def prepare(root, site):
    if not re.fullmatch(r"https://[A-Za-z0-9.-]+", site):
        raise ValueError("Gunakan origin HTTPS dashboard sendiri tanpa path.")
    origin(root)
    template = Path(__file__).with_name("push.yml.template").read_text("utf-8")
    text = (template.replace("__TOOLS_REPO__", origin(TOOLS))
            .replace("__TOOLS_SHA__", git(TOOLS, "rev-parse", "HEAD"))
            .replace("__SITE__", site))
    folder = root / ".github" / "workflows"
    for parent in (folder.parent, folder):
        if parent.is_symlink() or parent.resolve().parent != parent.parent:
            raise ValueError("Periksa folder workflow.")
        parent.mkdir(exist_ok=True)
    with (folder / "rakitin.yml").open("x", encoding="utf-8", newline="\n") as stream:
        stream.write(text)


def ci(action):
    root = Path.cwd() / "project"
    repo = origin(root)
    sha = os.environ["GITHUB_SHA"]
    if repo != os.environ["GITHUB_REPOSITORY"] or not re.fullmatch("[0-9a-f]{40}", sha):
        raise ValueError("Identitas push tidak cocok.")
    archive = Path.cwd() / "snapshot.gz"
    if action == "build":
        data, _, _ = build(root, repo, sha)
        with archive.open("xb") as stream:
            stream.write(data)
    else:
        url, key = settings("RAKITIN_PROJECT_KEY")
        if not url.startswith("https://"):
            raise ValueError("Dashboard harus memakai HTTPS.")
        upload(url, key, repo, sha, archive.read_bytes())


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["prepare", "key", "build", "upload"])
    parser.add_argument("site", nargs="?")
    args = parser.parse_args()
    if args.action in ("build", "upload"):
        ci(args.action)
        return
    root = Path(git(Path.cwd(), "rev-parse", "--show-toplevel"))
    if args.action == "prepare":
        prepare(root, (args.site or "").rstrip("/"))
        print("Workflow dibuat. Periksa dan commit sendiri setelah konfigurasi secret.")
    else:
        _, master = settings("GRAPH_SYNC_KEY")
        key = project_key(master, origin(root))
        if os.name == "nt":
            clip = Path(os.environ["SystemRoot"]) / "System32" / "clip.exe"
            subprocess.run([str(clip)], input=key.encode("ascii"), check=True)
            print("Tempel sebagai RAKITIN_PROJECT_KEY di GitHub Actions. Bersihkan clipboard setelahnya.")
        else:
            subprocess.run(["gh", "secret", "set", "RAKITIN_PROJECT_KEY", "--repo", origin(root)],
                           input=key.encode("ascii"), check=True)


if __name__ == "__main__":
    try:
        main()
    except FileExistsError:
        sys.exit("File sudah ada, tidak ditimpa.")
    except ValueError as exc:
        sys.exit(str(exc))
    except (OSError, KeyError, subprocess.SubprocessError):
        sys.exit("Periksa repo, Graphify, kunci project dan koneksi dashboard.")
