import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  // Enable CORS
  app.enableCors();
  
  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`🚀 Application is running on: http://localhost:${port}`);
  console.log('');
  console.log('📝 Available routes:');
  console.log('  - GET / (root) - PUBLIC');
  console.log('  - GET /test - PUBLIC');
  console.log('  - GET /health - PUBLIC');
  console.log('  - POST /simple-test - PUBLIC');
  console.log('  - GET /auth/test - PUBLIC');
  console.log('  - GET /auth/test-connection - PUBLIC');
  console.log('  - POST /auth/login - PUBLIC (get JWT token)');
  console.log('  - POST /auth/register - PROTECTED (requires JWT token)');
  console.log('');
  console.log('🔐 Authentication Flow:');
  console.log('  1. POST /auth/login with email/password to get JWT token');
  console.log('  2. Use JWT token in Authorization header for protected routes');
  console.log('  3. POST /auth/register now requires authentication');
  console.log('');
  console.log('🧪 Test the flow:');
  console.log('  1. Login: POST /auth/login');
  console.log('  2. Copy the access_token from response');
  console.log('  3. Register: POST /auth/register with Authorization: Bearer <token>');
}
bootstrap();
