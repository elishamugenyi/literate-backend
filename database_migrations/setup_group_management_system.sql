-- =====================================================
-- Group Management System - Complete Database Setup
-- =====================================================
-- This migration creates the complete group management system
-- Tables: instructor, group, student, attendance
-- Relationships: 1 instructor -> many groups, 1 group -> many students, 1 student -> many attendance records

-- Step 1: Create instructor table
CREATE TABLE IF NOT EXISTS instructor (
    instructorId UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    instructorName VARCHAR(255) NOT NULL,
    instructorEmail VARCHAR(255) UNIQUE NOT NULL,
    instructorPhone VARCHAR(20),
    instructorSpecialization VARCHAR(255),
    instructorBio TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Step 2: Create group table
CREATE TABLE IF NOT EXISTS "group" (
    groupId UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    groupName VARCHAR(255) NOT NULL,
    groupDescription TEXT,
    instructorId UUID NOT NULL REFERENCES instructor(instructorId) ON DELETE RESTRICT,
    startDate DATE NOT NULL,
    endDate DATE NOT NULL,
    maxStudents INTEGER DEFAULT 20,
    currentStudents INTEGER DEFAULT 0,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'completed', 'cancelled')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure end_date is after start_date
    CONSTRAINT check_dates CHECK (endDate > startDate),
    
    -- Ensure group runs for approximately 12 weeks (84 days +/- 7 days for flexibility)
    CONSTRAINT check_12_weeks CHECK (
        (endDate - startDate) >= 77 AND 
        (endDate - startDate) <= 91
    )
);

