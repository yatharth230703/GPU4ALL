-- GPU4ALL Initial Schema
-- Migration: 20250101000000_initial_schema.sql

-- =====================
-- PROVIDERS TABLE
-- =====================
CREATE TABLE providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tunnel_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'offline')),
  last_heartbeat_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Ensure one provider per user
  UNIQUE(user_id)
);

-- Index for fast lookups
CREATE INDEX idx_providers_user_id ON providers(user_id);
CREATE INDEX idx_providers_status ON providers(status);

-- RLS Policies
ALTER TABLE providers ENABLE ROW LEVEL SECURITY;

-- Providers can only see/edit their own record
CREATE POLICY "Providers manage their own record"
  ON providers
  FOR ALL
  USING (auth.uid() = user_id);

-- Consumers can view active providers (for marketplace)
CREATE POLICY "Public can view active providers"
  ON providers
  FOR SELECT
  USING (status = 'active');

-- =====================
-- GPUS TABLE
-- =====================
CREATE TABLE gpus (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  model TEXT NOT NULL,
  vram_gb INTEGER NOT NULL CHECK (vram_gb > 0),
  cuda_cores INTEGER,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'in-use', 'down')),
  price_per_hour NUMERIC(10,2) NOT NULL CHECK (price_per_hour > 0),
  reliability_score NUMERIC(5,2) DEFAULT 100.0 CHECK (reliability_score >= 0 AND reliability_score <= 100),
  total_sessions INTEGER DEFAULT 0,
  successful_sessions INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_gpus_provider_id ON gpus(provider_id);
CREATE INDEX idx_gpus_status ON gpus(status);
CREATE INDEX idx_gpus_price ON gpus(price_per_hour);

-- RLS Policies
ALTER TABLE gpus ENABLE ROW LEVEL SECURITY;

-- Providers manage their own GPUs
CREATE POLICY "Providers manage their own GPUs"
  ON gpus
  FOR ALL
  USING (provider_id IN (
    SELECT id FROM providers WHERE user_id = auth.uid()
  ));

-- Consumers can view available GPUs
CREATE POLICY "Public can view available GPUs"
  ON gpus
  FOR SELECT
  USING (status = 'available');

-- =====================
-- BOOKINGS TABLE
-- =====================
CREATE TABLE bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  gpu_id UUID NOT NULL REFERENCES gpus(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  
  -- Booking details
  hours INTEGER NOT NULL CHECK (hours > 0 AND hours <= 24),
  amount NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'active', 'completed', 'failed', 'cancelled')),
  
  -- Payment tracking
  payment_id TEXT,
  payment_provider TEXT CHECK (payment_provider IN ('stripe', 'razorpay')),
  
  -- Session details
  jupyter_url TEXT,
  kernel_connection_file JSONB,
  start_time TIMESTAMPTZ,
  end_time TIMESTAMPTZ,
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- Constraints
  CHECK (end_time IS NULL OR end_time > start_time)
);

-- Indexes
CREATE INDEX idx_bookings_user_id ON bookings(user_id);
CREATE INDEX idx_bookings_gpu_id ON bookings(gpu_id);
CREATE INDEX idx_bookings_provider_id ON bookings(provider_id);
CREATE INDEX idx_bookings_status ON bookings(status);
CREATE INDEX idx_bookings_created_at ON bookings(created_at DESC);

-- RLS Policies
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

-- Users can view their own bookings
CREATE POLICY "Users view their own bookings"
  ON bookings
  FOR SELECT
  USING (auth.uid() = user_id);

-- Users can create bookings
CREATE POLICY "Users create bookings"
  ON bookings
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Providers can view bookings for their GPUs
CREATE POLICY "Providers view their GPU bookings"
  ON bookings
  FOR SELECT
  USING (provider_id IN (
    SELECT id FROM providers WHERE user_id = auth.uid()
  ));

-- System (service role) can update any booking
-- This is for webhook handlers
CREATE POLICY "Service role updates bookings"
  ON bookings
  FOR UPDATE
  USING (true);

-- =====================
-- FUNCTIONS & TRIGGERS
-- =====================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to all tables
CREATE TRIGGER providers_updated_at 
  BEFORE UPDATE ON providers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER gpus_updated_at 
  BEFORE UPDATE ON gpus
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER bookings_updated_at 
  BEFORE UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Function to update GPU status when booking changes
CREATE OR REPLACE FUNCTION update_gpu_status_on_booking()
RETURNS TRIGGER AS $$
BEGIN
  -- When booking becomes active, mark GPU as in-use
  IF NEW.status = 'active' AND (OLD.status IS NULL OR OLD.status != 'active') THEN
    UPDATE gpus SET status = 'in-use' WHERE id = NEW.gpu_id;
  END IF;
  
  -- When booking completes/fails/cancelled, mark GPU as available
  IF NEW.status IN ('completed', 'failed', 'cancelled') 
     AND (OLD.status IS NULL OR OLD.status NOT IN ('completed', 'failed', 'cancelled')) THEN
    UPDATE gpus SET status = 'available' WHERE id = NEW.gpu_id;
    
    -- Update session counters
    IF NEW.status = 'completed' THEN
      UPDATE gpus 
      SET total_sessions = total_sessions + 1,
          successful_sessions = successful_sessions + 1
      WHERE id = NEW.gpu_id;
    ELSIF NEW.status = 'failed' THEN
      UPDATE gpus 
      SET total_sessions = total_sessions + 1 
      WHERE id = NEW.gpu_id;
    END IF;
    
    -- Recalculate reliability score (simple: success rate * 100)
    UPDATE gpus 
    SET reliability_score = CASE 
      WHEN total_sessions > 0 THEN 
        (successful_sessions::NUMERIC / total_sessions::NUMERIC) * 100
      ELSE 100.0
    END
    WHERE id = NEW.gpu_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER booking_status_changes 
  AFTER INSERT OR UPDATE OF status ON bookings
  FOR EACH ROW EXECUTE FUNCTION update_gpu_status_on_booking();
