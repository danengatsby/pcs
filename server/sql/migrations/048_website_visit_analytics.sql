CREATE TABLE IF NOT EXISTS website_visit_sessions (
  id BIGSERIAL PRIMARY KEY,
  visitor_token_hash CHAR(64) NOT NULL UNIQUE
    CHECK (visitor_token_hash ~ '^[0-9a-f]{64}$'),
  ip_address VARCHAR(120) NOT NULL,
  country_code CHAR(2)
    CHECK (country_code IS NULL OR country_code ~ '^[A-Z]{2}$'),
  pages TEXT[] NOT NULL DEFAULT '{}',
  consent_granted_at TIMESTAMPTZ NOT NULL,
  consent_version INTEGER NOT NULL DEFAULT 1 CHECK (consent_version = 1),
  registered_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  registered_at TIMESTAMPTZ,
  first_visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (cardinality(pages) <= 100)
);

CREATE INDEX IF NOT EXISTS idx_website_visit_sessions_last_visited
  ON website_visit_sessions (last_visited_at DESC);

CREATE INDEX IF NOT EXISTS idx_website_visit_sessions_first_visited
  ON website_visit_sessions (first_visited_at);

CREATE INDEX IF NOT EXISTS idx_website_visit_sessions_registered_user
  ON website_visit_sessions (registered_user_id, last_visited_at DESC);

COMMENT ON TABLE website_visit_sessions IS
  'First-party opt-in analytics. Stores hashed session token, client IP and public page paths for at most 15 days.';
