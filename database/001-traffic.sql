CREATE TABLE IF NOT EXISTS repositories (
  github_repo_id bigint PRIMARY KEY,
  owner_id bigint NOT NULL,
  full_name text NOT NULL,
  description text,
  visibility text NOT NULL CHECK (visibility IN ('public','private','unknown')),
  verified_at timestamptz,
  archived boolean NOT NULL
);

CREATE TABLE IF NOT EXISTS traffic_daily (
  github_repo_id bigint REFERENCES repositories,
  day date NOT NULL,
  kind text CHECK (kind IN ('views','clones')),
  total bigint NOT NULL CHECK (total >= 0),
  uniques bigint NOT NULL CHECK (uniques BETWEEN 0 AND total),
  PRIMARY KEY (github_repo_id, day, kind)
);

CREATE TABLE IF NOT EXISTS traffic_snapshots (
  github_repo_id bigint REFERENCES repositories,
  fetched_at timestamptz NOT NULL,
  kind text CHECK (kind IN ('views','clones')),
  total bigint NOT NULL CHECK (total >= 0),
  uniques bigint NOT NULL CHECK (uniques BETWEEN 0 AND total),
  PRIMARY KEY (github_repo_id, fetched_at, kind)
);

CREATE TABLE IF NOT EXISTS collection_runs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  github_repo_id bigint NOT NULL REFERENCES repositories,
  kind text NOT NULL CHECK (kind IN ('views','clones')),
  fetched_at timestamptz NOT NULL,
  first_day date NOT NULL,
  last_day date NOT NULL,
  success boolean NOT NULL,
  error_message text,
  CHECK (success = (error_message IS NULL))
);