-- Step 3: Create student table
CREATE TABLE IF NOT EXISTS student (
    studentId UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    studentName VARCHAR(255) NOT NULL,
    studentEmail VARCHAR(255) UNIQUE NOT NULL,
    studentPhone VARCHAR(20),
    groupId UUID NOT NULL REFERENCES "group"(groupId) ON DELETE RESTRICT,
    instructorId UUID NOT NULL REFERENCES instructor(instructorId) ON DELETE RESTRICT,
    enrollment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    completion_date DATE,
    status VARCHAR(50) DEFAULT 'enrolled' CHECK (status IN ('enrolled', 'active', 'completed', 'dropped', 'suspended')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure completion_date is after enrollment_date
    CONSTRAINT check_completion_date CHECK (
        completion_date IS NULL OR completion_date >= enrollment_date
    )
);

  -- Ensure student can only be in one active group at a time
  CREATE UNIQUE INDEX unique_active_enrollment ON student (studentEmail) 
  WHERE status IN ('enrolled', 'active');

-- Step 4: Create attendance table
CREATE TABLE IF NOT EXISTS attendance (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    studentId UUID NOT NULL REFERENCES student(studentId) ON DELETE CASCADE,
    groupId UUID NOT NULL REFERENCES "group"(groupId) ON DELETE CASCADE,
    weekNumber INTEGER NOT NULL CHECK (weekNumber >= 1 AND weekNumber <= 12),
    attendanceDate DATE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'present' CHECK (status IN ('present', 'absent', 'late', 'excused', 'makeup')),
    notes TEXT,
    recorded_by UUID REFERENCES instructor(instructorId) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure each student can only have one attendance record per week per group
    CONSTRAINT unique_weekly_attendance UNIQUE (studentId, groupId, weekNumber)
);

-- Create a separate trigger to validate attendance date against group dates
CREATE OR REPLACE FUNCTION validate_attendance_date()
RETURNS TRIGGER AS $$
DECLARE
    group_startDate DATE;
    group_endDate DATE;
BEGIN
    -- Get group start and end dates
    SELECT startDate, endDate INTO group_startDate, group_endDate
    FROM "group" WHERE groupId = NEW.groupId;
    
    -- Check if attendance date is within group's date range
    IF NEW.attendanceDate < group_startDate OR NEW.attendanceDate > group_endDate THEN
        RAISE EXCEPTION 'Attendance date % is outside the group''s date range (% to %)', 
            NEW.attendanceDate, group_startDate, group_endDate;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for attendance date validation
CREATE TRIGGER validate_attendance_date_trigger
    BEFORE INSERT OR UPDATE ON attendance
    FOR EACH ROW
    EXECUTE FUNCTION validate_attendance_date();
-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================

-- Instructor indexes
CREATE INDEX IF NOT EXISTS idx_instructor_email ON instructor(instructorEmail);
CREATE INDEX IF NOT EXISTS idx_instructor_active ON instructor(is_active);

-- Group indexes
CREATE INDEX IF NOT EXISTS idx_group_instructor_id ON "group"(instructorId);
CREATE INDEX IF NOT EXISTS idx_group_status ON "group"(status);
CREATE INDEX IF NOT EXISTS idx_group_dates ON "group"(startDate, endDate);
CREATE INDEX IF NOT EXISTS idx_group_active ON "group"(status) WHERE status = 'active';

-- Student indexes
CREATE INDEX IF NOT EXISTS idx_student_email ON student(studentEmail);
CREATE INDEX IF NOT EXISTS idx_student_group_id ON student(groupId);
CREATE INDEX IF NOT EXISTS idx_student_instructor_id ON student(instructorId);
CREATE INDEX IF NOT EXISTS idx_student_status ON student(status);
CREATE INDEX IF NOT EXISTS idx_student_enrollment_date ON student(enrollment_date);

-- Attendance indexes
CREATE INDEX IF NOT EXISTS idx_attendance_student_id ON attendance(studentId);
CREATE INDEX IF NOT EXISTS idx_attendance_group_id ON attendance(groupId);
CREATE INDEX IF NOT EXISTS idx_attendance_week_number ON attendance(weekNumber);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(attendanceDate);
CREATE INDEX IF NOT EXISTS idx_attendance_status ON attendance(status);
CREATE INDEX IF NOT EXISTS idx_attendance_student_group_week ON attendance(studentId, groupId, weekNumber);

-- =====================================================
-- TRIGGER FUNCTIONS
-- =====================================================

-- Function to update updated_at timestamp for instructor
CREATE OR REPLACE FUNCTION update_instructor_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to update updated_at timestamp for group
CREATE OR REPLACE FUNCTION update_group_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to update updated_at timestamp for student
CREATE OR REPLACE FUNCTION update_student_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to update updated_at timestamp for attendance
CREATE OR REPLACE FUNCTION update_attendance_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to automatically update group student count
CREATE OR REPLACE FUNCTION update_group_student_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE "group" 
        SET currentStudents = currentStudents + 1 
        WHERE groupId = NEW.groupId;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE "group" 
        SET currentStudents = currentStudents - 1 
        WHERE groupId = OLD.groupId;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Function to validate attendance week number
CREATE OR REPLACE FUNCTION validate_attendance_week()
RETURNS TRIGGER AS $$
DECLARE
    group_startDate DATE;
    group_endDate DATE;
    calculated_week INTEGER;
BEGIN
    -- Get group start and end dates
    SELECT startDate, endDate INTO group_startDate, group_endDate
    FROM "group" WHERE groupId = NEW.groupId;
    
    -- Calculate which week this date falls into
    calculated_week = ((NEW.attendance_date - group_startDate) / 7) + 1;
    
    -- Ensure week number matches calculated week (with some flexibility)
    IF ABS(NEW.weekNumber - calculated_week) > 1 THEN
        RAISE EXCEPTION 'Week number % does not match attendance date % for group %', 
            NEW.weekNumber, NEW.attendanceDate, NEW.groupId;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- TRIGGERS
-- =====================================================

-- Update timestamp triggers
CREATE TRIGGER update_instructor_updated_at_trigger
    BEFORE UPDATE ON instructor
    FOR EACH ROW
    EXECUTE FUNCTION update_instructor_updated_at();

CREATE TRIGGER update_group_updated_at_trigger
    BEFORE UPDATE ON "group"
    FOR EACH ROW
    EXECUTE FUNCTION update_group_updated_at();

CREATE TRIGGER update_student_updated_at_trigger
    BEFORE UPDATE ON student
    FOR EACH ROW
    EXECUTE FUNCTION update_student_updated_at();

CREATE TRIGGER update_attendance_updated_at_trigger
    BEFORE UPDATE ON attendance
    FOR EACH ROW
    EXECUTE FUNCTION update_attendance_updated_at();

-- Student count update trigger
CREATE TRIGGER update_group_student_count_trigger
    AFTER INSERT OR DELETE ON student
    FOR EACH ROW
    EXECUTE FUNCTION update_group_student_count();

-- Attendance validation trigger
CREATE TRIGGER validate_attendance_week_trigger
    BEFORE INSERT OR UPDATE ON attendance
    FOR EACH ROW
    EXECUTE FUNCTION validate_attendance_week();