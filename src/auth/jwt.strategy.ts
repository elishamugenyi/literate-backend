import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../common/supabase.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private configService: ConfigService,
    private supabaseService: SupabaseService,
  ) {
    const jwtSecret = configService.get<string>('JWT_SECRET');
    
    if (!jwtSecret) {
      throw new Error('unauthorized!'); //JWT_SECRET environment variable is not defined
    }
    
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtSecret,
    });
  }

  async validate(payload: any) {
    try {
      // Verify user still exists in database
      const { data: user, error } = await this.supabaseService
        .getDatabase()
        .from('registered_users')
        .select('id, name, email, role, ward, created_at')
        .eq('id', payload.sub)
        .single();

      if (error || !user) {
        throw new UnauthorizedException('unauthorised!'); //User not found
      }

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        ward: user.ward,
        created_at: user.created_at,
      };
    } catch (error) {
        throw new UnauthorizedException('Unauthorized!'); //Invalid token
    }
  }
}
