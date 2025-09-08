import { Module } from '@nestjs/common';
import { SignupController } from './signup.controller';
import { SupabaseService } from '../common/supabase.service';

@Module({
  controllers: [SignupController],
  providers: [SupabaseService],
  exports: [SupabaseService],
})
export class SignupModule {}
