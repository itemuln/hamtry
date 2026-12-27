ALTER TABLE chats ADD COLUMN initiator_id TEXT;

DROP TRIGGER create_inquiry_event;
CREATE TRIGGER create_inquiry_event AFTER INSERT ON chats
WHEN COALESCE(NEW.initiator_id,NEW.seeker_id)=NEW.seeker_id
BEGIN
  INSERT INTO activity_outbox(id,kind,recipient_id,actor_id,listing_id,chat_id,occurred_at)
  VALUES ('inquiry:'||NEW.id,'inquiry',NEW.owner_id,NEW.seeker_id,NEW.listing_id,NEW.id,NEW.created_at);
END;
