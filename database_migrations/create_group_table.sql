-- Create group table
-- This table stores information about groups/classes that run for 12 weeks
-- Each group has 1 instructor and can have many students

CREATE TABLE IF NOT EXISTS "group" (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    instructor_id UUID NOT NULL REFERENCES instructor(id) ON DELETE RESTRICT,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    max_students INTEGER DEFAULT 20,
    current_students INTEGER DEFAULT 0,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'completed', 'cancelled')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure end_date is after start_date
    CONSTRAINT check_dates CHECK (end_date > start_date),
    
    -- Ensure group runs for approximately 12 weeks (84 days +/- 7 days for flexibility)
    CONSTRAINT check_12_weeks CHECK (
        (end_date - start_date) >= 77 AND 
        (end_date - start_date) <= 91
    )
);

-- Add comments for documentation
COMMENT ON TABLE "group" IS 'Stores information about groups/classes that run for 12 weeks';
COMMENT ON COLUMN "group".id IS 'Unique identifier for the group';
COMMENT ON COLUMN "group".name IS 'Name of the group/class';
COMMENT ON COLUMN "group".description IS 'Description of what the group covers';
COMMENT ON COLUMN "group".instructor_id IS 'Reference to the instructor teaching this group';
COMMENT ON COLUMN "group".start_date IS 'Start date of the 12-week program';
COMMENT ON COLUMN "group".end_date IS 'End date of the 12-week program';
COMMENT ON COLUMN "group".max_students IS 'Maximum number of students allowed in the group';
COMMENT ON COLUMN "group".current_students IS 'Current number of students enrolled';
COMMENT ON COLUMN "group".status IS 'Current status of the group (active, inactive, completed, cancelled)';
COMMENT ON COLUMN "group".created_at IS 'Timestamp when the group was created';
COMMENT ON COLUMN "group".updated_at IS 'Timestamp when the group was last updated';

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_group_instructor_id ON "group"(instructor_id);
CREATE INDEX IF NOT EXISTS idx_group_status ON "group"(status);
CREATE INDEX IF NOT EXISTS idx_group_dates ON "group"(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_group_active ON "group"(status) WHERE status = 'active';

-- Enable Row Level Security (RLS)
ALTER TABLE "group" ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
-- Allow authenticated users to read group information
CREATE POLICY "Allow authenticated users to read group info" ON "group"
    FOR SELECT USING (auth.role() IS NOT NULL);

-- Allow admin users to manage all groups
CREATE POLICY "Allow admin users to manage groups" ON "group"
    FOR ALL USING (auth.role() = 'admin');

-- Allow instructors to manage their own groups
CREATE POLICY "Allow instructors to manage own groups" ON "group"
    FOR ALL USING (
        auth.role() = 'instructor' AND 
        instructor_id IN (
            SELECT id FROM instructor WHERE email = auth.email()
        )
    );

-- Allow students to read groups they are enrolled in
CREATE POLICY "Allow students to read enrolled groups" ON "group"
    FOR SELECT USING (
        auth.role() = 'student' AND 
        id IN (
            SELECT group_id FROM student WHERE email = auth.email()
        )
    );

-- Create function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_group_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_group_updated_at_trigger
    BEFORE UPDATE ON "group"
    FOR EACH ROW
    EXECUTE FUNCTION update_group_updated_at();

-- Create function to automatically update current_students count
CREATE OR REPLACE FUNCTION update_group_student_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE "group" 
        SET current_students = current_students + 1 
        WHERE id = NEW.group_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE "group" 
        SET current_students = current_students - 1 
        WHERE id = OLD.group_id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;



