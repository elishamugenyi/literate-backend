# Group Management API Documentation

## Overview
The Group Management API provides comprehensive functionality for managing educational groups, instructors, students, and attendance tracking. The system is designed with role-based access control where different user roles have different permissions.

## Authentication
All routes are protected with `JwtAuthGuard` and require a valid JWT token in the Authorization header or cookies.

## User Roles
- **"eq"** - Elder's Quorum: Can assign groups to instructors, manage group assignments
- **"instructor"** - Instructors: Can mark attendance, view their groups and students
- **Other roles** - Can search for groups, view general information

---

## 🎯 ELDER'S QUORUM ROUTES (role: "eq")

### 1. Assign Group to Instructor
**POST** `/group/assign`

Assigns a new group to an instructor or creates a new instructor if they don't exist.

**Request Body:**
```json
{
  "instructorname": "John Smith",
  "instructoremail": "john.smith@example.com",
  "instructorphone": "+1234567890",
  "instructorspecialization": "Mathematics",
  "instructorbio": "Experienced math teacher with 10 years of experience",
  "groupname": "Advanced Math 101",
  "groupdescription": "Advanced mathematics course covering calculus and algebra",
  "startdate": "2024-01-15T00:00:00.000Z",
  "enddate": "2024-04-08T00:00:00.000Z",
  "maxstudents": 25
}
```

**Required Fields:** `instructorname`, `instructoremail`, `groupname`, `startdate`, `enddate`

**Validation Rules:**
- End date must be after start date
- Group duration must be approximately 12 weeks (77-91 days)
- Dates must be valid Date objects

**Response:**
```json
{
  "success": true,
  "message": "Group assigned successfully",
  "data": {
    "group": { /* group details */ },
    "instructor": {
      "id": "uuid",
      "name": "John Smith",
      "email": "john.smith@example.com"
    }
  }
}
```

### 2. Get Group Assignments
**GET** `/group/assignments`

Retrieves all group assignments with instructor details.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "Advanced Math 101",
      "description": "Advanced mathematics course",
      "start_date": "2024-01-15",
      "end_date": "2024-04-08",
      "max_students": 25,
      "current_students": 0,
      "status": "active",
      "instructor": {
        "id": "uuid",
        "name": "John Smith",
        "email": "john.smith@example.com",
        "phone_number": "+1234567890",
        "specialization": "Mathematics",
        "bio": "Experienced math teacher"
      }
    }
  ]
}
```

### 3. Update Group Assignment
**PUT** `/group/assignment/:groupId`

Updates an existing group assignment.

**Request Body:** Partial `AssignGroupDto` (same fields as assign, all optional)

**Response:**
```json
{
  "success": true,
  "message": "Group assignment updated successfully",
  "data": { /* updated group details */ }
}
```

### 4. Delete Group Assignment
**DELETE** `/group/assignment/:groupId`

Deletes a group assignment (only if no students are enrolled).

**Response:**
```json
{
  "success": true,
  "message": "Group assignment deleted successfully"
}
```

---

## 👨‍🏫 INSTRUCTOR ROUTES (role: "instructor")

### 1. Mark Attendance
**POST** `/group/attendance`

Marks or updates attendance for a student in a specific week.

**Request Body:**
```json
{
  "studentid": "uuid",
  "groupid": "uuid",
  "weeknumber": 1,
  "attendancedate": "2024-01-15T00:00:00.000Z",
  "status": "present",
  "notes": "Student was on time and participated well"
}
```

**Required Fields:** `studentid`, `groupid`, `weeknumber`, `attendancedate`, `status`

**Valid Status Values:** `present`, `absent`, `late`, `excused`, `makeup`

**Validation Rules:**
- Week number must be between 1-12
- Instructor must be assigned to the group
- Attendance date must fall within group date range

**Response:**
```json
{
  "success": true,
  "message": "Attendance marked successfully",
  "data": { /* attendance record details */ }
}
```

### 2. Get Attendance
**GET** `/group/attendance/:groupId/:weekNumber?`

Retrieves attendance records for a group, optionally filtered by week.

**Parameters:**
- `groupId` (required): UUID of the group
- `weekNumber` (optional): Specific week number (1-12)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "week_number": 1,
      "attendance_date": "2024-01-15",
      "status": "present",
      "notes": "Student was on time",
      "student": {
        "id": "uuid",
        "name": "Alice Johnson",
        "email": "alice@example.com"
      },
      "group": {
        "id": "uuid",
        "name": "Advanced Math 101"
      }
    }
  ]
}
```

