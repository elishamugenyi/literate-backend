# Literate Backend Setup

## Environment Variables

Create a `.env` file in the root directory with the following variables:

```bash
# Supabase Configuration
SUPABASE_URL=your_supabase_project_url
SUPABASE_KEY=your_supabase_anon_key

# Application Configuration
PORT=3000
NODE_ENV=development
```

**Important**: Replace `your_supabase_project_url` and `your_supabase_anon_key` with your actual Supabase project credentials.

## Database Setup

### Auth Table Structure
Create a table called `auth` in your Supabase database with these columns:
```sql
CREATE TABLE auth (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role TEXT NOT NULL,
  ward TEXT NOT NULL
);
```

**Note**: If you're adding the `ward` column to an existing table, use the migration script in `database_migrations/add_ward_column.sql`.

### Registered Users Table Structure
Create a table called `registered_users` in your Supabase database with these columns:
```sql
CREATE TABLE registered_users (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  name VARCHAR NOT NULL,
  role TEXT NOT NULL,
  ward VARCHAR NOT NULL,
  email VARCHAR NOT NULL UNIQUE,
  password VARCHAR NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE
);
```

**Note**: Use the migration script in `database_migrations/create_registered_users_table.sql` to create this table.

### Verify User Table Structure
Create a table called `verify_user` in your Supabase database with these columns:
```sql
CREATE TABLE verify_user (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  email VARCHAR NOT NULL,
  password VARCHAR NOT NULL,
  is_verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Foreign key constraints
  CONSTRAINT fk_verify_user_user_id FOREIGN KEY (user_id) REFERENCES registered_users(id) ON DELETE CASCADE,
  CONSTRAINT fk_verify_user_email FOREIGN KEY (email) REFERENCES registered_users(email) ON DELETE CASCADE
);
```

**Note**: Use the migration script in `database_migrations/create_verify_user_table.sql` to create this table.

### **Group Management System Tables**

The system includes a comprehensive group management system for organizing classes, students, and attendance tracking. **Use the complete migration script in `database_migrations/setup_group_management_system.sql` to create all tables with proper relationships, constraints, and triggers.**

#### **Instructor Table**
```sql
CREATE TABLE instructor (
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
```

#### **Group Table**
```sql
CREATE TABLE "group" (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    instructor_id UUID NOT NULL REFERENCES instructor(id),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    max_students INTEGER DEFAULT 20,
    current_students INTEGER DEFAULT 0,
    status VARCHAR(50) DEFAULT 'active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### **Student Table**
```sql
CREATE TABLE student (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone_number VARCHAR(20),
    group_id UUID NOT NULL REFERENCES "group"(id),
    instructor_id UUID NOT NULL REFERENCES instructor(id),
    enrollment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(50) DEFAULT 'enrolled',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### **Attendance Table**
```sql
CREATE TABLE attendance (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    student_id UUID NOT NULL REFERENCES student(id),
    group_id UUID NOT NULL REFERENCES "group"(id),
    week_number INTEGER NOT NULL CHECK (week_number >= 1 AND week_number <= 12),
    attendance_date DATE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'present',
    notes TEXT,
    recorded_by UUID REFERENCES instructor(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**Note**: Use the comprehensive migration script in `database_migrations/setup_group_management_system.sql` to create all group management tables with proper relationships, constraints, and triggers.

## Authentication Endpoints

### **1. User Signup (Public Route)**
```bash
POST /api/signup
Content-Type: application/json

{
  "name": "John Doe",
  "email": "user@example.com",
  "phoneNumber": "+1234567890",
  "password": "yourpassword"
}
```

**Response includes:**
- `user` - User information from registered_users table
- `verification` - Password verification details
- `nextStep` - Instructions for next steps

**Note**: This endpoint is public and allows users to complete their registration with credentials.

### **2. Check Email for First-Time Login**
```bash
POST /api/auth/check-email
Content-Type: application/json

{
  "email": "user@example.com"
}
```

**Response includes:**
- `user` - User information if email exists
- `canSetPassword` - Boolean indicating if user can set password

### **3. Set Password for First-Time Login**
```bash
POST /api/auth/set-password
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "yourpassword"
}
```

**Response includes:**
- `user` - User information
- `verification` - Password verification details

### **4. Login**
```bash
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "yourpassword"
}
```

**Response includes:**
- `access_token` - Use this token in the Authorization header for protected routes
- `user` - User information (id, name, email, role, ward)
- `expires_in` - Token expiration time (1 hour)
- `redirect` - Role-based redirect information for frontend

**Note**: This endpoint checks both `registered_users` and `verify_user` tables for authentication.

**Error Codes:**
- `USER_NOT_FOUND` - Email not found in registered_users table
- `SIGNUP_REQUIRED` - User exists but hasn't completed signup
- `VERIFICATION_REQUIRED` - User verification not completed
- `INVALID_CREDENTIALS` - Wrong password
- `DATABASE_ERROR` - Database connection issues
- `JWT_CONFIG_ERROR` - JWT configuration issues

### **3. Get Profile (Protected Route)**
```bash
GET /api/auth/profile
Authorization: Bearer YOUR_ACCESS_TOKEN
```

### **4. Logout (Protected Route)**
```bash
POST /api/auth/logout
Authorization: Bearer YOUR_ACCESS_TOKEN
```

### **5. Add User to Registered Users (Protected Route)**
```bash
POST /api/auth/add_user
Authorization: Bearer YOUR_ACCESS_TOKEN
Content-Type: application/json

