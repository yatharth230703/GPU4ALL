import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { config } from './env.js';
import type { Database } from '../types/database.js';

/**
 * Supabase client instance using service role key
 * This client bypasses Row-Level Security (RLS) policies
 * Use with caution - only for server-side operations
 */
export const supabase: SupabaseClient<Database> = createClient<Database>(
  config.SUPABASE_URL,
  config.SUPABASE_SERVICE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);

/**
 * Creates a user-scoped Supabase client for operations that should respect RLS
 * @param accessToken - JWT token from authenticated user
 * @returns Supabase client with user context
 */
export function createUserClient(accessToken: string): SupabaseClient<Database> {
  return createClient<Database>(
    config.SUPABASE_URL,
    config.SUPABASE_SERVICE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      },
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      }
    }
  );
}
