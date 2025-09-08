-- Migration: Fix auth table structure to include name and ward columns
-- This migration ensures the auth table has all required columns

-- First, let's check the current table structure
-- \d auth

-- Add name column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'auth' AND column_name = 'name') THEN
        ALTER TABLE auth ADD COLUMN name TEXT;
        RAISE NOTICE 'Added name column';
    ELSE
        RAISE NOTICE 'name column already exists';
    END IF;
END $$;

-- Add ward column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'auth' AND column_name = 'ward') THEN
        ALTER TABLE auth ADD COLUMN ward TEXT;
        RAISE NOTICE 'Added ward column';
    ELSE
        RAISE NOTICE 'ward column already exists';
    END IF;
END $$;

-- Add role column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'auth' AND column_name = 'role') THEN
        ALTER TABLE auth ADD COLUMN role TEXT;
        RAISE NOTICE 'Added role column';
    ELSE
        RAISE NOTICE 'role column already exists';
    END IF;
END $$;

-- Update existing records with default values for any NULL columns
UPDATE auth SET name = COALESCE(name, 'Unknown') WHERE name IS NULL;
UPDATE auth SET ward = COALESCE(ward, 'default') WHERE ward IS NULL;
UPDATE auth SET role = COALESCE(role, 'user') WHERE role IS NULL;

-- Now make the columns NOT NULL
ALTER TABLE auth ALTER COLUMN name SET NOT NULL;
ALTER TABLE auth ALTER COLUMN ward SET NOT NULL;
ALTER TABLE auth ALTER COLUMN role SET NOT NULL;

-- Verify the final table structure
-- The table should now have these columns:
-- id (UUID, Primary Key)
-- created_at (Timestamp)
-- name (Text, NOT NULL)
-- email (Text, Unique, NOT NULL)
-- password (Text, NOT NULL)
-- role (Text, NOT NULL)
-- ward (Text, NOT NULL)

-- Optional: Add indexes for better performance
-- CREATE INDEX IF NOT EXISTS idx_auth_email ON auth(email);
-- CREATE INDEX IF NOT EXISTS idx_auth_role ON auth(role);
-- CREATE INDEX IF NOT EXISTS idx_auth_ward ON auth(ward);

-- Show final table structure
-- \d auth
