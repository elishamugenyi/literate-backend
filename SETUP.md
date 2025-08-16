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
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL
);
```

## Authentication Endpoints

### **1. Register a new user**
```bash
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "yourpassword"
}
```

### **2. Login**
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
- `user` - User information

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

## Testing the Authentication Flow

### **Step 1: Register a user**
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

### **Step 2: Login to get token**
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

**Copy the `access_token` from the response**

### **Step 3: Test protected routes**
```bash
# Get profile
curl -X GET http://localhost:3000/api/auth/profile \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN_HERE"

# Get example data
curl -X GET http://localhost:3000/api/example/data \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN_HERE"

# Test auth
curl -X POST http://localhost:3000/api/example/test-auth \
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
✅ **Auth Controller** - Login, register, profile, logout endpoints  
✅ **Auth Service** - Password hashing and token generation  
✅ **Example Controller** - Demonstrates usage of global service  
✅ **Protected Routes** - All routes except auth endpoints require tokens  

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
- **All routes are protected** except login and register endpoints 