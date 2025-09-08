-- Migration: Create refresh_tokens table
-- This migration creates the refresh_tokens table for storing refresh tokens

-- Create the refresh_tokens table
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  refresh_token TEXT NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Add foreign key constraint if auth table exists
  CONSTRAINT fk_refresh_tokens_user_id 
    FOREIGN KEY (user_id) 
    REFERENCES auth(id) 
    ON DELETE CASCADE
);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token ON refresh_tokens(refresh_token);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires_at ON refresh_tokens(expires_at);

-- Add unique constraint on user_id to ensure one refresh token per user
ALTER TABLE refresh_tokens ADD CONSTRAINT unique_user_refresh_token UNIQUE (user_id);

-- Show the table structure
-- \d refresh_tokens
