-- Хуучин хүргэлтийн түлхүүр, уншсан төлөвийг алдалгүй CHECK төрлүүдийг өргөтгөнө.
CREATE TABLE _backup_activity_outbox AS SELECT * FROM activity_outbox;
CREATE TABLE _backup_activity_notifications AS SELECT * FROM activity_notifications;
CREATE TABLE _backup_activity_preferences AS SELECT * FROM activity_preferences;
CREATE TABLE _backup_activity_delivery AS SELECT * FROM activity_delivery;
CREATE TABLE _backup_activity_push_delivery AS SELECT * FROM activity_push_delivery;
DROP TRIGGER create_inquiry_event;
DROP TRIGGER create_message_event;
DROP TRIGGER create_publication_event;
DROP TRIGGER create_save_event;
DROP TRIGGER project_activity;
DROP TABLE activity_push_delivery;
DROP TABLE activity_delivery;
DROP TABLE activity_preferences;
DROP TABLE activity_notifications;
DROP TABLE activity_outbox;
CREATE TABLE activity_outbox (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('message','inquiry','publication','reminder','matching','view','save')),
  recipient_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  actor_id TEXT REFERENCES user(id) ON DELETE SET NULL,
  listing_id TEXT REFERENCES listings(id) ON DELETE CASCADE,
  chat_id TEXT REFERENCES chats(id) ON DELETE CASCADE,
  meeting_id TEXT REFERENCES chat_meetings(id) ON DELETE CASCADE,
  starts_at INTEGER,
  occurred_at INTEGER NOT NULL,
  enqueued_at INTEGER,
  processed_at INTEGER
);
CREATE TABLE activity_notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('message','inquiry','publication','reminder','matching')),
  listing_id TEXT REFERENCES listings(id) ON DELETE SET NULL,
  chat_id TEXT REFERENCES chats(id) ON DELETE SET NULL,
  meeting_id TEXT REFERENCES chat_meetings(id) ON DELETE CASCADE,
  starts_at INTEGER,
  created_at INTEGER NOT NULL,
  read_at INTEGER
);
CREATE TABLE activity_preferences (
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('message','inquiry','publication','reminder','matching')),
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
CREATE TABLE activity_push_delivery (
  event_id TEXT NOT NULL REFERENCES activity_outbox(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL REFERENCES notification_push_devices(endpoint) ON DELETE CASCADE,
  PRIMARY KEY(event_id,endpoint)
);
CREATE INDEX activity_outbox_pending ON activity_outbox(occurred_at,id) WHERE enqueued_at IS NULL;
CREATE INDEX activity_outbox_retention ON activity_outbox(occurred_at) WHERE processed_at IS NOT NULL;
CREATE INDEX activity_notifications_user ON activity_notifications(user_id,created_at DESC,id DESC);
CREATE INDEX activity_notifications_unread ON activity_notifications(user_id) WHERE read_at IS NULL;
INSERT INTO activity_outbox(id,kind,recipient_id,actor_id,listing_id,chat_id,occurred_at,enqueued_at,processed_at) SELECT id,kind,recipient_id,actor_id,listing_id,chat_id,occurred_at,enqueued_at,processed_at FROM _backup_activity_outbox;
DROP TABLE _backup_activity_outbox;
INSERT INTO activity_notifications(id,user_id,kind,listing_id,chat_id,created_at,read_at) SELECT id,user_id,kind,listing_id,chat_id,created_at,read_at FROM _backup_activity_notifications;
DROP TABLE _backup_activity_notifications;
INSERT INTO activity_preferences(user_id,kind,in_app,email,push) SELECT user_id,kind,in_app,email,push FROM _backup_activity_preferences;
DROP TABLE _backup_activity_preferences;
INSERT INTO activity_delivery(event_id,channel) SELECT event_id,channel FROM _backup_activity_delivery;
DROP TABLE _backup_activity_delivery;
INSERT INTO activity_push_delivery(event_id,endpoint) SELECT event_id,endpoint FROM _backup_activity_push_delivery;
DROP TABLE _backup_activity_push_delivery;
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
  INSERT INTO activity_notifications(id,user_id,kind,listing_id,chat_id,meeting_id,starts_at,created_at)
  SELECT NEW.id,NEW.recipient_id,NEW.kind,NEW.listing_id,NEW.chat_id,NEW.meeting_id,NEW.starts_at,NEW.occurred_at
  WHERE NEW.kind IN ('message','inquiry','publication','reminder','matching')
    AND (NEW.kind<>'reminder' OR EXISTS(SELECT 1 FROM chat_meetings WHERE id=NEW.meeting_id AND status='accepted' AND starts_at=NEW.starts_at AND starts_at>CAST(strftime('%s','now') AS INTEGER)*1000))
    AND (NEW.kind<>'matching' OR EXISTS(SELECT 1 FROM search_preferences s JOIN listings l ON l.id=NEW.listing_id WHERE s.user_id=NEW.recipient_id AND s.matching_notifications=1 AND l.status='published'))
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
CREATE INDEX chat_meetings_due ON chat_meetings(starts_at,id) WHERE status='accepted';
CREATE INDEX search_preferences_matching ON search_preferences(looking_for,min_price,max_price,user_id) WHERE matching_notifications=1;
