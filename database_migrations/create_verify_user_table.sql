-- Create verify_user table for first-time password setup
CREATE TABLE IF NOT EXISTS verify_user (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL,
    email VARCHAR NOT NULL,
    password VARCHAR NOT NULL,
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Foreign key constraint to registered_users table
    CONSTRAINT fk_verify_user_user_id FOREIGN KEY (user_id) REFERENCES registered_users(id) ON DELETE CASCADE,
    CONSTRAINT fk_verify_user_email FOREIGN KEY (email) REFERENCES registered_users(email) ON DELETE CASCADE
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_verify_user_email ON verify_user(email);
CREATE INDEX IF NOT EXISTS idx_verify_user_user_id ON verify_user(user_id);
CREATE INDEX IF NOT EXISTS idx_verify_user_is_verified ON verify_user(is_verified);

-- Add unique constraint to ensure one verification record per user
ALTER TABLE verify_user ADD CONSTRAINT unique_verify_user_email UNIQUE (email);

-- Enable Row Level Security (RLS)
ALTER TABLE verify_user ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for verify_user table
CREATE POLICY "Users can view their own verification records" ON verify_user
    FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Users can insert their own verification records" ON verify_user
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Users can update their own verification records" ON verify_user
    FOR UPDATE USING (auth.role() = 'authenticated');

-- Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_verify_user_updated_at 
    BEFORE UPDATE ON verify_user 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();







