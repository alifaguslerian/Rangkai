"""Siapkan dokumen lokal tanpa mengubah file lama, index atau hook Git."""
import stat
import subprocess
from pathlib import Path

RULES = """## Graphify

- Kalau graphify-out/graph.json tersedia, jalankan `graphify affected "<file atau simbol>"`
  sebelum mengedit. Jelaskan dampaknya dan periksa relasi yang terlewat di kode.
- Gunakan `graphify outline <file>`, `graphify callers <fungsi>` atau
  `graphify query "<pertanyaan>"` sesuai kebutuhan.
- Setelah perubahan, jalankan tes yang relevan. Kalau Graphify tersedia,
  perbarui peta dengan `graphify update . --history`.
- Jangan commit graphify-out/, file .env atau kredensial.
"""

TEMPLATES = {
    "STATUS.md": """# Status

## Tentang project

## Cara menjalankan

## Status sekarang

## Udah jadi

## Langkah berikutnya
""",
    "DECISIONS.md": """# Keputusan

## Disepakati

| No | Keputusan | Alasan |
|---|---|---|
""",
}


def check_path(path, directory=False):
    try:
        info = path.lstat()
    except FileNotFoundError:
        return False
    redirected = getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT
    valid = stat.S_ISDIR if directory else stat.S_ISREG
    if redirected or not valid(info.st_mode):
        raise ValueError(f"Periksa {path.name}. Tautan atau jenis file tidak didukung.")
    return True


def initialize(root: Path):
    docs = root / "docs"
    check_path(docs, directory=True)
    if (docs / ".git").exists():
        raise ValueError("Folder docs adalah repo Git lain.")

    # Dokumen yang dihapus di working tree atau di index juga milik pengguna.
    paths = ["AGENTS.md", *TEMPLATES, *("docs/" + name for name in TEMPLATES)]

    def tracked(*args):
        data = subprocess.check_output(["git", *args, "--", *paths], cwd=root)
        return set(data.decode("utf-8").split("\0"))

    reserved = tracked("ls-files", "-z")
    if subprocess.run(["git", "rev-parse", "--verify", "--quiet", "HEAD"],
                      cwd=root, stdout=subprocess.DEVNULL).returncode == 0:
        reserved.update(tracked("ls-tree", "-z", "--name-only", "HEAD"))
    present = {name for name in paths if check_path(root / name)}
    existing = reserved | present
    status = "STATUS.md" if "STATUS.md" in existing else "docs/STATUS.md"
    decisions = "DECISIONS.md" if "DECISIONS.md" in existing else "docs/DECISIONS.md"
    agent = f"""# Panduan agent

Baca {status} dan {decisions} sebelum mulai.
Perbarui progres dan langkah berikutnya setelah bekerja. Catat keputusan yang
disetujui beserta alasannya dengan nomor D-001 dan seterusnya. Jangan masukkan
rahasia ke dokumen yang bisa ikut terkirim dalam snapshot.

{RULES}"""
    for name, text in [(status, TEMPLATES["STATUS.md"]), (decisions, TEMPLATES["DECISIONS.md"]),
                       ("AGENTS.md", agent)]:
        if name in existing:
            print(f"Dilewati - {name}" if name in present else f"Tetap terhapus - {name}")
            continue
        path = root / name
        if path.parent == docs:
            docs.mkdir(exist_ok=True)
            check_path(docs, directory=True)
        try:
            # Mode eksklusif tetap melindungi file yang muncul setelah pemeriksaan.
            with path.open("x", encoding="utf-8", newline="\n") as stream:
                stream.write(text)
        except FileExistsError:
            print(f"Dilewati - {name}")
        else:
            print(f"Dibuat - {name}")

    if "AGENTS.md" in present:
        with (root / "AGENTS.md").open("rb") as stream:
            old = stream.read(524288).decode("utf-8", errors="replace").lower()
        if "graphify affected" not in old or "graphify update" not in old:
            print("\nUsulan untuk ditinjau (AGENTS.md tidak diubah)\n\n" + RULES)
