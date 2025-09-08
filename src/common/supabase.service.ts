import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class SupabaseService implements OnModuleInit {
  private supabase: SupabaseClient;
  private isInitialized = false;

  constructor(private configService: ConfigService) {}

  onModuleInit() {
    try {
      const supabaseUrl = this.configService.get<string>('SUPABASE_URL');
      const supabaseKey = this.configService.get<string>('SUPABASE_ANON_KEY');

      console.log('🔧 Supabase Service - Environment check:');
      console.log('  SUPABASE_URL:', supabaseUrl ? '✅ Found' : '❌ Missing');
      console.log('  SUPABASE_ANON_KEY:', supabaseKey ? '✅ Found' : '❌ Missing');

      if (!supabaseUrl || !supabaseKey) {
        console.log('⚠️  Supabase credentials missing - service will not initialize');
        this.isInitialized = false;
        return;
      }

      console.log('🔧 Creating Supabase client...');
      this.supabase = createClient(supabaseUrl, supabaseKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: false,
          detectSessionInUrl: false,
        },
      });

      // Test the connection
      console.log('🔧 Testing Supabase connection...');
      
      this.isInitialized = true;
      console.log('✅ Supabase client initialized successfully');
      console.log('🔧 Client object:', typeof this.supabase);
      console.log('🔧 Database method:', typeof this.supabase.from);
    } catch (error) {
      console.error('❌ Error initializing Supabase:', error);
      this.isInitialized = false;
    }
  }

  getClient(): SupabaseClient {
    if (!this.isInitialized || !this.supabase) {
      throw new Error('Supabase client not initialized - check environment variables');
    }
    return this.supabase;
  }

  // Utility method to get database client - return the full client, not just from method
  getDatabase() {
    if (!this.isInitialized) {
      throw new Error('Supabase not initialized - cannot access database');
    }
    if (!this.supabase || !this.supabase.from) {
      throw new Error('Supabase client is corrupted or not properly initialized');
    }
    return this.supabase;
  }

  // Utility method to get storage client
  getStorage() {
    if (!this.isInitialized) {
      throw new Error('Supabase not initialized - cannot access storage');
    }
    return this.getClient().storage;
  }

  // Utility method to get realtime client
  getRealtime() {
    if (!this.isInitialized) {
      throw new Error('Supabase not initialized - cannot access realtime');
    }
    return this.getClient().realtime;
  }

  // Check if service is ready
  isReady(): boolean {
    return this.isInitialized && !!this.supabase && !!this.supabase.from;
  }

  // Test database connection
  async testConnection() {
    try {
      if (!this.isReady()) {
        return { success: false, error: 'Service not ready' };
      }
      
      const { data, error } = await this.supabase.from('registered_users').select('count').limit(1);
      
      if (error) {
        return { success: false, error: error.message };
      }
      
      return { success: true, message: 'Database connection successful' };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
}