### 3. Update Attendance
**PUT** `/group/attendance/:attendanceId`

Updates an existing attendance record.

**Request Body:** Partial `MarkAttendanceDto` (same fields as mark attendance, all optional)

**Response:**
```json
{
  "success": true,
  "message": "Attendance updated successfully",
  "data": { /* updated attendance record */ }
}
```

### 4. Get My Groups
**GET** `/group/my-groups`

Retrieves all groups assigned to the authenticated instructor.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "Advanced Math 101",
      "description": "Advanced mathematics course",
      "start_date": "2024-01-15",
      "end_date": "2024-04-08",
      "students": [
        {
          "id": "uuid",
          "name": "Alice Johnson",
          "email": "alice@example.com",
          "status": "enrolled"
        }
      ]
    }
  ]
}
```

### 5. Get My Students
**GET** `/group/my-students/:groupId`

Retrieves all students in a specific group with their attendance records.

**Parameters:**
- `groupId` (required): UUID of the group

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "Alice Johnson",
      "email": "alice@example.com",
      "status": "enrolled",
      "attendance": [
        {
          "id": "uuid",
          "week_number": 1,
          "status": "present",
          "attendance_date": "2024-01-15",
          "notes": "Student was on time"
        }
      ]
    }
  ]
}
```

---

## 🎓 STUDENT ROUTES (any authenticated user)

### 1. Search Available Groups
**GET** `/group/search`

Searches for available groups based on criteria.

**Query Parameters:**
- `specialization` (optional): Instructor specialization
- `startdate` (optional): Minimum start date
- `enddate` (optional): Maximum end date
- `maxstudents` (optional): Maximum number of students
- `status` (optional): Group status

**Example:** `GET /group/search?specialization=Mathematics&maxstudents=20`

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "Advanced Math 101",
      "description": "Advanced mathematics course",
      "start_date": "2024-01-15",
      "end_date": "2024-04-08",
      "max_students": 25,
      "current_students": 15,
      "instructor": {
        "id": "uuid",
        "name": "John Smith",
        "email": "john.smith@example.com",
        "specialization": "Mathematics",
        "bio": "Experienced math teacher"
      }
    }
  ]
}
```

### 2. Get Available Groups
**GET** `/group/available`

Retrieves all available groups (active status, not full).

**Response:** Same format as search results

### 3. Join Group
**POST** `/group/join`

Enrolls a student in a group.

**Request Body:**
```json
{
  "groupid": "uuid",
  "studentname": "Alice Johnson",
  "studentemail": "alice@example.com",
  "studentphone": "+1987654321",
  "notes": "Interested in advanced mathematics"
}
```

**Required Fields:** `groupid`, `studentname`, `studentemail`

**Validation Rules:**
- Group must exist and be active
- Group must have available spots
- Student must not already be enrolled in an active group
- Email must be valid format

**Response:**
```json
{
  "success": true,
  "message": "Successfully joined group",
  "data": {
    "student": { /* student details */ },
    "group": {
      "id": "uuid",
      "name": "Advanced Math 101",
      "start_date": "2024-01-15",
      "end_date": "2024-04-08"
    }
  }
}
```

### 4. Get My Enrollment
**GET** `/group/my-enrollment`

Retrieves the authenticated user's group enrollment details.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "Alice Johnson",
      "email": "alice@example.com",
      "status": "enrolled",
      "enrollment_date": "2024-01-10",
      "group": {
        "id": "uuid",
        "name": "Advanced Math 101",
        "description": "Advanced mathematics course",
        "start_date": "2024-01-15",
        "end_date": "2024-04-08",
        "instructor": {
          "id": "uuid",
          "name": "John Smith",
          "email": "john.smith@example.com",
          "specialization": "Mathematics"
        }
      }
    }
  ]
}
```

### 5. Get My Attendance Report
**GET** `/group/attendance-report/:groupId`

Retrieves the authenticated user's attendance report for a specific group.

**Parameters:**
- `groupId` (required): UUID of the group

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "week_number": 1,
      "attendance_date": "2024-01-15",
      "status": "present",
      "notes": "Student was on time",
      "group": {
        "id": "uuid",
        "name": "Advanced Math 101"
      }
    }
  ]
}
```

---

## 🌐 GENERAL ROUTES (all authenticated users)

### 1. Get Instructors
**GET** `/group/instructors`

Retrieves all active instructors.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "John Smith",
      "email": "john.smith@example.com",
      "phone_number": "+1234567890",
      "specialization": "Mathematics",
      "bio": "Experienced math teacher",
      "is_active": true
    }
  ]
}
```

