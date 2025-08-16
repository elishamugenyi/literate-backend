import { Module, MiddlewareConsumer, RequestMethod, Global } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SupabaseService } from './common/supabase.service';
import { AuthModule } from './auth/auth.module';
import { JwtMiddleware } from './common/jwt.middleware';

@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: any) => {
        const jwtSecret = configService.get('JWT_SECRET');
        if (!jwtSecret) {
          throw new Error('JWT_SECRET environment variable is not defined');
        }
        return {
          secret: jwtSecret,
          signOptions: { expiresIn: '24h' },
        };
      },
      inject: [ConfigService],
    }),
    AuthModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    SupabaseService,
    JwtMiddleware,
  ],
  exports: [SupabaseService],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(JwtMiddleware)
      .exclude(
        { path: 'auth/login', method: RequestMethod.POST },
        { path: 'auth/test', method: RequestMethod.GET },
        { path: 'auth/test-connection', method: RequestMethod.GET },
        { path: 'test', method: RequestMethod.GET },
        { path: 'health', method: RequestMethod.GET },
        { path: 'simple-test', method: RequestMethod.POST },
        { path: '', method: RequestMethod.GET }
      )
      .forRoutes('*');
  }
}
