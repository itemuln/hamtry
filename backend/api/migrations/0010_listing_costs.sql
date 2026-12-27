ALTER TABLE listings ADD COLUMN deposit_amount INTEGER CHECK(deposit_amount >= 0 AND deposit_amount <= 100000000);
ALTER TABLE listings ADD COLUMN utilities TEXT CHECK(utilities IN ('included', 'excluded', 'partial', 'negotiable'));
