ALTER TABLE user ADD COLUMN phoneNumber TEXT;
ALTER TABLE user ADD COLUMN phoneNumberVerified INTEGER NOT NULL DEFAULT 0 CHECK(phoneNumberVerified IN (0,1));
CREATE UNIQUE INDEX user_phone_number ON user(phoneNumber) WHERE phoneNumber IS NOT NULL;
CREATE TABLE phone_login_codes (
 phone TEXT PRIMARY KEY,
 code_hash TEXT NOT NULL,
 expires_at INTEGER NOT NULL,
 sent_at INTEGER NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX phone_login_codes_expiry ON phone_login_codes(expires_at);
