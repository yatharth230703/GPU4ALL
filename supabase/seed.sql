-- GPU4ALL Development Seed Data
-- This file populates test data for local development

-- Note: This assumes you have test users created in auth.users
-- You can create test users through Supabase Studio or auth signup

-- Insert test user profiles
INSERT INTO users (id, email, full_name, role)
VALUES 
  ('00000000-0000-0000-0000-000000000001'::uuid, 'provider1@example.com', 'Provider One', 'provider'),
  ('00000000-0000-0000-0000-000000000002'::uuid, 'provider2@example.com', 'Provider Two', 'provider'),
  ('00000000-0000-0000-0000-000000000003'::uuid, 'provider3@example.com', 'Provider Three', 'provider'),
  ('00000000-0000-0000-0000-000000000004'::uuid, 'consumer1@example.com', 'Consumer One', 'consumer')
ON CONFLICT (id) DO NOTHING;

-- Insert test providers (will be auto-created by trigger, but adding manually for seed)
INSERT INTO providers (user_id, tunnel_url, status, last_heartbeat_at)
VALUES 
  ('00000000-0000-0000-0000-000000000001'::uuid, 'https://provider1.tunnel.example.com', 'active', NOW()),
  ('00000000-0000-0000-0000-000000000002'::uuid, 'https://provider2.tunnel.example.com', 'active', NOW()),
  ('00000000-0000-0000-0000-000000000003'::uuid, NULL, 'pending', NULL)
ON CONFLICT (user_id) DO NOTHING;

-- Insert test GPUs
INSERT INTO gpus (provider_id, model, vram_gb, cuda_cores, status, price_per_hour, reliability_score)
SELECT 
  p.id,
  'NVIDIA RTX 4090',
  24,
  16384,
  'available',
  5.00,
  98.5
FROM providers p
WHERE p.status = 'active'
LIMIT 1;

INSERT INTO gpus (provider_id, model, vram_gb, cuda_cores, status, price_per_hour, reliability_score)
SELECT 
  p.id,
  'NVIDIA A100',
  40,
  6912,
  'available',
  8.50,
  99.2
FROM providers p
WHERE p.status = 'active'
OFFSET 1 LIMIT 1;

INSERT INTO gpus (provider_id, model, vram_gb, cuda_cores, status, price_per_hour, reliability_score)
SELECT 
  p.id,
  'NVIDIA RTX 3090',
  24,
  10496,
  'available',
  3.50,
  95.0
FROM providers p
WHERE p.status = 'active'
LIMIT 1;

-- Insert test bookings (replace user_id with actual test consumer user IDs)
INSERT INTO bookings (user_id, gpu_id, provider_id, hours, amount, status, payment_id, payment_provider)
SELECT 
  '00000000-0000-0000-0000-000000000004'::uuid,
  g.id,
  g.provider_id,
  2,
  10.00,
  'completed',
  'test_payment_123',
  'stripe'
FROM gpus g
LIMIT 1
ON CONFLICT DO NOTHING;

-- Add a pending booking
INSERT INTO bookings (user_id, gpu_id, provider_id, hours, amount, status)
SELECT 
  '00000000-0000-0000-0000-000000000004'::uuid,
  g.id,
  g.provider_id,
  4,
  20.00,
  'pending'
FROM gpus g
OFFSET 1 LIMIT 1
ON CONFLICT DO NOTHING;
