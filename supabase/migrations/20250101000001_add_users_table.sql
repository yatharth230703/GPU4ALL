-- Add Users/Profiles Table with Role Management
-- Migration: 20250101000001_add_users_table.sql

-- =====================
-- USERS TABLE (Profiles)
-- =====================
CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  role TEXT NOT NULL CHECK (role IN ('provider', 'consumer')),
  avatar_url TEXT,
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- Ensure unique email
  UNIQUE(email)
);

-- Index for fast lookups
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);

-- RLS Policies
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Users can view their own profile
CREATE POLICY "Users view their own profile"
  ON users
  FOR SELECT
  USING (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "Users update their own profile"
  ON users
  FOR UPDATE
  USING (auth.uid() = id);

-- Users can insert their own profile (on signup)
CREATE POLICY "Users create their own profile"
  ON users
  FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Consumers can view provider profiles (for marketplace)
CREATE POLICY "Consumers view provider profiles"
  ON users
  FOR SELECT
  USING (role = 'provider');

-- =====================
-- UPDATE EXISTING RLS POLICIES
-- =====================

-- Drop and recreate providers policies to check user role
DROP POLICY IF EXISTS "Providers manage their own record" ON providers;
DROP POLICY IF EXISTS "Public can view active providers" ON providers;

-- Only users with 'provider' role can manage provider records
CREATE POLICY "Providers manage their own record"
  ON providers
  FOR ALL
  USING (
    auth.uid() = user_id 
    AND EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role = 'provider'
    )
  );

-- Consumers can view active providers
CREATE POLICY "Consumers view active providers"
  ON providers
  FOR SELECT
  USING (status = 'active');

-- Drop and recreate GPU policies to check user role
DROP POLICY IF EXISTS "Providers manage their own GPUs" ON gpus;
DROP POLICY IF EXISTS "Public can view available GPUs" ON gpus;

-- Only providers can manage their GPUs
CREATE POLICY "Providers manage their own GPUs"
  ON gpus
  FOR ALL
  USING (
    provider_id IN (
      SELECT p.id FROM providers p
      INNER JOIN users u ON p.user_id = u.id
      WHERE u.id = auth.uid() AND u.role = 'provider'
    )
  );

-- All authenticated users can view available GPUs
CREATE POLICY "Users view available GPUs"
  ON gpus
  FOR SELECT
  USING (status = 'available' AND auth.role() = 'authenticated');

-- Drop and recreate booking policies with role checks
DROP POLICY IF EXISTS "Users view their own bookings" ON bookings;
DROP POLICY IF EXISTS "Users create bookings" ON bookings;
DROP POLICY IF EXISTS "Providers view their GPU bookings" ON bookings;

-- Consumers can view their own bookings
CREATE POLICY "Consumers view their own bookings"
  ON bookings
  FOR SELECT
  USING (
    auth.uid() = user_id 
    AND EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role = 'consumer'
    )
  );

-- Only consumers can create bookings
CREATE POLICY "Consumers create bookings"
  ON bookings
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id 
    AND EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role = 'consumer'
    )
  );

-- Providers can view bookings for their GPUs
CREATE POLICY "Providers view their GPU bookings"
  ON bookings
  FOR SELECT
  USING (
    provider_id IN (
      SELECT p.id FROM providers p
      INNER JOIN users u ON p.user_id = u.id
      WHERE u.id = auth.uid() AND u.role = 'provider'
    )
  );

-- Providers can update booking status (e.g., set jupyter_url when ready)
CREATE POLICY "Providers update their GPU bookings"
  ON bookings
  FOR UPDATE
  USING (
    provider_id IN (
      SELECT p.id FROM providers p
      INNER JOIN users u ON p.user_id = u.id
      WHERE u.id = auth.uid() AND u.role = 'provider'
    )
  );

-- =====================
-- TRIGGERS
-- =====================

-- Auto-update updated_at for users table
CREATE TRIGGER users_updated_at 
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- =====================
-- FUNCTION: Auto-create user profile on signup
-- =====================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO users (id, email, full_name, role, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    COALESCE(NEW.raw_user_meta_data->>'role', 'consumer'),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to auto-create profile when user signs up
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- =====================
-- FUNCTION: Auto-create provider record for provider role
-- =====================
CREATE OR REPLACE FUNCTION handle_new_provider()
RETURNS TRIGGER AS $$
BEGIN
  -- If user role is 'provider', create a provider record
  IF NEW.role = 'provider' THEN
    INSERT INTO providers (user_id, status)
    VALUES (NEW.id, 'pending')
    ON CONFLICT (user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to auto-create provider when user profile is created with provider role
CREATE TRIGGER on_provider_user_created
  AFTER INSERT ON users
  FOR EACH ROW EXECUTE FUNCTION handle_new_provider();
