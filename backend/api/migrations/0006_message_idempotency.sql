ALTER TABLE chat_messages ADD COLUMN idempotency_key TEXT;
CREATE UNIQUE INDEX chat_message_retry ON chat_messages(chat_id,sender_id,idempotency_key);
