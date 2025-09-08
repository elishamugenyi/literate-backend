-- Migration: Comprehensive fix for registered_users table RLS policies
-- This migration properly configures access to the registered_users table

-- Step 1: Check current RLS status
-- SELECT schemaname, tablename, rowsecurity FROM pg_tables WHERE tablename = 'registered_users';

-- Step 2: Disable RLS temporarily to allow initial setup
ALTER TABLE registered_users DISABLE ROW LEVEL SECURITY;

-- Step 3: Enable RLS with proper policies
ALTER TABLE registered_users ENABLE ROW LEVEL SECURITY;

-- Step 4: Create comprehensive policies for authenticated users
-- Policy for INSERT operations
CREATE POLICY "Enable insert for authenticated users" ON registered_users
  FOR INSERT 
  WITH CHECK (auth.role() = 'authenticated');

-- Policy for SELECT operations  
CREATE POLICY "Enable select for authenticated users" ON registered_users
  FOR SELECT 
  USING (auth.role() = 'authenticated');

-- Policy for UPDATE operations
CREATE POLICY "Enable update for authenticated users" ON registered_users
  FOR UPDATE 
  USING (auth.role() = 'authenticated');

-- Policy for DELETE operations
CREATE POLICY "Enable delete for authenticated users" ON registered_users
  FOR DELETE 
  USING (auth.role() = 'authenticated');

-- Alternative: If the above policies don't work, use this simpler approach
-- DROP POLICY IF EXISTS "Enable insert for authenticated users" ON registered_users;
-- DROP POLICY IF EXISTS "Enable select for authenticated users" ON registered_users;
-- DROP POLICY IF EXISTS "Enable update for authenticated users" ON registered_users;
-- DROP POLICY IF EXISTS "Enable delete for authenticated users" ON registered_users;

-- CREATE POLICY "Allow all operations for authenticated users" ON registered_users
--   FOR ALL 
--   USING (auth.role() = 'authenticated')
--   WITH CHECK (auth.role() = 'authenticated');

-- Step 5: Verify policies are created
-- SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check 
-- FROM pg_policies 
-- WHERE tablename = 'registered_users';

-- Step 6: Test the setup
-- Try inserting a test record to verify policies work
-- INSERT INTO registered_users (name, email, role, ward) 
-- VALUES ('Test User', 'test@example.com', 'user', 'test_ward');
