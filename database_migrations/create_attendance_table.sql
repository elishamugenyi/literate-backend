-- Create attendance table
-- This table tracks weekly attendance for each student in their group
-- Each student has attendance records for 12 weeks

CREATE TABLE IF NOT EXISTS attendance (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    student_id UUID NOT NULL REFERENCES student(id) ON DELETE CASCADE,
    group_id UUID NOT NULL REFERENCES "group"(id) ON DELETE CASCADE,
    week_number INTEGER NOT NULL CHECK (week_number >= 1 AND week_number <= 12),
    attendance_date DATE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'present' CHECK (status IN ('present', 'absent', 'late', 'excused', 'makeup')),
    notes TEXT,
    recorded_by UUID REFERENCES instructor(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure each student can only have one attendance record per week per group
    CONSTRAINT unique_weekly_attendance UNIQUE (student_id, group_id, week_number),
    
    -- Ensure attendance_date falls within the group's date range
    CONSTRAINT check_attendance_date CHECK (
        attendance_date >= (
            SELECT start_date FROM "group" WHERE id = group_id
        ) AND
        attendance_date <= (
            SELECT end_date FROM "group" WHERE id = group_id
        )
    )
);

-- Add comments for documentation
COMMENT ON TABLE attendance IS 'Tracks weekly attendance for each student in their group';
COMMENT ON COLUMN attendance.id IS 'Unique identifier for the attendance record';
COMMENT ON COLUMN attendance.student_id IS 'Reference to the student';
COMMENT ON COLUMN attendance.group_id IS 'Reference to the group';
COMMENT ON COLUMN attendance.week_number IS 'Week number (1-12) of the 12-week program';
COMMENT ON COLUMN attendance.attendance_date IS 'Actual date of the attendance record';
COMMENT ON COLUMN attendance.status IS 'Attendance status (present, absent, late, excused, makeup)';
COMMENT ON COLUMN attendance.notes IS 'Additional notes about the attendance';
COMMENT ON COLUMN attendance.recorded_by IS 'Reference to the instructor who recorded the attendance';
COMMENT ON COLUMN attendance.created_at IS 'Timestamp when the attendance record was created';
COMMENT ON COLUMN attendance.updated_at IS 'Timestamp when the attendance record was last updated';

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_attendance_student_id ON attendance(student_id);
CREATE INDEX IF NOT EXISTS idx_attendance_group_id ON attendance(group_id);
CREATE INDEX IF NOT EXISTS idx_attendance_week_number ON attendance(week_number);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(attendance_date);
CREATE INDEX IF NOT EXISTS idx_attendance_status ON attendance(status);
CREATE INDEX IF NOT EXISTS idx_attendance_student_group_week ON attendance(student_id, group_id, week_number);

-- Enable Row Level Security (RLS)
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
-- Allow authenticated users to read attendance information
CREATE POLICY "Allow authenticated users to read attendance info" ON attendance
    FOR SELECT USING (auth.role() IS NOT NULL);

-- Allow admin users to manage all attendance records
CREATE POLICY "Allow admin users to manage attendance" ON attendance
    FOR ALL USING (auth.role() = 'admin');

-- Allow instructors to manage attendance for their groups
CREATE POLICY "Allow instructors to manage own group attendance" ON attendance
    FOR ALL USING (
        auth.role() = 'instructor' AND 
        group_id IN (
            SELECT id FROM "group" WHERE instructor_id IN (
                SELECT id FROM instructor WHERE email = auth.email()
            )
        )
    );

-- Allow students to read their own attendance records
CREATE POLICY "Allow students to read own attendance" ON attendance
    FOR SELECT USING (
        auth.role() = 'student' AND 
        student_id IN (
            SELECT id FROM student WHERE email = auth.email()
        )
    );

-- Create function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_attendance_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_attendance_updated_at_trigger
    BEFORE UPDATE ON attendance
    FOR EACH ROW
    EXECUTE FUNCTION update_attendance_updated_at();

-- Create function to validate week number based on group dates
CREATE OR REPLACE FUNCTION validate_attendance_week()
RETURNS TRIGGER AS $$
DECLARE
    group_start_date DATE;
    group_end_date DATE;
    calculated_week INTEGER;
BEGIN
    -- Get group start and end dates
    SELECT start_date, end_date INTO group_start_date, group_end_date
    FROM "group" WHERE id = NEW.group_id;
    
    -- Calculate which week this date falls into
    calculated_week = ((NEW.attendance_date - group_start_date) / 7) + 1;
    
    -- Ensure week number matches calculated week (with some flexibility)
    IF ABS(NEW.week_number - calculated_week) > 1 THEN
        RAISE EXCEPTION 'Week number % does not match attendance date % for group %', 
            NEW.week_number, NEW.attendance_date, NEW.group_id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to validate week number
CREATE TRIGGER validate_attendance_week_trigger
    BEFORE INSERT OR UPDATE ON attendance
    FOR EACH ROW
    EXECUTE FUNCTION validate_attendance_week();



