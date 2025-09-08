-- Migration: Add ward column to auth table
-- This migration adds a non-nullable ward column to the existing auth table

-- Add the ward column (NOT NULL constraint will be added after existing data is handled)
ALTER TABLE auth ADD COLUMN ward TEXT;

-- Update existing records with a default ward value (replace 'default' with your desired default)
UPDATE auth SET ward = 'default' WHERE ward IS NULL;

-- Now make the column NOT NULL
ALTER TABLE auth ALTER COLUMN ward SET NOT NULL;

-- Optional: Add an index on the ward column if you plan to query by it frequently
-- CREATE INDEX idx_auth_ward ON auth(ward);

-- Verify the table structure
-- \d auth
