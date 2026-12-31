"""Build a transport snapshot strictly from committed, allowlisted fields."""
import gzip
import json
from pathlib import Path
import re
import tomllib

VERSION = "0.9.136"
NODE = "id label file_type source_file source_location community community_name".split()
LINK = "source target relation confidence source_file source_location".split()
SECRET = re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY|\b(?:gh[pousr]_|github_pat_|sk-)[\w-]{16,}|"
                    r"(?i:postgres(?:ql)?://[^/\s]+@|(?:password|secret|token|api_key)\s*[:=]\s*\S{12,})")


def safe(path):
    return not re.search(r"(^|[\\/])(\.env[^/]*|\.\.|\.git)([\\/]|$)|^([\\/]|\w:)", path or "", re.I)


def kind(node):
    file = (node.get("source_file") or "").replace("\\", "/").lower()
    if not file or "node_modules/" in file or file.startswith("vendor/"):
        return "external"
    if node.get("file_type") == "document":
        return "docs"
    if re.search(r"(^|/)(__tests__|tests?|specs?)/|[._](test|spec)\.|(^|/)test_", file):
        return "test"
    if re.search(r"(^|/)(package(-lock)?\.json|tsconfig.*\.json|pyproject\.toml|requirements.*\.txt|go\.mod)$|\.config\.|\.ya?ml$", file):
        return "config"
    return "app"


def documents(root):
    docs = {}
    for key in ("README", "DECISIONS", "STATUS"):
        for folder in (root, root / "docs"):
            path = folder / (key + ".md")
            if not path.is_file() or path.stat().st_size > 524288:
                continue
            # Do not copy fenced code, indented blocks, credentials or dotenv lines.
            text = path.read_text("utf-8", errors="replace")
            if SECRET.search(text):
                break
            lines, fence = [], None
            for line in text.splitlines():
                marker = re.match(r"^\s*(`{3,}|~{3,})", line)
                if marker:
                    if not fence:
                        fence = marker[1]
                    elif line.strip().rstrip(fence[0]) == "" and len(line.strip()) >= len(fence):
                        fence = None
                elif not fence and not line.startswith(("    ", "\t")) and not SECRET.search(line):
                    if not re.match(r"^\s*(export )?[A-Z_]+\s*=", line):
                        lines.append(line)
            docs[key] = "\n".join(lines)
            break
    return docs


def dependencies(root):
    for file in ("package.json", "composer.json", "requirements.txt", "pyproject.toml", "go.mod", "pubspec.yaml"):
        path = root / file
        if not path.is_file() or path.stat().st_size > 524288:
            continue
        text = path.read_text("utf-8", errors="replace")
        entries = []
        try:
            if file.endswith(".json"):
                data = json.loads(text)
                for key in ("dependencies", "devDependencies", "require", "require-dev"):
                    entries.extend(data.get(key, {}).items())
            elif file == "go.mod":
                entries = re.findall(r"^\s*(?:require\s+)?([\w./-]+)\s+(v\d[\w.-]*)", text, re.M)
            elif file == "pubspec.yaml":
                section = False
                for line in text.splitlines():
                    if line and not line[0].isspace():
                        section = line.strip() in ("dependencies:", "dev_dependencies:")
                    elif section and (m := re.match(r"^  ([\w-]+):\s*(.*)", line)):
                        entries.append(m.groups())
            else:
                lines = text.splitlines() if file.endswith(".txt") else tomllib.loads(text).get("project", {}).get("dependencies", [])
                for line in lines:
                    if m := re.match(r"^\s*([\w.-]+)\s*([<>=!~\d., ]*)", line):
                        entries.append(m.groups())
        except (ValueError, AttributeError, TypeError):
            continue
        for name, version in entries:
            if not re.fullmatch(r"@?[\w.-]+(?:/[\w.-]+)*", name):
                continue
            spec = version if isinstance(version, str) and re.fullmatch(r"[v\d.*~^<>=!, |+-]{1,80}", version) else ""
            yield {"file": file, "name": name, "version": spec}


def impact_rows(path: Path, data):
    # Lazy imports keep the foreground Git hook cheap. The pinned Graphify
    # version resolves override signatures locally, without shipping metadata.
    from graphify.affected import _overridden_members, load_graph
    from graphify.build import edge_lines

    # NetworkX groups parallel edges by neighbour. Iterating graph.edges()
    # instead would reorder incoming callers by the source node order.
    pairs = dict.fromkeys((e["source"], e["target"]) for e in data["links"])
    graph = load_graph(path)
    nodes = [{k: attrs[k] for k in NODE if k in attrs} | {"id": key, "kind": kind(attrs)}
             for key, attrs in graph.nodes(data=True) if safe(attrs.get("source_file"))]
    ids = {n["id"] for n in nodes}
    links, methods = [], set()
    for source, target in pairs:
        if source not in ids or target not in ids:
            continue
        entries = graph[source][target]
        for attrs in entries.values() if graph.is_multigraph() else (entries,):
            if not safe(attrs.get("source_file")):
                continue
            edge = {k: attrs[k] for k in LINK if k in attrs} | {"source": source, "target": target}
            if edge.get("source_location"):
                lines = edge_lines(attrs)
                if len(lines) > 1:
                    edge["source_location"] = ",".join(f"L{line}" for line in lines)
            if edge.get("relation") == "method":
                methods.add(target)
            links.append(edge)
    bases, members = {}, {}
    for node in nodes:
        if node["id"] in methods:
            targets = _overridden_members(graph, node["id"], bases, members)
            overrides = list(dict.fromkeys(key for key in targets if key in ids))
            if overrides:
                node["overrides"] = overrides
    return nodes, links


def snapshot(root: Path, repo, sha, timestamp):
    path = root / "graphify-out/graph.json"
    data = json.loads(path.read_bytes())
    meta = data["graph"]
    if meta.get("schema_version") != 1:
        raise ValueError("schema_version Graphify belum didukung.")
    if meta.get("graphify_version") != VERSION or data.get("built_at_commit") != sha:
        raise ValueError("Versi Graphify atau SHA berbeda dari commit yang diminta.")
    nodes, links = impact_rows(path, data)
    payload = {"repo": repo, "built_at_commit": sha, "committed_at": timestamp,
               "graph": {"schema_version": 1, "graphify_version": VERSION, "impact_version": 1},
               "nodes": nodes, "links": links, "documents": documents(root),
               "dependencies": list(dependencies(root))}
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    if SECRET.search(raw) or len(raw.encode()) > 64 * 1024 * 1024:
        raise ValueError("Snapshot terlalu besar atau memuat pola rahasia. Kiriman ditahan.")
    return gzip.compress(raw.encode(), mtime=0), len(nodes), len(links)
