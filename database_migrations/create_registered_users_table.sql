-- Migration: Create registered_users table
-- This migration creates the registered_users table with all required columns

-- Create the registered_users table
CREATE TABLE IF NOT EXISTS registered_users (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  name VARCHAR NOT NULL,
  role TEXT NOT NULL,
  ward VARCHAR NOT NULL,
  email VARCHAR NOT NULL UNIQUE,
  password VARCHAR NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE
);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_registered_users_email ON registered_users(email);
CREATE INDEX IF NOT EXISTS idx_registered_users_role ON registered_users(role);
CREATE INDEX IF NOT EXISTS idx_registered_users_ward ON registered_users(ward);
CREATE INDEX IF NOT EXISTS idx_registered_users_expires_at ON registered_users(expires_at);

-- Show the table structure
-- \d registered_users
