ALTER TABLE user ADD COLUMN suspended_at INTEGER;

CREATE TABLE advertiser_profiles (
  user_id TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);
INSERT INTO advertiser_profiles (user_id, created_at)
SELECT owner_id, MIN(created_at) FROM listings
WHERE kind='rooms' AND demo=0 GROUP BY owner_id;

CREATE TABLE identity_verifications (
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK(category IN ('liveness', 'dan')),
  verified_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK(expires_at > verified_at),
  PRIMARY KEY(user_id, category)
);

CREATE TABLE operation_limits (
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  operation TEXT NOT NULL,
  window INTEGER NOT NULL,
  attempts INTEGER NOT NULL CHECK(attempts > 0),
  PRIMARY KEY(user_id, operation)
);
