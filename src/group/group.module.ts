import { Module } from '@nestjs/common';
import { GroupController } from './group.controller';
import { GroupService } from './group.service';
import { SupabaseService } from '../common/supabase.service';

@Module({
  controllers: [GroupController],
  providers: [GroupService, SupabaseService],
  exports: [GroupService],
})
export class GroupModule {}
