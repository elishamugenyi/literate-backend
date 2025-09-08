import { Injectable, NestMiddleware, UnauthorizedException } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { JwtService } from '@nestjs/jwt';
import { SupabaseService } from './supabase.service';

@Injectable()
export class JwtMiddleware implements NestMiddleware {
  constructor(
    private readonly jwtService: JwtService,
    private readonly supabaseService: SupabaseService,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    try {
      console.log('🔐 JWT Middleware - Processing request:', req.method, req.url);
      console.log('🔐 Headers:', req.headers);
      console.log('🔐 Request body in middleware:', req.body);
      console.log('🔐 Request body type:', typeof req.body);
      
      const authHeader = req.headers['authorization'];
      
      if (!authHeader) {
        console.log('❌ No authorization header found');
        throw new UnauthorizedException('No authorization header provided');
      }

      // Extract the token from "Bearer <token>"
      const token = authHeader.replace('Bearer ', '');
      
      if (!token) {
        console.log('❌ Invalid authorization header format');
        throw new UnauthorizedException('Invalid authorization header format');
      }

      // Verify JWT token
      console.log('🔐 Verifying JWT token...');
      const payload = this.jwtService.verify(token);
      console.log('🔐 JWT payload:', payload);
      
      // Verify user still exists in database (check registered_users table)
      console.log('🔐 Checking user in registered_users table, ID:', payload.sub);
      const { data: user, error } = await this.supabaseService
        .getDatabase()
        .from('registered_users')
        .select('id, name, email, role, ward, created_at')
        .eq('id', payload.sub)
        .single();

      if (error || !user) {
        console.log('❌ User not found in database:', error || 'No user data');
        throw new UnauthorizedException('User not found in registered_users table');
      }
      
      console.log('✅ User found in database:', user);

      // Attach user information to the request
      req['user'] = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        ward: user.ward,
        created_at: user.created_at
      };
      
      console.log('🔐 JWT Middleware - Request body after processing:', req.body);
      console.log('🔐 JWT Middleware - Calling next()...');
      next();
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Authentication failed');
    }
  }
}
