ALTER TABLE volunteers
  ADD COLUMN IF NOT EXISTS privacy_consent BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS privacy_consent_version VARCHAR(40) NOT NULL DEFAULT 'not-recorded',
  ADD COLUMN IF NOT EXISTS privacy_consent_at TIMESTAMPTZ;

COMMENT ON COLUMN volunteers.privacy_consent IS
  'Explicit privacy consent submitted with the membership application; existing records default to false when no consent evidence was stored.';
