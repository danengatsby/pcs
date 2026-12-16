CREATE TABLE IF NOT EXISTS public_visit_totals (
  visit_day DATE PRIMARY KEY,
  visits BIGINT NOT NULL CHECK (visits >= 0)
);

COMMENT ON TABLE public_visit_totals IS
  'Public document loads per Bucharest calendar day, independent of opt-in sessions. No per-request data.';
