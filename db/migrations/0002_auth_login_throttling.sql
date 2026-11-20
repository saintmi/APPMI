-- APPMI migration 0002: persistent login throttling.
-- Store only a keyed digest of the client identity; never persist raw IP or username.
CREATE TABLE IF NOT EXISTS auth_login_attempts (
  key_hash TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  blocked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auth_login_attempts_blocked_until_idx
  ON auth_login_attempts (blocked_until)
  WHERE blocked_until IS NOT NULL;
