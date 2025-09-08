import { Controller, Post, Body, Get, UseGuards, HttpException, HttpStatus } from '@nestjs/common';
import { Request } from '@nestjs/common';
import { Put } from '@nestjs/common';
import { SupabaseService } from '../common/supabase.service';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Validator } from '../common/validator';
import { RateLimiterService } from '../common/rate-limiter.service';

export class LoginDto {
  email: string;
  password: string;
}

export class AddUserDto {
  name: string;
  email: string;
  role: string;
  ward: string;
}

export class CheckEmailDto {
  email: string;
}

export class SetPasswordDto {
  email: string;
  password: string;
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly authService: AuthService,
    private readonly rateLimiterService: RateLimiterService,
  ) {}



  @Post('login')
  async login(@Body() loginDto: LoginDto) {
    try {
      // Validate input
      Validator.validateEmail(loginDto.email);
      Validator.validatePassword(loginDto.password);
      
      // Check rate limiting
      if (!this.rateLimiterService.canLogin(loginDto.email)) {
        const status = this.rateLimiterService.getLoginStatus(loginDto.email);
        throw new HttpException({
          success: false,
          message: 'Too many failed login attempts. Account temporarily blocked.',
          error: 'Account blocked due to multiple failed attempts',
          blockedUntil: status.blockedUntil,
          timeUntilUnblock: status.timeUntilUnblock,
        }, HttpStatus.TOO_MANY_REQUESTS);
      }
      
      console.log('🔧 Login attempt for:', loginDto.email);
      
      // Check if Supabase is ready
      if (!this.supabaseService.isReady()) {
        console.log('❌ Supabase service not ready');
        return {
          success: false,
          message: 'Database service not available',
          error: 'Supabase not initialized - check environment variables',
        };
      }
      
      // Step 1: Check if user exists in registered_users table
      const { data: registeredUser, error: registeredError } = await this.supabaseService
        .getDatabase()
        .from('registered_users')
        .select('id, name, email, role, ward')
        .eq('email', loginDto.email)
        .single();

      if (registeredError) {
        if (registeredError.code === 'PGRST116') {
          console.log('❌ User not found in registered_users:', loginDto.email);
          return {
            success: false,
            message: 'Invalid Username or Password',
            error: 'User not found in system',
            code: 'USER_NOT_FOUND',
          };
        }
        console.log('❌ Database error checking registered_users:', registeredError);
        return {
          success: false,
          message: 'Database error',
          error: registeredError.message,
          code: 'DATABASE_ERROR',
        };
      }

      // Step 2: Check if user has completed signup in verify_user table
      const { data: verifiedUser, error: verifiedError } = await this.supabaseService
        .getDatabase()
        .from('verify_user')
        .select('id, password, is_verified')
        .eq('email', loginDto.email)
        .single();

      if (verifiedError) {
        if (verifiedError.code === 'PGRST116') {
          console.log('❌ User has not completed signup yet:', loginDto.email);
          return {
            success: false,
            message: 'Signup not completed',
            error: 'Please complete your signup process first',
            code: 'SIGNUP_REQUIRED',
            requiresSignup: true,
            user: {
              id: registeredUser.id,
              name: registeredUser.name,
              email: registeredUser.email,
              role: registeredUser.role,
              ward: registeredUser.ward,
            },
          };
        }
        console.log('❌ Database error checking verify_user:', verifiedError);
        return {
          success: false,
          message: 'Database error',
          error: verifiedError.message,
          code: 'DATABASE_ERROR',
        };
      }

      if (!verifiedUser.is_verified) {
        console.log('❌ User verification not completed:', loginDto.email);
        return {
          success: false,
          message: 'Account not verified',
          error: 'Please complete your account verification',
          code: 'VERIFICATION_REQUIRED',
          requiresVerification: true,
        };
      }

      // Step 3: Verify password
      const bcrypt = require('bcrypt');
      const isPasswordValid = await bcrypt.compare(loginDto.password, verifiedUser.password);

      if (!isPasswordValid) {
        console.log('❌ Invalid password for:', loginDto.email);
        // Record failed login attempt
        this.rateLimiterService.recordFailedLogin(loginDto.email);
        
        // Get current rate limiting status
        const status = this.rateLimiterService.getLoginStatus(loginDto.email);
        
        return {
          success: false,
          message: 'Invalid Username or Password',
          error: 'Invalid credentials',
          code: 'INVALID_CREDENTIALS',
          remainingAttempts: status.remainingAttempts,
          isBlocked: status.isBlocked,
          timeUntilUnblock: status.timeUntilUnblock,
        };
      }

      // Step 4: Generate JWT token
      const jwt = require('jsonwebtoken');
      const jwtSecret = process.env.JWT_SECRET;
      
      if (!jwtSecret) {
        console.log('❌ JWT_SECRET not configured');
        return {
          success: false,
          message: 'Authentication service not configured',
          error: 'JWT secret not found',
          code: 'JWT_CONFIG_ERROR',
        };
      }

      const payload = {
        sub: registeredUser.id,
        email: registeredUser.email,
        role: registeredUser.role,
        ward: registeredUser.ward,
        name: registeredUser.name,
      };

      const access_token = jwt.sign(payload, jwtSecret, { expiresIn: '2h' });

      // Record successful login and reset rate limiting
      this.rateLimiterService.recordSuccessfulLogin(loginDto.email);
      
      console.log('✅ Login successful for:', loginDto.email, 'Role:', registeredUser.role);
      
      // Determine redirect information based on role (for frontend use)
      const redirectInfo = this.getRedirectInfo(registeredUser.role);
      
      return {
        success: true,
        message: 'Login successful',
        user: {
          id: registeredUser.id,
          name: registeredUser.name,
          email: registeredUser.email,
          role: registeredUser.role,
          ward: registeredUser.ward,
        },
        access_token,
        expires_in: '1h',
        redirect: redirectInfo,
      };
    } catch (error) {
      // Record failed login attempt
      this.rateLimiterService.recordFailedLogin(loginDto.email);
      
      if (error instanceof HttpException) {
        throw error; // Re-throw rate limiting errors
      }
      
      console.log('❌ Login failed for:', loginDto.email, error.message);
      
      // Get current rate limiting status
      const status = this.rateLimiterService.getLoginStatus(loginDto.email);
      
      return {
        success: false,
        message: 'Login failed',
        error: error.message,
        code: 'LOGIN_ERROR',
        remainingAttempts: status.remainingAttempts,
        isBlocked: status.isBlocked,
        timeUntilUnblock: status.timeUntilUnblock,
      };
    }
  }



  @UseGuards(JwtAuthGuard)
  @Post('add_user')
  async addUser(@Body() body: any) {
    try {
      console.log('🔧 Adding user to registered_users table');
      console.log('🔧 Raw request body received:', body);
      
      // Handle case where data might be sent as an array
      let addUserDto: any;
      if (Array.isArray(body)) {
        console.log('⚠️ Received array data, using first element');
        addUserDto = body[0];
      } else {
        addUserDto = body;
      }
      
      console.log('🔧 Processed addUserDto:', addUserDto);
      
      // Validate all input fields using the Validator utility
      try {
        Validator.validateName(addUserDto.name);
        Validator.validateEmail(addUserDto.email);
        Validator.validateRole(addUserDto.role);
        Validator.validateWard(addUserDto.ward);
      } catch (validationError) {
        console.log('❌ Validation failed:', validationError.message);
        return {
          success: false,
          message: 'Validation failed',
          error: validationError.message,
          received: addUserDto
        };
      }
      
      // Check if Supabase is ready
      if (!this.supabaseService.isReady()) {
        console.log('❌ Supabase service not ready');
        return {
          success: false,
          message: 'Database service not available',
          error: 'Supabase not initialized - check environment variables',
        };
      }
      
      // Check if user already exists in registered_users table
      const { data: existingUser, error: checkError } = await this.supabaseService
        .getDatabase()
        .from('registered_users')
        .select('id')
        .eq('email', addUserDto.email)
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
        console.log('❌ User already exists in registered_users table');
        return {
          success: false,
          message: 'User with this email already exists in registered_users table',
        };
      }
      
      // Create new user with only the required fields
      const userData = {
        name: addUserDto.name,
        email: addUserDto.email,
        role: addUserDto.role,
        ward: addUserDto.ward,
      };
      
      console.log('🔧 Creating user in registered_users with data:', { 
        name: userData.name, 
        email: userData.email, 
        role: userData.role, 
        ward: userData.ward,
      });
      
      const { data: newUser, error: createError } = await this.supabaseService
        .getDatabase()
        .from('registered_users')
        .insert([userData])
        .select()
        .single();

      if (createError) {
        console.error('❌ Database error creating user in registered_users:', createError);
        return {
          success: false,
          message: 'Failed to create user in registered_users table',
          error: createError.message,
          details: createError,
        };
      }

      console.log('✅ User added to registered_users successfully:', newUser.id);
      
      return {
        success: true,
        message: 'User added to registered_users successfully',
        user: {
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
          ward: newUser.ward,
          created_at: newUser.created_at,
        }
      };
    } catch (error) {
      console.error('❌ Add user error:', error);
      return {
        success: false,
        message: 'Failed to add user to registered_users table',
        error: error.message,
        stack: error.stack,
      };
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put('update_user')
  async updateUser(@Body() body: any) {
    try {
      // Validate payload basics
      if (!body || typeof body !== 'object') {
        return { success: false, message: 'Invalid request body' };
      }

      const { id, name, role, ward } = body;

      if (!id) {
        return { success: false, message: 'User id is required' };
      }

      // Validate optional fields if provided
      try {
        if (name !== undefined) Validator.validateName(name);
        if (role !== undefined) Validator.validateRole(role);
        if (ward !== undefined) Validator.validateWard(ward);
      } catch (validationError) {
        return {
          success: false,
          message: 'Validation failed',
          error: validationError.message,
        };
      }

      // Check service readiness
      if (!this.supabaseService.isReady()) {
        return {
          success: false,
          message: 'Database service not available',
          error: 'Supabase not initialized - check environment variables',
        };
      }

      // Ensure user exists
      const { data: existingUser, error: fetchError } = await this.supabaseService
        .getDatabase()
        .from('registered_users')
        .select('id')
        .eq('id', id)
        .single();

      if (fetchError) {
        return {
          success: false,
          message: 'Failed to find user',
          error: fetchError.message,
        };
      }

      if (!existingUser) {
        return { success: false, message: 'User not found' };
      }

      // Build updates
      const updates: any = {};
      if (name !== undefined) updates.name = name;
      if (role !== undefined) updates.role = role;
      if (ward !== undefined) updates.ward = ward;

      if (Object.keys(updates).length === 0) {
        return { success: true, message: 'No changes to apply' };
      }

      // Apply update
      const { data: updatedUser, error: updateError } = await this.supabaseService
        .getDatabase()
        .from('registered_users')
        .update(updates)
        .eq('id', id)
        .select('id, name, email, role, ward, created_at')
        .single();

      if (updateError) {
        return {
          success: false,
          message: 'Failed to update user',
          error: updateError.message,
        };
      }

      return {
        success: true,
        message: 'User updated successfully',
        user: updatedUser,
      };
    } catch (error) {
      console.error('❌ Update user error:', error);
      return {
        success: false,
        message: 'Failed to update user in registered_users table',
        error: error.message,
        stack: error.stack,
      };
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('add_user')
  async getRegisteredUsers(@Request() req: any) {
    try {
      console.log('🔧 Fetching all users from registered_users table');
      
      // Check if Supabase is ready
      if (!this.supabaseService.isReady()) {
        console.log('❌ Supabase service not ready');
        return {
          success: false,
          message: 'Database service not available',
          error: 'Supabase not initialized - check environment variables',
        };
      }
      
      // Enforce bishop access and scope by ward
      if (!req?.user || req.user.role !== 'bishop') {
        return {
          success: false,
          message: 'Access denied. Only bishops can view ward users.',
          error: 'FORBIDDEN',
        };
      }

      const ward = req.user.ward;
      const currentUserId = req.user.id;

      const { data: users, error: fetchError } = await this.supabaseService
        .getDatabase()
        .from('registered_users')
        .select('id, name, email, role, ward, created_at')
        .eq('ward', ward)
        .neq('id', currentUserId)
        .order('created_at', { ascending: false });

      if (fetchError) {
        console.error('❌ Database error fetching users:', fetchError);
        return {
          success: false,
          message: 'Failed to fetch users from registered_users table',
          error: fetchError.message,
          details: fetchError,
        };
      }

      console.log('✅ Successfully fetched users from registered_users table');
      
      return {
        success: true,
        message: 'Users fetched successfully',
        count: users.length,
        users: users.map(user => ({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          ward: user.ward,
          created_at: user.created_at,
        }))
      };
    } catch (error) {
      console.error('❌ Get registered users error:', error);
      return {
        success: false,
        message: 'Failed to fetch users from registered_users table',
        error: error.message,
        stack: error.stack,
      };
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('rate-limiter/stats')
  async getRateLimiterStats() {
    try {
      const stats = this.rateLimiterService.getStats();
      const blockedAccounts = this.rateLimiterService.getBlockedAccounts();
      
      return {
        success: true,
        message: 'Rate limiter statistics retrieved successfully',
        stats,
        blockedAccounts
      };
    } catch (error) {
      console.error('❌ Error getting rate limiter stats:', error);
      return {
        success: false,
        message: 'Failed to get rate limiter statistics',
        error: error.message,
      };
    }
  }

  @Post('check-email')
  async checkEmail(@Body() checkEmailDto: CheckEmailDto) {
    try {
      console.log('🔧 Checking email for first-time login:', checkEmailDto.email);
      
      // Validate email
      try {
        Validator.validateEmail(checkEmailDto.email);
      } catch (validationError) {
        console.log('❌ Email validation failed:', validationError.message);
        return {
          success: false,
          message: 'Invalid email format',
          error: validationError.message,
        };
      }
      
      // Check if Supabase is ready
      if (!this.supabaseService.isReady()) {
        console.log('❌ Supabase service not ready');
        return {
          success: false,
          message: 'Database service not available',
          error: 'Supabase not initialized - check environment variables',
        };
      }
      
      // Check if email exists in registered_users table
      const { data: existingUser, error: checkError } = await this.supabaseService
        .getDatabase()
        .from('registered_users')
        .select('id, name, email, role, ward')
        .eq('email', checkEmailDto.email)
        .single();

      if (checkError) {
        if (checkError.code === 'PGRST116') { // No rows returned
          console.log('❌ Email not found in registered_users:', checkEmailDto.email);
          return {
            success: false,
            message: 'Email not found',
            error: 'This email is not registered in our system',
          };
        }
        console.log('❌ Database error checking email:', checkError);
        return {
          success: false,
          message: 'Error checking email',
          error: checkError.message,
        };
      }

      // Check if user already has a password set in verify_user table
      const { data: existingVerification, error: verifyError } = await this.supabaseService
        .getDatabase()
        .from('verify_user')
        .select('id, is_verified')
        .eq('email', checkEmailDto.email)
        .single();

      if (verifyError && verifyError.code !== 'PGRST116') {
        console.log('❌ Error checking verification status:', verifyError);
        return {
          success: false,
          message: 'Error checking verification status',
          error: verifyError.message,
        };
      }

      if (existingVerification && existingVerification.is_verified) {
        console.log('❌ User already has password set:', checkEmailDto.email);
        return {
          success: false,
          message: 'Password already set',
          error: 'This user has already completed first-time login setup',
        };
      }

      console.log('✅ Email verified for first-time login:', checkEmailDto.email);
      
      return {
        success: true,
        message: 'Email verified successfully',
        user: {
          id: existingUser.id,
          name: existingUser.name,
          email: existingUser.email,
          role: existingUser.role,
          ward: existingUser.ward,
        },
        canSetPassword: true,
      };
    } catch (error) {
      console.error('❌ Check email error:', error);
      return {
        success: false,
        message: 'Failed to check email',
        error: error.message,
        stack: error.stack,
      };
    }
  }

  @Post('set-password')
  async setPassword(@Body() setPasswordDto: SetPasswordDto) {
    try {
      console.log('🔧 Setting password for first-time login:', setPasswordDto.email);
      
      // Validate input
      try {
        Validator.validateEmail(setPasswordDto.email);
        Validator.validatePassword(setPasswordDto.password);
      } catch (validationError) {
        console.log('❌ Validation failed:', validationError.message);
        return {
          success: false,
          message: 'Validation failed',
          error: validationError.message,
        };
      }
      
      // Check if Supabase is ready
      if (!this.supabaseService.isReady()) {
        console.log('❌ Supabase service not ready');
        return {
          success: false,
          message: 'Database service not available',
          error: 'Supabase not initialized - check environment variables',
        };
      }
      
      // Check if email exists in registered_users table
      const { data: existingUser, error: checkError } = await this.supabaseService
        .getDatabase()
        .from('registered_users')
        .select('id, name, email, role, ward')
        .eq('email', setPasswordDto.email)
        .single();

      if (checkError) {
        if (checkError.code === 'PGRST116') {
          console.log('❌ Email not found in registered_users:', setPasswordDto.email);
          return {
            success: false,
            message: 'Email not found',
            error: 'This email is not registered in our system',
          };
        }
        console.log('❌ Database error checking email:', checkError);
        return {
          success: false,
          message: 'Error checking email',
          error: checkError.message,
        };
      }

      // Check if user already has a password set
      const { data: existingVerification, error: verifyError } = await this.supabaseService
        .getDatabase()
        .from('verify_user')
        .select('id, is_verified')
        .eq('email', setPasswordDto.email)
        .single();

      if (verifyError && verifyError.code !== 'PGRST116') {
        console.log('❌ Error checking verification status:', verifyError);
        return {
          success: false,
          message: 'Error checking verification status',
          error: verifyError.message,
        };
      }

      if (existingVerification && existingVerification.is_verified) {
        console.log('❌ User already has password set:', setPasswordDto.email);
        return {
          success: false,
          message: 'Password already set',
          error: 'This user has already completed first-time login setup',
        };
      }

      // Hash the password
      const bcrypt = require('bcrypt');
      const saltRounds = 10;
      const hashedPassword = await bcrypt.hash(setPasswordDto.password, saltRounds);

      // Insert or update verification record
      let verificationData;
      if (existingVerification) {
        // Update existing record
        const { data: updatedVerification, error: updateError } = await this.supabaseService
          .getDatabase()
          .from('verify_user')
          .update({
            password: hashedPassword,
            is_verified: true,
            updated_at: new Date().toISOString(),
          })
          .eq('email', setPasswordDto.email)
          .select()
          .single();

        if (updateError) {
          console.error('❌ Database error updating verification:', updateError);
          return {
            success: false,
            message: 'Failed to update password',
            error: updateError.message,
          };
        }
        verificationData = updatedVerification;
      } else {
        // Insert new record
        const { data: newVerification, error: insertError } = await this.supabaseService
          .getDatabase()
          .from('verify_user')
          .insert([{
            user_id: existingUser.id,
            email: setPasswordDto.email,
            password: hashedPassword,
            is_verified: true,
          }])
          .select()
          .single();

        if (insertError) {
          console.error('❌ Database error creating verification:', insertError);
          return {
            success: false,
            message: 'Failed to create password verification',
            error: insertError.message,
          };
        }
        verificationData = newVerification;
      }

      console.log('✅ Password set successfully for first-time login:', setPasswordDto.email);
      
      return {
        success: true,
        message: 'Password set successfully',
        user: {
          id: existingUser.id,
          name: existingUser.name,
          email: existingUser.email,
          role: existingUser.role,
          ward: existingUser.ward,
        },
        verification: {
          id: verificationData.id,
          is_verified: verificationData.is_verified,
          created_at: verificationData.created_at,
          updated_at: verificationData.updated_at,
        },
      };
    } catch (error) {
      console.error('❌ Set password error:', error);
      return {
        success: false,
        message: 'Failed to set password',
        error: error.message,
        stack: error.stack,
      };
    }
  }

  /**
   * Get redirect information based on user role
   * This provides frontend with information about where to redirect users
   */
  private getRedirectInfo(role: string) {
    const redirectMap = {
      'bishop': {
        route: '/bishop-dashboard',
        description: 'Bishop Dashboard',
        permissions: ['view_bishop_dashboard', 'manage_parishes', 'view_reports']
      },
      'priest': {
        route: '/priest-dashboard',
        description: 'Priest Dashboard',
        permissions: ['view_priest_dashboard', 'manage_sacraments', 'view_parish_data']
      },
      'deacon': {
        route: '/deacon-dashboard',
        description: 'Deacon Dashboard',
        permissions: ['view_deacon_dashboard', 'assist_priest', 'view_limited_data']
      },
      'admin': {
        route: '/admin-dashboard',
        description: 'Administrator Dashboard',
        permissions: ['view_admin_dashboard', 'manage_users', 'system_settings']
      },
      'user': {
        route: '/user-dashboard',
        description: 'User Dashboard',
        permissions: ['view_user_dashboard', 'personal_data']
      }
    };

    return redirectMap[role] || {
      route: '/dashboard',
      description: 'Default Dashboard',
      permissions: ['view_dashboard']
    };
  }
}
