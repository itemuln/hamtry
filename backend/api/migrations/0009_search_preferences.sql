CREATE TABLE search_preferences (
 user_id TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
 looking_for TEXT NOT NULL CHECK(looking_for IN ('rooms','roommates')),
 districts TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(districts)),
 min_price INTEGER NOT NULL DEFAULT 0,
 max_price INTEGER NOT NULL DEFAULT 3000000,
 matching_notifications INTEGER NOT NULL DEFAULT 0 CHECK(matching_notifications IN (0,1)),
 updated_at INTEGER NOT NULL
);
