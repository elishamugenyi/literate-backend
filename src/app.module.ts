import { Module, MiddlewareConsumer, RequestMethod, Global } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { APP_FILTER } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SupabaseService } from './common/supabase.service';
import { AuthModule } from './auth/auth.module';
import { SignupModule } from './signup/signup.module';
import { GroupModule } from './group/group.module';
import { JwtMiddleware } from './common/jwt.middleware';
import { GlobalExceptionFilter } from './common/exception.filter';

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
          throw new Error('unauthorized!'); //JWT_SECRET environment variable is not defined
        }
        return {
          secret: jwtSecret,
          signOptions: { expiresIn: '2h' },
        };
      },
      inject: [ConfigService],
    }),
    AuthModule,
    SignupModule,
    GroupModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    SupabaseService,
    JwtMiddleware,
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
  exports: [SupabaseService],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(JwtMiddleware)
      .exclude(
        { path: 'auth/login', method: RequestMethod.POST },
        { path: 'signup', method: RequestMethod.POST },
        { path: 'auth/check-email', method: RequestMethod.POST },
        { path: 'auth/set-password', method: RequestMethod.POST }
      )
      .forRoutes('*');
  }
}