### 2. Get All Groups
**GET** `/group/groups`

Retrieves all groups with basic instructor information.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "Advanced Math 101",
      "description": "Advanced mathematics course",
      "start_date": "2024-01-15",
      "end_date": "2024-04-08",
      "status": "active",
      "instructor": {
        "id": "uuid",
        "name": "John Smith",
        "email": "john.smith@example.com",
        "specialization": "Mathematics"
      }
    }
  ]
}
```

### 3. Get Group Details
**GET** `/group/group/:groupId`

Retrieves detailed information about a specific group.

**Parameters:**
- `groupId` (required): UUID of the group

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "Advanced Math 101",
    "description": "Advanced mathematics course",
    "start_date": "2024-01-15",
    "end_date": "2024-04-08",
    "max_students": 25,
    "current_students": 15,
    "status": "active",
    "instructor": {
      "id": "uuid",
      "name": "John Smith",
      "email": "john.smith@example.com",
      "phone_number": "+1234567890",
      "specialization": "Mathematics",
      "bio": "Experienced math teacher"
    },
    "students": [
      {
        "id": "uuid",
        "name": "Alice Johnson",
        "email": "alice@example.com",
        "status": "enrolled",
        "enrollment_date": "2024-01-10"
      }
    ]
  }
}
```

---

## 🔐 Error Handling

All endpoints return consistent error responses:

```json
{
  "success": false,
  "message": "Error description",
  "error": "Detailed error message"
}
```

**Common Error Scenarios:**
- **401 Unauthorized**: Invalid or missing JWT token
- **403 Forbidden**: User doesn't have required role for the action
- **400 Bad Request**: Validation errors (missing fields, invalid data)
- **404 Not Found**: Resource not found
- **409 Conflict**: Business rule violations (e.g., group full, student already enrolled)

---

## 📋 Database Schema Reference

The API works with these main tables:

### `instructor`
- `id` (UUID, Primary Key)
- `name` (VARCHAR)
- `email` (VARCHAR, Unique)
- `phone_number` (VARCHAR)
- `specialization` (VARCHAR)
- `bio` (TEXT)
- `is_active` (BOOLEAN)
- `created_at`, `updated_at` (TIMESTAMP)

### `group`
- `id` (UUID, Primary Key)
- `name` (VARCHAR)
- `description` (TEXT)
- `instructor_id` (UUID, Foreign Key to instructor)
- `start_date`, `end_date` (DATE)
- `max_students`, `current_students` (INTEGER)
- `status` (VARCHAR: 'active', 'inactive', 'completed', 'cancelled')
- `created_at`, `updated_at` (TIMESTAMP)

### `student`
- `id` (UUID, Primary Key)
- `name`, `email` (VARCHAR)
- `phone_number` (VARCHAR)
- `group_id` (UUID, Foreign Key to group)
- `instructor_id` (UUID, Foreign Key to instructor)
- `enrollment_date`, `completion_date` (DATE)
- `status` (VARCHAR: 'enrolled', 'active', 'completed', 'dropped', 'suspended')
- `notes` (TEXT)
- `created_at`, `updated_at` (TIMESTAMP)

### `attendance`
- `id` (UUID, Primary Key)
- `student_id`, `group_id` (UUID, Foreign Keys)
- `week_number` (INTEGER, 1-12)
- `attendance_date` (DATE)
- `status` (VARCHAR: 'present', 'absent', 'late', 'excused', 'makeup')
- `notes` (TEXT)
- `recorded_by` (UUID, Foreign Key to instructor)
- `created_at`, `updated_at` (TIMESTAMP)

---

## 🚀 Getting Started

1. **Ensure Database Tables Exist**: Run the `setup_group_management_system.sql` migration
2. **Set Up Authentication**: Ensure JWT authentication is working
3. **Test with Postman**: Use the provided examples to test each endpoint
4. **Frontend Integration**: Use the response formats to build your frontend

---

## 📝 Notes for Frontend Implementation

- **Date Handling**: All dates are sent as ISO strings and stored as DATE in database
- **UUIDs**: All IDs are UUIDs, not integers
- **Role-Based UI**: Show/hide features based on user role
- **Real-time Updates**: Consider WebSocket implementation for attendance updates
- **Pagination**: For large datasets, implement pagination on list endpoints
- **Search**: Implement client-side search and filtering for better UX
