-- Migration: Fix Row Level Security policies for registered_users table
-- This migration enables proper access to the registered_users table

-- First, let's check if RLS is enabled
-- SELECT schemaname, tablename, rowsecurity FROM pg_tables WHERE tablename = 'registered_users';

-- Option 1: Disable RLS entirely (simplest solution)
ALTER TABLE registered_users DISABLE ROW LEVEL SECURITY;

-- Option 2: Enable RLS with proper policies (more secure)
-- ALTER TABLE registered_users ENABLE ROW LEVEL SECURITY;

-- Create policy to allow authenticated users to insert
-- CREATE POLICY "Allow authenticated users to insert" ON registered_users
--   FOR INSERT WITH CHECK (true);

-- Create policy to allow authenticated users to select
-- CREATE POLICY "Allow authenticated users to select" ON registered_users
--   FOR SELECT USING (true);

-- Create policy to allow authenticated users to update
-- CREATE POLICY "Allow authenticated users to update" ON registered_users
--   FOR UPDATE USING (true);

-- Create policy to allow authenticated users to delete
-- CREATE POLICY "Allow authenticated users to delete" ON registered_users
--   FOR DELETE USING (true);

-- Verify the table structure and policies
-- \d registered_users
-- SELECT schemaname, tablename, rowsecurity FROM pg_tables WHERE tablename = 'registered_users';
