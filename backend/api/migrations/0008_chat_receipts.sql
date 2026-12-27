CREATE TABLE chat_read_receipts (
  chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  message_at INTEGER NOT NULL,
  PRIMARY KEY(chat_id,user_id)
);
