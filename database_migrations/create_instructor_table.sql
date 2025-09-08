-- Create instructor table
-- This table stores information about instructors who teach groups

CREATE TABLE IF NOT EXISTS instructor (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone_number VARCHAR(20),
    specialization VARCHAR(255),
    bio TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add comments for documentation
COMMENT ON TABLE instructor IS 'Stores information about instructors who teach groups';
COMMENT ON COLUMN instructor.id IS 'Unique identifier for the instructor';
COMMENT ON COLUMN instructor.name IS 'Full name of the instructor';
COMMENT ON COLUMN instructor.email IS 'Unique email address for the instructor';
COMMENT ON COLUMN instructor.phone_number IS 'Contact phone number for the instructor';
COMMENT ON COLUMN instructor.specialization IS 'Area of expertise or specialization';
COMMENT ON COLUMN instructor.bio IS 'Biography or description of the instructor';
COMMENT ON COLUMN instructor.is_active IS 'Whether the instructor is currently active';
COMMENT ON COLUMN instructor.created_at IS 'Timestamp when the instructor record was created';
COMMENT ON COLUMN instructor.updated_at IS 'Timestamp when the instructor record was last updated';

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_instructor_email ON instructor(email);
CREATE INDEX IF NOT EXISTS idx_instructor_active ON instructor(is_active);

-- Enable Row Level Security (RLS)
ALTER TABLE instructor ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
-- Allow authenticated users to read instructor information
CREATE POLICY "Allow authenticated users to read instructor info" ON instructor
    FOR SELECT USING (auth.role() IS NOT NULL);

-- Allow admin users to manage instructors
CREATE POLICY "Allow admin users to manage instructors" ON instructor
    FOR ALL USING (auth.role() = 'admin');

-- Allow instructors to read their own information
CREATE POLICY "Allow instructors to read own info" ON instructor
    FOR SELECT USING (auth.email() = email);

-- Create function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_instructor_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_instructor_updated_at_trigger
    BEFORE UPDATE ON instructor
    FOR EACH ROW
    EXECUTE FUNCTION update_instructor_updated_at();



