-- Satu posisi per node, termasuk node yang hanya ada di snapshot lama.
CREATE TABLE IF NOT EXISTS graph_positions (
  github_repo_id bigint NOT NULL REFERENCES repositories,
  node_id text NOT NULL CHECK (node_id <> ''),
  x double precision NOT NULL CHECK (x BETWEEN 0 AND 1360),
  y double precision NOT NULL CHECK (y BETWEEN 0 AND 640),
  PRIMARY KEY (github_repo_id, node_id)
);
