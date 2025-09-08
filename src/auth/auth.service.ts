import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { SupabaseService } from '../common/supabase.service';
import * as bcrypt from 'bcrypt';

export interface AuthResult {
  user: any;
  access_token: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly jwtService: JwtService,
  ) {}

  async login(email: string, password: string): Promise<AuthResult> {
    try {
      //console.log('🔧 Attempting login for:', email);
      
      // Check if user exists in registered_users table
      const { data: userData, error: userError } = await this.supabaseService
        .getDatabase()
        .from('registered_users')
        .select('*')
        .eq('email', email)
        .single();

      if (userError || !userData) {
        //console.log('❌ User not found:', email);
        throw new UnauthorizedException('Invalid email or password');
      }

      //console.log('✅ User found, verifying password');
      
      // Verify password
      const isPasswordValid = await bcrypt.compare(password, userData.password);
      if (!isPasswordValid) {
        //console.log('❌ Invalid password for user:', email);
        throw new UnauthorizedException('Invalid email or password');
      }

      //console.log('✅ Password verified, generating JWT token');
      
      // Generate JWT token
      const payload = { 
        sub: userData.id, 
        email: userData.email, 
        role: userData.role 
      };
      
      const access_token = this.jwtService.sign(payload);

      //console.log('✅ JWT token generated successfully');
      
      return {
        user: {
          id: userData.id,
          email: userData.email,
          role: userData.role,
          created_at: userData.created_at,
        },
        access_token,
      };
    } catch (error) {
      //console.error('❌ Login error:', error);
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Login failed');
    }
  }

  async validateToken(token: string) {
    try {
      const payload = this.jwtService.verify(token);
      return payload;
    } catch (error) {
      throw new UnauthorizedException('Invalid token');
    }
  }
}
