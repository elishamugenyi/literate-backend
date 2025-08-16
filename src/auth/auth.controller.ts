import { Controller, Post, Body, Get, UseGuards, Req } from '@nestjs/common';
import { SupabaseService } from '../common/supabase.service';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import * as bcrypt from 'bcrypt';

export class LoginDto {
  email: string;
  password: string;
}

export class RegisterDto {
  email: string;
  password: string;
  role: string;
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly authService: AuthService,
  ) {}

  @Get('test')
  testRoute(): object {
    return {
      message: 'Auth test route - no database, no auth required!',
      timestamp: new Date().toISOString(),
      success: true
    };
  }

  @Get('test-connection')
  async testConnection(): Promise<object> {
    try {
      const result = await this.supabaseService.testConnection();
      return {
        message: 'Database connection test',
        result,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return {
        message: 'Database connection test failed',
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  @Post('login')
  async login(@Body() loginDto: LoginDto) {
    try {
      console.log('🔧 Login attempt for:', loginDto.email);
      
      const result = await this.authService.login(loginDto.email, loginDto.password);
      
      console.log('✅ Login successful for:', loginDto.email);
      
      return {
        success: true,
        message: 'Login successful',
        user: result.user,
        access_token: result.access_token,
      };
    } catch (error) {
      console.log('❌ Login failed for:', loginDto.email, error.message);
      return {
        success: false,
        message: 'Invalid Username or Password',
        error: error.message,
      };
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('register')
  async register(@Body() registerDto: RegisterDto, @Req() req: any) {
    try {
      console.log('🔧 Attempting to register user:', registerDto.email);
      console.log('🔧 Register data:', { email: registerDto.email, role: registerDto.role });
      console.log('🔧 Authenticated user:', req.user.email);
      
      // Check if Supabase is ready
      if (!this.supabaseService.isReady()) {
        console.log('❌ Supabase service not ready');
        return {
          success: false,
          message: 'Database service not available',
          error: 'Supabase not initialized - check environment variables',
        };
      }

      console.log('✅ Supabase service is ready, proceeding with registration');
      
      // Test database connection first
      const connectionTest = await this.supabaseService.testConnection();
      if (!connectionTest.success) {
        console.log('❌ Database connection test failed:', connectionTest.error);
        return {
          success: false,
          message: 'Database connection failed',
          error: connectionTest.error,
        };
      }
      
      console.log('✅ Database connection test passed');
      
      // Check if user already exists
      console.log('🔧 Checking if user exists...');
      const { data: existingUser, error: checkError } = await this.supabaseService
        .getDatabase()
        .from('auth')
        .select('id')
        .eq('email', registerDto.email)
        .single();

      if (checkError && checkError.code !== 'PGRST116') { // PGRST116 = no rows returned
        console.log('❌ Error checking existing user:', checkError);
        return {
          success: false,
          message: 'Error checking existing user',
          error: checkError.message,
        };
      }

      if (existingUser) {
        console.log('❌ User already exists');
        return {
          success: false,
          message: 'User with this email already exists',
        };
      }

      console.log('✅ User does not exist, proceeding with creation');
      
      // Create new user with all required fields
      const userData = {
        email: registerDto.email,
        password: await bcrypt.hash(registerDto.password, 10),
        role: registerDto.role,
      };
      
      console.log('🔧 Creating user with data:', { email: userData.email, role: userData.role });
      
      const { data: newUser, error: createError } = await this.supabaseService
        .getDatabase()
        .from('auth')
        .insert([userData])
        .select()
        .single();

      if (createError) {
        console.error('❌ Database error creating user:', createError);
        return {
          success: false,
          message: 'Failed to create user',
          error: createError.message,
          details: createError,
        };
      }

      console.log('✅ User created successfully:', newUser.id);
      
      return {
        success: true,
        message: 'User registered successfully',
        user: {
          id: newUser.id,
          email: newUser.email,
          role: newUser.role,
          created_at: newUser.created_at,
        },
      };
    } catch (error) {
      console.error('❌ Registration error:', error);
      return {
        success: false,
        message: 'Registration failed',
        error: error.message,
        stack: error.stack,
      };
    }
  }
}
