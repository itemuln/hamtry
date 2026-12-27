ALTER TABLE search_preferences ADD COLUMN roommate_preferences TEXT
  CHECK (roommate_preferences IS NULL OR json_valid(roommate_preferences));
