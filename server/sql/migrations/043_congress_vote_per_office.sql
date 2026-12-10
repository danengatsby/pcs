-- Un delegat voteaza o singura data pentru fiecare functie (office), nu o singura data pe congres.
-- Tabelul retine doar participarea delegatului la votul pentru o functie, fara alegerea facuta:
-- congress_votes ramane nelegat de delegat, deci votul ramane anonim.

CREATE TABLE IF NOT EXISTS congress_delegate_ballots (
  congress_id BIGINT NOT NULL REFERENCES congresses(id) ON DELETE CASCADE,
  delegate_id BIGINT NOT NULL REFERENCES congress_delegates(id) ON DELETE CASCADE,
  office VARCHAR(120) NOT NULL,
  cast_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (delegate_id, office)
);

CREATE INDEX IF NOT EXISTS idx_congress_delegate_ballots_congress
  ON congress_delegate_ballots (congress_id, office);
