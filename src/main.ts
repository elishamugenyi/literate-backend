import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  // Enable CORS with credentials support
  app.enableCors({
    origin: true, // Allow all origins (you can restrict this to specific domains)
    credentials: true, // Enable credentials (cookies, authorization headers)
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  });
  
  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`🚀 Application is running on: http://localhost:${port}`);
  console.log('');
  console.log('📝 Available routes:');
  console.log('  - GET / (root) - PUBLIC');
  console.log('  - POST /signup - PUBLIC (user registration)');
  console.log('  - POST /auth/login - PUBLIC (get JWT token)');
  console.log('  - POST /auth/check-email - PUBLIC (first-time login check)');
  console.log('  - POST /auth/set-password - PUBLIC (first-time password setup)');
  console.log('  - POST /auth/add_user - PROTECTED (requires JWT token)');
  console.log('  - GET /auth/add_user - PROTECTED (requires JWT token)');
  console.log('  - GET /auth/rate-limiter/stats - PROTECTED (requires JWT token)');
  console.log('');
  console.log('🏫 Group Management Routes (all PROTECTED - require JWT token):');
  console.log('  - POST /group/assign - Elder\'s Quorum only (assign groups to instructors)');
  console.log('  - GET /group/assignments - Elder\'s Quorum only (view all assignments)');
  console.log('  - PUT /group/assignment/:groupid - Elder\'s Quorum only (update assignments)');
  console.log('  - DELETE /group/assignment/:groupid - Elder\'s Quorum only (delete assignments)');
  console.log('  - POST /group/attendance - Instructors only (mark attendance)');
  console.log('  - GET /group/attendance/:groupid?weeknumber=X - Instructors only (view attendance)');
  console.log('  - PUT /group/attendance/:id - Instructors only (update attendance)');
  console.log('  - GET /group/my-groups - Instructors only (view assigned groups)');
  console.log('  - GET /group/my-students/:groupid - Instructors only (view students)');
  console.log('  - GET /group/search - All authenticated users (search available groups)');
  console.log('  - GET /group/available - All authenticated users (view available groups)');
  console.log('  - POST /group/join - All authenticated users (join groups)');
  console.log('  - GET /group/my-enrollment - All authenticated users (view enrollment)');
  console.log('  - GET /group/attendance-report/:groupid - All authenticated users (view attendance report)');
  console.log('  - GET /group/instructors - All authenticated users (view instructors)');
  console.log('  - GET /group/groups - All authenticated users (view all groups)');
  console.log('  - GET /group/group/:groupid - All authenticated users (view group details)');
  console.log('');
  console.log('🔐 Authentication Flow:');
  console.log('  1. Admin adds user: POST /auth/add_user (protected)');
  console.log('  2. User signup: POST /signup with credentials');
  console.log('  3. User login: POST /auth/login with email/password to get JWT token');
  console.log('  4. Use JWT token in Authorization header for protected routes');
  console.log('');
  console.log('🧪 Test the flow:');
  console.log('  1. Admin adds user: POST /auth/add_user (protected)');
  console.log('  2. User signup: POST /signup');
  console.log('  3. User login: POST /auth/login');
  console.log('  4. Use JWT token for protected routes');
}
bootstrap();
