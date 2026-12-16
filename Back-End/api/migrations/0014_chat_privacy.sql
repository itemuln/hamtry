ALTER TABLE chats ADD COLUMN identity_state TEXT NOT NULL DEFAULT 'pending'
  CHECK(identity_state IN ('pending','private','shared'));
ALTER TABLE profiles ADD COLUMN highlights TEXT NOT NULL DEFAULT '{}';
ALTER TABLE profiles ADD COLUMN interests TEXT NOT NULL DEFAULT '[]';
ALTER TABLE profiles ADD COLUMN avatar_key TEXT;
