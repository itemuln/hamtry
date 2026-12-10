ALTER TABLE listings ADD COLUMN deposit INTEGER CHECK(deposit >= 0 AND deposit <= 100000000);
ALTER TABLE listings ADD COLUMN utilities TEXT CHECK(utilities IN ('included', 'excluded', 'partial', 'negotiable'));
