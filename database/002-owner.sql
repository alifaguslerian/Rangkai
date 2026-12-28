-- Hanya untuk web pemilik. Data ini tidak ikut export statistik.
BEGIN;
CREATE TABLE IF NOT EXISTS owner_sessions (
  session_digest text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);

-- Satu pemilik per instalasi. Batas bersama semua instance serverless.
CREATE TABLE IF NOT EXISTS owner_login_limit (
  singleton boolean PRIMARY KEY CHECK (singleton),
  started_at timestamptz NOT NULL,
  attempts integer NOT NULL CHECK (attempts > 0)
);
COMMIT;
