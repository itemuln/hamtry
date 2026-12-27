CREATE TABLE chat_meetings (id TEXT PRIMARY KEY, chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE, proposer_id TEXT NOT NULL REFERENCES user(id), starts_at INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected')), created_at INTEGER NOT NULL);
ALTER TABLE chat_messages ADD COLUMN meeting_id TEXT REFERENCES chat_meetings(id);
CREATE INDEX chat_meetings_chat ON chat_meetings(chat_id,created_at);
