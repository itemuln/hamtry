-- Гэрээнд зурсан гарын үсгийг (PNG data URL) хоёр тал харахын тулд хадгална.
ALTER TABLE chat_agreements ADD COLUMN owner_signature TEXT;
ALTER TABLE chat_agreements ADD COLUMN seeker_signature TEXT;
