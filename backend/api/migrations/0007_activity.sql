CREATE TABLE activity_outbox (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('message','inquiry','publication','view','save')),
  recipient_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  actor_id TEXT REFERENCES user(id) ON DELETE SET NULL,
  listing_id TEXT REFERENCES listings(id) ON DELETE CASCADE,
  chat_id TEXT REFERENCES chats(id) ON DELETE CASCADE,
  occurred_at INTEGER NOT NULL,
  enqueued_at INTEGER,
  processed_at INTEGER
);
CREATE INDEX activity_outbox_pending ON activity_outbox(occurred_at,id) WHERE enqueued_at IS NULL;
CREATE INDEX activity_outbox_retention ON activity_outbox(occurred_at) WHERE processed_at IS NOT NULL;

CREATE TABLE activity_notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('message','inquiry','publication')),
  listing_id TEXT REFERENCES listings(id) ON DELETE SET NULL,
  chat_id TEXT REFERENCES chats(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL,
  read_at INTEGER
);
CREATE INDEX activity_notifications_user ON activity_notifications(user_id,created_at DESC,id DESC);
CREATE INDEX activity_notifications_unread ON activity_notifications(user_id) WHERE read_at IS NULL;

CREATE TABLE activity_preferences (
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('message','inquiry','publication')),
  in_app INTEGER NOT NULL DEFAULT 1 CHECK(in_app IN (0,1)),
  email INTEGER NOT NULL DEFAULT 0 CHECK(email IN (0,1)),
  push INTEGER NOT NULL DEFAULT 0 CHECK(push IN (0,1)),
  PRIMARY KEY(user_id,kind)
);
CREATE TABLE activity_delivery (
  event_id TEXT NOT NULL REFERENCES activity_outbox(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK(channel IN ('email','push')),
  PRIMARY KEY(event_id,channel)
);
CREATE TABLE notification_push_devices (
  endpoint TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX notification_push_devices_user ON notification_push_devices(user_id);
CREATE TABLE listing_activity_daily (
  listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  saves INTEGER NOT NULL DEFAULT 0,
  inquiries INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(listing_id,day)
);
CREATE TABLE listing_daily_viewers (
  listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  PRIMARY KEY(listing_id,day,user_id)
);

CREATE TRIGGER create_inquiry_event AFTER INSERT ON chats
BEGIN
  INSERT INTO activity_outbox(id,kind,recipient_id,actor_id,listing_id,chat_id,occurred_at)
  VALUES ('inquiry:'||NEW.id,'inquiry',NEW.owner_id,NEW.seeker_id,NEW.listing_id,NEW.id,NEW.created_at);
END;
CREATE TRIGGER create_message_event AFTER INSERT ON chat_messages WHEN NEW.meeting_id IS NULL
BEGIN
  INSERT INTO activity_outbox(id,kind,recipient_id,actor_id,listing_id,chat_id,occurred_at)
  SELECT 'message:'||NEW.id,'message',
    CASE WHEN NEW.sender_id=c.owner_id THEN c.seeker_id ELSE c.owner_id END,
    NEW.sender_id,c.listing_id,c.id,NEW.created_at
  FROM chats c WHERE c.id=NEW.chat_id;
END;
CREATE TRIGGER create_publication_event AFTER UPDATE OF status ON listings
WHEN OLD.status='draft' AND NEW.status='published' AND NEW.demo=0
BEGIN
  INSERT INTO activity_outbox(id,kind,recipient_id,listing_id,occurred_at)
  VALUES ('publication:'||lower(hex(randomblob(16))),'publication',NEW.owner_id,NEW.id,NEW.updated_at);
END;
CREATE TRIGGER create_save_event AFTER INSERT ON saved_listings
BEGIN
  INSERT INTO activity_outbox(id,kind,recipient_id,actor_id,listing_id,occurred_at)
  SELECT 'save:'||NEW.listing_id||':'||NEW.user_id||':'||strftime('%Y-%m-%d',NEW.created_at/1000,'unixepoch'),
    'save',owner_id,NEW.user_id,NEW.listing_id,NEW.created_at
  FROM listings WHERE id=NEW.listing_id AND owner_id<>NEW.user_id AND demo=0
  ON CONFLICT(id) DO NOTHING;
END;

CREATE TRIGGER project_activity AFTER UPDATE OF processed_at ON activity_outbox
WHEN OLD.processed_at IS NULL AND NEW.processed_at IS NOT NULL
BEGIN
  INSERT INTO activity_notifications(id,user_id,kind,listing_id,chat_id,created_at)
  SELECT NEW.id,NEW.recipient_id,NEW.kind,NEW.listing_id,NEW.chat_id,NEW.occurred_at
  WHERE NEW.kind IN ('message','inquiry','publication')
    AND NOT EXISTS (
      SELECT 1 FROM activity_preferences WHERE user_id=NEW.recipient_id AND kind=NEW.kind AND in_app=0
    )
    AND EXISTS (SELECT 1 FROM user WHERE id=NEW.recipient_id AND suspended_at IS NULL);
  INSERT INTO listing_daily_viewers(listing_id,day,user_id)
  SELECT NEW.listing_id,strftime('%Y-%m-%d',NEW.occurred_at/1000,'unixepoch'),NEW.actor_id
  WHERE NEW.kind='view' AND NEW.actor_id IS NOT NULL
  ON CONFLICT DO NOTHING;
  INSERT INTO listing_activity_daily(listing_id,day,views,saves,inquiries)
  SELECT NEW.listing_id,strftime('%Y-%m-%d',NEW.occurred_at/1000,'unixepoch'),
         NEW.kind='view',NEW.kind='save',NEW.kind='inquiry'
  WHERE NEW.kind IN ('view','save','inquiry')
  ON CONFLICT(listing_id,day) DO UPDATE SET
    views=views+excluded.views,saves=saves+excluded.saves,inquiries=inquiries+excluded.inquiries;
END;

CREATE TABLE activity_push_delivery (
  event_id TEXT NOT NULL REFERENCES activity_outbox(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL REFERENCES notification_push_devices(endpoint) ON DELETE CASCADE,
  PRIMARY KEY(event_id,endpoint)
);
