ALTER TABLE search_preferences ADD COLUMN query TEXT NOT NULL DEFAULT '' CHECK(length(query) <= 100);
ALTER TABLE search_preferences ADD COLUMN conditions TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(conditions));
ALTER TABLE search_preferences ADD COLUMN pets INTEGER NOT NULL DEFAULT 0 CHECK(pets IN (0,1));
