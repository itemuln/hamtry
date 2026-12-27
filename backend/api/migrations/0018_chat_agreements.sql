CREATE TABLE chat_agreements (
 id TEXT PRIMARY KEY,
 chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
 author_id TEXT NOT NULL REFERENCES user(id),
 listing_title TEXT NOT NULL,
 rent INTEGER NOT NULL CHECK(rent BETWEEN 1 AND 100000000),
 deposit INTEGER CHECK(deposit BETWEEN 0 AND 100000000),
 start_date TEXT,
 months INTEGER,
 terms TEXT,
 status TEXT NOT NULL CHECK(status IN ('pending','accepted','declined','sent','completed')),
 owner_name TEXT,
 seeker_name TEXT,
 created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL
);
CREATE INDEX agreement_chat ON chat_agreements(chat_id,created_at);
CREATE UNIQUE INDEX active_terms ON chat_agreements(chat_id)
 WHERE deposit IS NOT NULL AND status IN ('pending','accepted','sent','completed');
CREATE UNIQUE INDEX pending_price ON chat_agreements(chat_id) WHERE deposit IS NULL AND status='pending';
ALTER TABLE chat_messages ADD COLUMN agreement_id TEXT REFERENCES chat_agreements(id) ON DELETE CASCADE;
CREATE TABLE demo_escrows (
 agreement_id TEXT PRIMARY KEY REFERENCES chat_agreements(id) ON DELETE CASCADE,
 created_at INTEGER NOT NULL
);
CREATE INDEX agreement_messages ON chat_messages(agreement_id,created_at);
