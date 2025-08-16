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
      const authHeader = req.headers['authorization'];
      
      if (!authHeader) {
        throw new UnauthorizedException('No authorization header provided');
      }

      // Extract the token from "Bearer <token>"
      const token = authHeader.replace('Bearer ', '');
      
      if (!token) {
        throw new UnauthorizedException('Invalid authorization header format');
      }

      // Verify JWT token
      const payload = this.jwtService.verify(token);
      
      // Verify user still exists in database
      const { data: user, error } = await this.supabaseService
        .getDatabase()
        .from('auth')
        .select('id, email, role, created_at')
        .eq('id', payload.sub)
        .single();

      if (error || !user) {
        throw new UnauthorizedException('User not found');
      }

      // Attach user information to the request
      req['user'] = user;
      
      next();
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Authentication failed');
    }
  }
}
