CREATE TABLE chat_blocks (
  blocker_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  blocked_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

CREATE VIEW blocked_chats AS
SELECT c.id FROM chats c WHERE EXISTS (
  SELECT 1 FROM chat_blocks b
  WHERE (b.blocker_id=c.owner_id AND b.blocked_id=c.seeker_id)
     OR (b.blocker_id=c.seeker_id AND b.blocked_id=c.owner_id)
);
