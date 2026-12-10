CREATE TABLE IF NOT EXISTS data_subject_requests (
  id BIGSERIAL PRIMARY KEY,
  subject_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  subject_name VARCHAR(160) NOT NULL,
  subject_email VARCHAR(180) NOT NULL,
  request_type VARCHAR(24) NOT NULL
    CHECK (request_type IN ('access', 'rectification', 'erasure', 'restriction', 'portability', 'objection', 'consent_withdrawal')),
  request_details VARCHAR(1000) NOT NULL DEFAULT '',
  identity_status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (identity_status IN ('pending', 'verified')),
  identity_method VARCHAR(40)
    CHECK (identity_method IS NULL OR identity_method IN ('authenticated_account', 'manual_check')),
  identity_verified_at TIMESTAMPTZ,
  status VARCHAR(24) NOT NULL DEFAULT 'received'
    CHECK (status IN ('received', 'identity_check', 'in_review', 'on_hold', 'fulfilled', 'refused', 'withdrawn')),
  response_due_at TIMESTAMPTZ NOT NULL,
  response_extension_reason VARCHAR(500),
  response_extension_notified_at TIMESTAMPTZ,
  hold_reason VARCHAR(500) NOT NULL DEFAULT '',
  response_summary VARCHAR(1000) NOT NULL DEFAULT '',
  handled_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  handled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (identity_status = 'pending' AND identity_verified_at IS NULL AND identity_method IS NULL)
    OR
    (identity_status = 'verified' AND identity_verified_at IS NOT NULL AND identity_method IS NOT NULL)
  ),
  CHECK (status NOT IN ('in_review', 'on_hold', 'fulfilled', 'refused') OR identity_status = 'verified'),
  CHECK ((response_extension_reason IS NULL) = (response_extension_notified_at IS NULL)),
  CHECK (status <> 'on_hold' OR LENGTH(TRIM(hold_reason)) > 0),
  CHECK (status NOT IN ('fulfilled', 'refused') OR LENGTH(TRIM(response_summary)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_data_subject_requests_status_due
  ON data_subject_requests (status, response_due_at);

CREATE INDEX IF NOT EXISTS idx_data_subject_requests_subject_created
  ON data_subject_requests (subject_user_id, created_at DESC);

COMMENT ON TABLE data_subject_requests IS
  'GDPR rights request register. No retention automation or direct deletion is performed by this table.';
