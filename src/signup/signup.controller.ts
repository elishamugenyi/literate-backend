import { Controller, Post, Body, HttpException, HttpStatus } from '@nestjs/common';
import { SupabaseService } from '../common/supabase.service';
import { Validator } from '../common/validator';

export class SignupDto {
  name: string;
  email: string;
  phoneNumber: string;
  password: string;
}

@Controller('signup')
export class SignupController {
  constructor(
    private readonly supabaseService: SupabaseService,
  ) {}

  @Post()
  async signup(@Body() signupDto: SignupDto) {
    try {
      console.log('🔧 User signup attempt for:', signupDto.email);
      console.log('🔧 Raw request body received:', signupDto);
      
      // Handle case where data might be sent as an array
      let signupData: any;
      if (Array.isArray(signupDto)) {
        console.log('⚠️ Received array data, using first element');
        signupData = signupDto[0];
      } else {
        signupData = signupDto;
      }
      
      console.log('🔧 Processed signup data:', signupData);
      
      // Validate all input fields using the Validator utility
      try {
        Validator.validateName(signupData.name);
        Validator.validateEmail(signupData.email);
        Validator.validatePhone(signupData.phoneNumber);
        Validator.validatePassword(signupData.password);
      } catch (validationError) {
        console.log('❌ Validation failed:', validationError.message);
        return {
          success: false,
          message: 'Validation failed',
          error: validationError.message,
          received: signupData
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
        .eq('email', signupData.email)
        .single();

      if (checkError) {
        if (checkError.code === 'PGRST116') { // No rows returned
          console.log('❌ Email not found in registered_users:', signupData.email);
          return {
            success: false,
            message: 'Email not authorized',
            error: 'This email is not authorized for signup. Please contact your administrator.',
          };
        }
        console.log('❌ Database error checking email:', checkError);
        return {
          success: false,
          message: 'Error checking email authorization',
          error: checkError.message,
        };
      }

      // Check if user already has a password set in verify_user table
      const { data: existingVerification, error: verifyError } = await this.supabaseService
        .getDatabase()
        .from('verify_user')
        .select('id, is_verified')
        .eq('email', signupData.email)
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
        console.log('❌ User already has password set:', signupData.email);
        return {
          success: false,
          message: 'Account already exists',
          error: 'This user has already completed signup and can login directly.',
        };
      }

      // Hash the password
      const bcrypt = require('bcrypt');
      const saltRounds = 10;
      const hashedPassword = await bcrypt.hash(signupData.password, saltRounds);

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
          .eq('email', signupData.email)
          .select()
          .single();

        if (updateError) {
          console.error('❌ Database error updating verification:', updateError);
          return {
            success: false,
            message: 'Failed to update signup verification',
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
            email: signupData.email,
            password: hashedPassword,
            is_verified: true,
          }])
          .select()
          .single();

        if (insertError) {
          console.error('❌ Database error creating verification:', insertError);
          return {
            success: false,
            message: 'Failed to create signup verification',
            error: insertError.message,
          };
        }
        verificationData = newVerification;
      }

      console.log('✅ Signup completed successfully for:', signupData.email);
      
      return {
        success: true,
        message: 'Signup completed successfully',
        user: {
          id: existingUser.id,
          name: existingUser.name,
          email: existingUser.email,
          role: existingUser.role,
          ward: existingUser.ward,
          phoneNumber: signupData.phoneNumber,
        },
        verification: {
          id: verificationData.id,
          is_verified: verificationData.is_verified,
          created_at: verificationData.created_at,
          updated_at: verificationData.updated_at,
        },
        nextStep: 'You can now login with your email and password',
      };
    } catch (error) {
      console.error('❌ Signup error:', error);
      return {
        success: false,
        message: 'Failed to complete signup',
        error: error.message,
        stack: error.stack,
      };
    }
  }
}