{
  "name": "John Doe",
  "email": "user@example.com",
  "role": "user",
  "ward": "ward_name"
}
```

### **6. Get All Registered Users (Protected Route)**
```bash
GET /api/auth/add_user
Authorization: Bearer YOUR_ACCESS_TOKEN
```

### **7. Get Rate Limiter Statistics (Protected Route)**
```bash
GET /api/auth/rate-limiter/stats
Authorization: Bearer YOUR_ACCESS_TOKEN
```

### **8. Refresh Access Token (Public Route)**
```bash
POST /api/auth/refresh
Content-Type: application/json

{
  "refresh_token": "your_refresh_token_here"
}
```

## Testing the Authentication Flow

### **Step 1: Add a user to registered_users table (Protected Route)**
```bash
# First, login as an admin user to get JWT token
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "password": "adminpassword"
  }'

# Copy the access_token from the response, then add a new user
curl -X POST http://localhost:3000/api/auth/add_user \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test User",
    "email": "test@example.com",
    "role": "user",
    "ward": "default_ward"
  }'
```

### **Step 2: User signup**
```bash
# User completes signup with credentials
curl -X POST http://localhost:3000/api/signup \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test User",
    "email": "test@example.com",
    "phoneNumber": "+1234567890",
    "password": "password123"
  }'
```

**Alternative: First-time login setup (legacy)**
```bash
# Check if email exists for first-time login
curl -X POST http://localhost:3000/api/auth/check-email \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com"
  }'

# Set password for first-time login
curl -X POST http://localhost:3000/api/auth/set-password \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

### **Step 3: Login with new password**
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

**Copy the `access_token` from the response**

### **Step 4: Test protected routes**
```bash
# Get all registered users
curl -X GET http://localhost:3000/api/auth/add_user \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN_HERE"

# Get rate limiter statistics
curl -X GET http://localhost:3000/api/auth/rate-limiter/stats \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN_HERE"
```

## Supabase Service Configuration

The `SupabaseService` is configured as a global service and provides:

- **getClient()**: Returns the main Supabase client
- **getAuth()**: Returns the authentication client
- **getDatabase()**: Returns the database client (via .from method)
- **getStorage()**: Returns the storage client
- **getRealtime()**: Returns the realtime client

## Authentication Middleware

The `SupabaseAuthMiddleware` is applied globally to all routes and:

- Verifies custom JWT tokens from the Authorization header
- Extracts user information and attaches it to the request
- Throws UnauthorizedException for invalid tokens
- **Excludes**: `/api/auth/login` and `/api/auth/register` from authentication

## Usage in Controllers

```typescript
import { SupabaseService } from '../common/supabase.service';

@Controller('example')
export class ExampleController {
  constructor(private readonly supabaseService: SupabaseService) {}

  @Get()
  async getData() {
    const { data, error } = await this.supabaseService
      .getDatabase()('profile')
      .select('*')
      .limit(10);
    
    if (error) throw error;
    return data;
  }
}
```

## Accessing User Information

In controllers, you can access the authenticated user from the request:

```typescript
@Get('profile')
getProfile(@Req() req: Request) {
  const user = req['user'];
  return user;
}
```

## Current Status

