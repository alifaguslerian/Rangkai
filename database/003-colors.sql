CREATE TABLE IF NOT EXISTS home_colors (
  audience text CHECK (audience IN ('owner', 'visitor')),
  slot smallint CHECK (slot BETWEEN 0 AND 4),
  github_repo_id bigint REFERENCES repositories,
  PRIMARY KEY (audience, slot),
  UNIQUE (audience, github_repo_id) DEFERRABLE INITIALLY DEFERRED
);
