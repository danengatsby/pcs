-- Keep optional visit analytics separate from account creation and political affiliation.
-- Historical signup links are removed while the consented visit records retain their own TTL.
UPDATE website_visit_sessions
SET registered_user_id = NULL,
    registered_at = NULL
WHERE registered_user_id IS NOT NULL
   OR registered_at IS NOT NULL;

DROP INDEX IF EXISTS idx_website_visit_sessions_registered_user;
ALTER TABLE website_visit_sessions DROP COLUMN IF EXISTS registered_user_id;
ALTER TABLE website_visit_sessions DROP COLUMN IF EXISTS registered_at;