✅ **SupabaseService** - Configured as global service  
✅ **SupabaseAuthMiddleware** - Applied globally to all routes  
✅ **ConfigModule** - Configured to read from `.env`  
✅ **Auth Module** - Complete authentication system  
✅ **Auth Controller** - Complete authentication endpoints (login, add_user, check-email, set-password)  
✅ **Auth Service** - Password hashing and token generation  
✅ **Signup Controller** - Complete user registration system  
✅ **User Registration System** - Complete flow for new user signup and authentication  
✅ **Protected Routes** - All routes except auth endpoints require tokens  
✅ **Input Validation** - Comprehensive validation for all inputs  
✅ **Rate Limiting** - Login attempt protection with statistics  
✅ **CORS Configuration** - Enabled with credentials support  

## Next Steps

1. Create a `.env` file in the root directory
2. Add your actual Supabase credentials
3. Create the `auth` table in your Supabase database
4. Install dependencies: `npm install bcrypt @types/bcrypt`
5. Test the application with `npm run start`
6. Test the authentication flow using the endpoints above

## Security Notes

- **Passwords are hashed** using bcrypt with salt rounds of 10
- **Tokens expire** after 24 hours
- **Custom token implementation** - consider using a proper JWT library for production
- **All routes are protected** except login endpoint

## Input Validation

The system now includes comprehensive input validation using the `Validator` utility:

- **Email validation**: Format checking and length limits
- **Password validation**: Strength requirements (uppercase, lowercase, numbers, special chars)
- **Name validation**: Character restrictions and length limits
- **Role validation**: Predefined role list
- **Ward validation**: Character restrictions and length limits
- **Phone validation**: Digit counting and format checking
- **URL validation**: Valid URL format checking
- **Date validation**: Valid date string checking
- **Input sanitization**: Removes potentially dangerous characters

## Rate Limiting

The login route is protected by rate limiting:

- **Maximum attempts**: 3 failed login attempts
- **Block duration**: 15 minutes after 3 failed attempts
- **Automatic cleanup**: Expired blocks are automatically removed
- **Statistics tracking**: Monitor blocked accounts and attempt counts
- **Admin monitoring**: View rate limiter statistics via protected endpoint

### Rate Limiter Endpoints

- **GET `/api/auth/rate-limiter/stats`**: View rate limiter statistics and blocked accounts
- **Automatic blocking**: Accounts are automatically blocked after 3 failed attempts
- **Manual management**: Admins can manually block/unblock accounts

## User Registration and Signup System

The system now includes a comprehensive user registration and signup flow:

### **How It Works:**
1. **Admin Action**: Admin adds user to `registered_users` table (no password initially)
2. **User Signup**: User completes signup via `/signup` endpoint with credentials
3. **Password Storage**: Password is hashed and stored in `verify_user` table
4. **Regular Login**: User can now login normally via `/auth/login` endpoint

### **Alternative Flow (Legacy Support):**
1. **Email Verification**: User checks their email via `/auth/check-email` endpoint
2. **Password Setup**: User sets their password via `/auth/set-password` endpoint
3. **Password Storage**: Password is hashed and stored in `verify_user` table
4. **Regular Login**: User can now login normally via `/auth/login` endpoint

### **Database Flow:**
- **`registered_users`**: Stores user basic info (name, email, role, ward)
- **`verify_user`**: Stores hashed passwords and verification status
- **Foreign Key Relationship**: `verify_user.user_id` references `registered_users.id`

### **Security Features:**
- **Password Hashing**: All passwords are hashed using bcrypt
- **Verification Status**: Tracks whether user has completed first-time setup
- **Duplicate Prevention**: Users cannot set password multiple times
- **Email Validation**: Ensures email exists before allowing password setup

## Role-Based Authentication and Redirection

The system now includes intelligent role-based authentication and redirection:

### **How It Works:**
1. **User Login**: User provides email and password
2. **Multi-Table Verification**: System checks both `registered_users` and `verify_user` tables
3. **Role Detection**: User's role is extracted from `registered_users` table
4. **JWT Generation**: Access token includes role and user information
5. **Redirect Information**: Frontend receives role-specific redirect details

### **Supported Roles and Dashboards:**
- **Bishop**: `/bishop-dashboard` - Full parish management, reports, system oversight
- **Priest**: `/priest-dashboard` - Sacrament management, parish data, limited oversight
- **Deacon**: `/deacon-dashboard` - Assist priest, limited data access
- **Admin**: `/admin-dashboard` - User management, system settings
- **User**: `/user-dashboard` - Personal data, basic functionality

