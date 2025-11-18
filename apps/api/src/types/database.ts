/**
 * Database type definitions matching Supabase schema
 * These types represent the structure of tables in the database
 */

export interface Database {
  public: {
    Tables: {
      users: {
        Row: User;
        Insert: Omit<User, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<User, 'id' | 'created_at' | 'updated_at'>>;
      };
      providers: {
        Row: Provider;
        Insert: Omit<Provider, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Provider, 'id' | 'created_at' | 'updated_at'>>;
      };
      gpus: {
        Row: GPU;
        Insert: Omit<GPU, 'id' | 'created_at' | 'updated_at' | 'reliability_score'>;
        Update: Partial<Omit<GPU, 'id' | 'created_at' | 'updated_at'>>;
      };
      bookings: {
        Row: Booking;
        Insert: Omit<Booking, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Booking, 'id' | 'created_at' | 'updated_at'>>;
      };
    };
  };
}

export interface User {
  id: string;
  email: string;
  role: 'provider' | 'consumer';
  full_name?: string;
  avatar_url?: string;
  phone?: string;
  created_at: string;
  updated_at: string;
}

export interface Provider {
  id: string;
  user_id: string;
  tunnel_url?: string;
  status: 'pending' | 'active' | 'offline';
  last_heartbeat_at?: string;
  created_at: string;
  updated_at: string;
}

export interface GPU {
  id: string;
  provider_id: string;
  model: string;
  vram_gb: number;
  cuda_cores?: number;
  status: 'available' | 'in-use' | 'down';
  price_per_hour: number;
  reliability_score: number;
  created_at: string;
  updated_at: string;
}

export interface Booking {
  id: string;
  user_id: string;
  gpu_id: string;
  provider_id: string;
  hours: number;
  amount: number;
  status: 'pending' | 'paid' | 'active' | 'completed' | 'failed' | 'cancelled';
  payment_id?: string;
  payment_provider?: string;
  jupyter_url?: string;
  start_time?: string;
  end_time?: string;
  created_at: string;
  updated_at: string;
}

// Type aliases for convenience
export type UserRole = User['role'];
export type ProviderStatus = Provider['status'];
export type GPUStatus = GPU['status'];
export type BookingStatus = Booking['status'];
