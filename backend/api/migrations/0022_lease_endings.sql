ALTER TABLE chat_blocks ADD COLUMN created_at INTEGER;
CREATE TABLE lease_endings (
  id TEXT PRIMARY KEY,
  agreement_id TEXT NOT NULL REFERENCES chat_agreements(id) ON DELETE CASCADE,
  requester_id TEXT NOT NULL REFERENCES user(id),
  end_date TEXT NOT NULL,
  reason TEXT NOT NULL,
  refund INTEGER NOT NULL CHECK(refund >= 0),
  state TEXT NOT NULL CHECK(state IN ('pending','accepted','declined','cancelled')),
  created_at INTEGER NOT NULL,
  decided_at INTEGER
);
CREATE UNIQUE INDEX current_ending ON lease_endings(agreement_id) WHERE state IN ('pending','accepted');
ALTER TABLE chat_messages ADD COLUMN ending_id TEXT REFERENCES lease_endings(id) ON DELETE CASCADE;