### **JWT Token Structure:**
```json
{
  "sub": "user_id",
  "email": "user@example.com",
  "role": "bishop",
  "ward": "Mengo",
  "name": "Joseph Mukasa"
}
```

### **Frontend Integration:**
The login response includes redirect information that frontend can use:
```json
{
  "redirect": {
    "route": "/bishop-dashboard",
    "description": "Bishop Dashboard",
    "permissions": ["view_bishop_dashboard", "manage_parishes", "view_reports"]
  }
}
```

## Token Refresh System

The system now includes a comprehensive token refresh mechanism:

### **Token Types:**
- **Access Token**: Valid for 1 hour, used for API authentication
- **Refresh Token**: Valid for 7 days, used to get new access tokens

### **How It Works:**
1. **Login**: User receives both access token and refresh token
2. **API Access**: Use access token for protected routes
3. **Token Expiry**: When access token expires (1 hour), use refresh token
4. **Automatic Refresh**: Get new access token without re-authenticating
5. **Security**: Refresh tokens are stored securely in database

### **Refresh Token Endpoints:**
- **POST `/api/auth/refresh`**: Get new access token using refresh token
- **Automatic cleanup**: Expired refresh tokens are automatically removed
- **Database storage**: Refresh tokens stored in `refresh_tokens` table

### **Security Features:**
- **Token rotation**: New refresh token issued with each refresh
- **Automatic revocation**: Old refresh tokens are invalidated
- **Database validation**: Refresh tokens verified against stored values
- **Expiry management**: Automatic cleanup of expired tokens

## Group Management System

The system now includes a comprehensive group management API for organizing classes, instructors, students, and attendance tracking.

### **Overview:**
- **Role-Based Access**: Different permissions for Elder's Quorum (eq), instructors, and students
- **Group Management**: Create, assign, and manage educational groups
- **Attendance Tracking**: Weekly attendance tracking for 12-week programs
- **Student Enrollment**: Student search, join, and enrollment management

### **Key Features:**
- **Instructor Management**: Create and manage instructor profiles with specializations
- **Group Assignment**: Elder's Quorum can assign groups to instructors
- **Student Enrollment**: Students can search and join available groups
- **Attendance Tracking**: Weekly attendance with status tracking (present, absent, late, excused, makeup)
- **12-Week Programs**: Groups run for exactly 12 weeks with automatic validation

### **API Endpoints:**

#### **Elder's Quorum Routes (role: "eq"):**
- **POST `/group/assign`**: Assign group to instructor
- **GET `/group/assignments`**: View all group assignments
- **PUT `/group/assignment/:groupId`**: Update group assignment
- **DELETE `/group/assignment/:groupId`**: Delete group assignment

#### **Instructor Routes (role: "instructor"):**
- **POST `/group/attendance`**: Mark student attendance
- **GET `/group/attendance/:groupId/:weekNumber?`**: View attendance records
- **PUT `/group/attendance/:attendanceId`**: Update attendance record
- **GET `/group/my-groups`**: View assigned groups
- **GET `/group/my-students/:groupId`**: View students in group

#### **Student Routes (any authenticated user):**
- **GET `/group/search`**: Search available groups
- **GET `/group/available`**: View all available groups
- **POST `/group/join`**: Join a group
- **GET `/group/my-enrollment`**: View enrollment details
- **GET `/group/attendance-report/:groupId`**: View attendance report

#### **General Routes (all authenticated users):**
- **GET `/group/instructors`**: View all instructors
- **GET `/group/groups`**: View all groups
- **GET `/group/group/:groupId`**: View group details

### **Database Schema:**
The system uses four main tables:
- **`instructor`**: Instructor profiles and specializations
- **`group`**: Group information and instructor assignments
- **`student`**: Student enrollment and group membership
- **`attendance`**: Weekly attendance tracking

### **Business Rules:**
- Groups must run for exactly 12 weeks (77-91 days for flexibility)
- Students can only be enrolled in one active group at a time
- Attendance is tracked weekly (weeks 1-12)
- Groups have maximum student capacity
- Automatic student count updates when students join/leave

### **Frontend Integration:**
- **Role-Based UI**: Show/hide features based on user role
- **Real-time Updates**: Consider WebSocket for attendance updates
- **Date Handling**: All dates are ISO strings, stored as DATE in database
- **UUIDs**: All IDs are UUIDs, not integers

**For complete API documentation, see `GROUP_API_DOCS.md`** 