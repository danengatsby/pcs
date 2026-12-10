ALTER TABLE data_subject_requests
  ADD COLUMN IF NOT EXISTS handling_summary VARCHAR(1500) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS response_delivery_channel VARCHAR(32),
  ADD COLUMN IF NOT EXISTS response_delivered_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS response_export_checksum CHAR(64);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'data_subject_requests_delivery_channel_check'
  ) THEN
    ALTER TABLE data_subject_requests
      ADD CONSTRAINT data_subject_requests_delivery_channel_check
      CHECK (response_delivery_channel IS NULL OR response_delivery_channel IN (
        'secure_email', 'authenticated_portal', 'post', 'in_person', 'other'
      )) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'data_subject_requests_export_checksum_check'
  ) THEN
    ALTER TABLE data_subject_requests
      ADD CONSTRAINT data_subject_requests_export_checksum_check
      CHECK (response_export_checksum IS NULL OR response_export_checksum ~ '^[0-9a-f]{64}$') NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'data_subject_requests_closed_evidence_check'
  ) THEN
    ALTER TABLE data_subject_requests
      ADD CONSTRAINT data_subject_requests_closed_evidence_check
      CHECK (
        status NOT IN ('fulfilled', 'refused')
        OR (
          LENGTH(TRIM(handling_summary)) > 0
          AND response_delivery_channel IS NOT NULL
          AND response_delivered_at IS NOT NULL
        )
      ) NOT VALID;
  END IF;
END $$;

COMMENT ON COLUMN data_subject_requests.handling_summary IS
  'Internal record of sources reviewed, actions taken, and retention exceptions; do not include unnecessary sensitive detail.';
COMMENT ON COLUMN data_subject_requests.response_delivered_at IS
  'Staff-attested transmission time; the application does not send the response.';
