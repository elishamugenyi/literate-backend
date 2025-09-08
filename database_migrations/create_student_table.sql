-- Create student table
-- This table stores information about students enrolled in groups
-- Each student takes only one group at a time for 12 weeks

CREATE TABLE IF NOT EXISTS student (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone_number VARCHAR(20),
    group_id UUID NOT NULL REFERENCES "group"(id) ON DELETE RESTRICT,
    instructor_id UUID NOT NULL REFERENCES instructor(id) ON DELETE RESTRICT,
    enrollment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    completion_date DATE,
    status VARCHAR(50) DEFAULT 'enrolled' CHECK (status IN ('enrolled', 'active', 'completed', 'dropped', 'suspended')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure completion_date is after enrollment_date
    CONSTRAINT check_completion_date CHECK (
        completion_date IS NULL OR completion_date >= enrollment_date
    ),
    
    -- Ensure student can only be in one active group at a time
    CONSTRAINT unique_active_enrollment UNIQUE (email, status) 
    WHERE status IN ('enrolled', 'active')
);

-- Add comments for documentation
COMMENT ON TABLE student IS 'Stores information about students enrolled in groups';
COMMENT ON COLUMN student.id IS 'Unique identifier for the student';
COMMENT ON COLUMN student.name IS 'Full name of the student';
COMMENT ON COLUMN student.email IS 'Unique email address for the student';
COMMENT ON COLUMN student.phone_number IS 'Contact phone number for the student';
COMMENT ON COLUMN student.group_id IS 'Reference to the group the student is enrolled in';
COMMENT ON COLUMN student.instructor_id IS 'Reference to the instructor teaching the student';
COMMENT ON COLUMN student.enrollment_date IS 'Date when the student enrolled in the group';
COMMENT ON COLUMN student.completion_date IS 'Date when the student completed the group (if applicable)';
COMMENT ON COLUMN student.status IS 'Current status of the student enrollment';
COMMENT ON COLUMN student.notes IS 'Additional notes about the student';
COMMENT ON COLUMN student.created_at IS 'Timestamp when the student record was created';
COMMENT ON COLUMN student.updated_at IS 'Timestamp when the student record was last updated';

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_student_email ON student(email);
CREATE INDEX IF NOT EXISTS idx_student_group_id ON student(group_id);
CREATE INDEX IF NOT EXISTS idx_student_instructor_id ON student(instructor_id);
CREATE INDEX IF NOT EXISTS idx_student_status ON student(status);
CREATE INDEX IF NOT EXISTS idx_student_enrollment_date ON student(enrollment_date);

-- Enable Row Level Security (RLS)
ALTER TABLE student ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
-- Allow authenticated users to read student information
CREATE POLICY "Allow authenticated users to read student info" ON student
    FOR SELECT USING (auth.role() IS NOT NULL);

-- Allow admin users to manage all students
CREATE POLICY "Allow admin users to manage students" ON student
    FOR ALL USING (auth.role() = 'admin');

-- Allow instructors to manage students in their groups
CREATE POLICY "Allow instructors to manage own students" ON student
    FOR ALL USING (
        auth.role() = 'instructor' AND 
        instructor_id IN (
            SELECT id FROM instructor WHERE email = auth.email()
        )
    );

-- Allow students to read their own information
CREATE POLICY "Allow students to read own info" ON student
    FOR SELECT USING (auth.email() = email);

-- Create function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_student_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_student_updated_at_trigger
    BEFORE UPDATE ON student
    FOR EACH ROW
    EXECUTE FUNCTION update_student_updated_at();

-- Create trigger to automatically update group student count
CREATE TRIGGER update_group_student_count_trigger
    AFTER INSERT OR DELETE ON student
    FOR EACH ROW
    EXECUTE FUNCTION update_group_student_count();



