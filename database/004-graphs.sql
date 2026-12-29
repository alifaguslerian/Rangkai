CREATE TABLE IF NOT EXISTS graph_snapshots (
  github_repo_id bigint NOT NULL REFERENCES repositories,
  commit_sha text NOT NULL CHECK (commit_sha ~ '^[0-9a-f]{40}$'),
  committed_at timestamptz NOT NULL,
  graphify_version text NOT NULL,
  payload_gzip bytea NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (github_repo_id, commit_sha)
);

CREATE TABLE IF NOT EXISTS graph_parts (
  github_repo_id bigint NOT NULL REFERENCES repositories,
  digest text NOT NULL CHECK (digest ~ '^[0-9a-f]{64}$'),
  part_index integer NOT NULL CHECK (part_index BETWEEN 0 AND 15),
  content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 3000000),
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (github_repo_id, digest, part_index)
);
CREATE INDEX IF NOT EXISTS graph_parts_expiry ON graph_parts(received_at);
