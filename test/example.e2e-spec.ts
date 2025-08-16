import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('ExampleController (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('/api/example/profile (GET)', () => {
    it('should return 401 without authorization header', () => {
      return request(app.getHttpServer())
        .get('/api/example/profile')
        .expect(401);
    });

    it('should return 401 with invalid token', () => {
      return request(app.getHttpServer())
        .get('/api/example/profile')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });

    // Note: To test with valid token, you would need a real Supabase JWT token
    // This test would require setting up a test database and valid credentials
  });

  describe('/api/example/data (GET)', () => {
    it('should return 401 without authorization header', () => {
      return request(app.getHttpServer())
        .get('/api/example/data')
        .expect(401);
    });
  });

  describe('/api/example/test-auth (POST)', () => {
    it('should return 401 without authorization header', () => {
      return request(app.getHttpServer())
        .post('/api/example/test-auth')
        .expect(401);
    });
  });
}); 