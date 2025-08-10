/*
  # BeeLine Dating App - Initial Database Schema

  This migration creates the complete database schema for the BeeLine dating application,
  including all core tables for user management, matching, messaging, premium features,
  and administrative functions.

  ## 1. New Tables

  ### Core User Management
  - `users` - Main user accounts with authentication data
  - `profiles` - User profile information and preferences
  - `photos` - User photo management with ordering and verification
  - `preferences` - Discovery and matching preferences
  - `devices` - Device registration for push notifications

  ### Matching System
  - `likes` - Right swipes and SuperSwipes
  - `passes` - Left swipes (passes)
  - `matches` - Mutual likes with expiration and status tracking
  - `view_queue` - Pre-computed candidate cards for discovery

  ### Messaging
  - `messages` - Chat messages with media support
  - `message_reads` - Read receipt tracking

  ### Premium Features
  - `super_swipes` - Enhanced like signals with optional notes
  - `spotlight_sessions` - Profile boost campaigns
  - `extend_usage` - Match time extension tracking
  - `backtrack_usage` - Undo swipe tracking
  - `subscriptions` - Premium subscription management
  - `purchases` - One-time purchase tracking

  ### Safety & Moderation
  - `safety_reports` - User reports with categorization
  - `blocks` - User blocking relationships
  - `audit_logs` - Administrative action tracking

  ### Analytics & Experiments
  - `analytics_events` - User behavior tracking
  - `experiments` - A/B testing assignments
  - `feature_flags` - Dynamic configuration management

  ## 2. Security
  - Enable RLS on all tables
  - User-scoped access policies
  - Admin role-based policies for moderation
  - Audit logging for sensitive operations

  ## 3. Indexes
  - Geospatial indexes for location-based matching
  - Composite indexes for performance-critical queries
  - Partial indexes for active records

  ## 4. Functions
  - Custom RPC functions for complex matching logic
  - Trigger functions for maintaining data consistency
*/

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- Create custom types
CREATE TYPE user_gender AS ENUM ('male', 'female', 'non_binary');
CREATE TYPE user_orientation AS ENUM ('straight', 'gay', 'lesbian', 'bisexual', 'pansexual');
CREATE TYPE user_intent AS ENUM ('dating', 'relationship', 'friends', 'networking');
CREATE TYPE match_status AS ENUM ('active', 'expired', 'unmatched', 'reported');
CREATE TYPE report_category AS ENUM ('spam', 'harassment', 'inappropriate_content', 'fake_profile', 'other');
CREATE TYPE report_status AS ENUM ('pending', 'reviewed', 'resolved', 'dismissed');
CREATE TYPE subscription_tier AS ENUM ('free', 'premium', 'premium_plus');
CREATE TYPE subscription_status AS ENUM ('active', 'past_due', 'canceled', 'incomplete');
CREATE TYPE spotlight_status AS ENUM ('pending', 'active', 'completed', 'canceled');

-- Users table (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone text UNIQUE NOT NULL,
  email text UNIQUE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  date_of_birth date NOT NULL,
  gender user_gender NOT NULL,
  orientation user_orientation[] DEFAULT ARRAY['straight'],
  intents user_intent[] DEFAULT ARRAY['dating'],
  is_verified boolean DEFAULT false,
  location geography(POINT),
  last_active_at timestamptz DEFAULT now(),
  incognito_mode boolean DEFAULT false,
  banned_at timestamptz,
  ban_reason text,
  trust_score decimal(3,2) DEFAULT 1.0,
  metadata jsonb DEFAULT '{}'::jsonb
);

-- Profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  bio text,
  height_cm integer,
  education text,
  job_title text,
  company text,
  smoking_habit text CHECK (smoking_habit IN ('never', 'socially', 'regularly')),
  drinking_habit text CHECK (drinking_habit IN ('never', 'socially', 'regularly')),
  badges text[] DEFAULT '{}',
  opening_move_question text,
  is_complete boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Photos table
CREATE TABLE IF NOT EXISTS photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  url text NOT NULL,
  blur_hash text,
  order_index integer NOT NULL DEFAULT 0,
  is_verified_face boolean DEFAULT false,
  is_primary boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, order_index)
);

-- Preferences table
CREATE TABLE IF NOT EXISTS preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  age_min integer DEFAULT 18 CHECK (age_min >= 18),
  age_max integer DEFAULT 35 CHECK (age_max <= 100),
  distance_km integer DEFAULT 50 CHECK (distance_km > 0),
  preferred_genders user_gender[] DEFAULT ARRAY['male', 'female'],
  show_me_in_discovery boolean DEFAULT true,
  global_mode boolean DEFAULT false,
  travel_city text,
  travel_location geography(POINT),
  advanced_filters jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Devices table for push notifications
CREATE TABLE IF NOT EXISTS devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('ios', 'android')),
  push_token text NOT NULL,
  device_id text,
  last_seen_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, device_id)
);

-- Likes table (right swipes)
CREATE TABLE IF NOT EXISTS likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  via text DEFAULT 'swipe' CHECK (via IN ('swipe', 'superswipe')),
  weight decimal(3,2) DEFAULT 1.0,
  UNIQUE(from_user_id, to_user_id)
);

-- Passes table (left swipes)
CREATE TABLE IF NOT EXISTS passes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(from_user_id, to_user_id)
);

-- SuperSwipes table
CREATE TABLE IF NOT EXISTS super_swipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  note text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(from_user_id, to_user_id)
);

-- Matches table
CREATE TABLE IF NOT EXISTS matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_a_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  expires_at timestamptz,
  status match_status DEFAULT 'active',
  opened_by uuid REFERENCES users(id),
  female_first_message_required boolean DEFAULT true,
  first_message_sent_at timestamptz,
  last_message_at timestamptz,
  metadata jsonb DEFAULT '{}'::jsonb,
  UNIQUE(user_a_id, user_b_id),
  CHECK (user_a_id < user_b_id) -- Ensure consistent ordering
);

-- Messages table
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  from_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body text,
  media_url text,
  media_type text CHECK (media_type IN ('image', 'video', 'audio')),
  created_at timestamptz DEFAULT now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  metadata jsonb DEFAULT '{}'::jsonb
);

-- Message reads table
CREATE TABLE IF NOT EXISTS message_reads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  read_at timestamptz DEFAULT now(),
  UNIQUE(message_id, user_id)
);

-- Spotlight sessions table
CREATE TABLE IF NOT EXISTS spotlight_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status spotlight_status DEFAULT 'pending',
  region text,
  boost_multiplier decimal(3,2) DEFAULT 3.0,
  created_at timestamptz DEFAULT now()
);

-- Extend usage tracking
CREATE TABLE IF NOT EXISTS extend_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  minutes_added integer DEFAULT 1440, -- 24 hours default
  created_at timestamptz DEFAULT now()
);

-- Backtrack usage tracking
CREATE TABLE IF NOT EXISTS backtrack_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  restored_card_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);

-- View queue for pre-computed discovery cards
CREATE TABLE IF NOT EXISTS view_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  candidate_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score decimal(5,3) NOT NULL,
  reason_data jsonb DEFAULT '{}'::jsonb,
  surfaced_at timestamptz,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, candidate_user_id)
);

-- Safety reports
CREATE TABLE IF NOT EXISTS safety_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_id uuid REFERENCES matches(id) ON DELETE SET NULL,
  message_id uuid REFERENCES messages(id) ON DELETE SET NULL,
  category report_category NOT NULL,
  description text,
  status report_status DEFAULT 'pending',
  reviewed_by uuid REFERENCES users(id),
  reviewed_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- Blocks table
CREATE TABLE IF NOT EXISTS blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(blocker_id, blocked_id)
);

-- Subscriptions table
CREATE TABLE IF NOT EXISTS subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tier subscription_tier DEFAULT 'free',
  provider text DEFAULT 'stripe',
  stripe_customer_id text,
  stripe_subscription_id text,
  status subscription_status DEFAULT 'active',
  current_period_start timestamptz,
  current_period_end timestamptz,
  features jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Purchases table for one-time items
CREATE TABLE IF NOT EXISTS purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sku text NOT NULL,
  quantity integer DEFAULT 1,
  amount_cents integer NOT NULL,
  currency text DEFAULT 'USD',
  stripe_payment_intent_id text,
  status text DEFAULT 'completed',
  provider_data jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- Analytics events
CREATE TABLE IF NOT EXISTS analytics_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  event_name text NOT NULL,
  properties jsonb DEFAULT '{}'::jsonb,
  session_id text,
  created_at timestamptz DEFAULT now()
);

-- A/B testing experiments
CREATE TABLE IF NOT EXISTS experiments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  experiment_key text NOT NULL,
  variant text NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_at timestamptz DEFAULT now(),
  UNIQUE(experiment_key, user_id)
);

-- Feature flags for dynamic configuration
CREATE TABLE IF NOT EXISTS feature_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  value jsonb NOT NULL,
  description text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Audit logs for administrative actions
CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_location ON users USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_users_last_active ON users (last_active_at DESC);
CREATE INDEX IF NOT EXISTS idx_users_gender ON users (gender);

CREATE INDEX IF NOT EXISTS idx_likes_from_user ON likes (from_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_likes_to_user ON likes (to_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_likes_via ON likes (via, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_passes_from_user ON passes (from_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_matches_user_a ON matches (user_a_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_matches_user_b ON matches (user_b_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_matches_expires_at ON matches (expires_at) WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_messages_match ON messages (match_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_from_user ON messages (from_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_view_queue_user ON view_queue (user_id, score DESC, created_at);
CREATE INDEX IF NOT EXISTS idx_view_queue_surfaced ON view_queue (surfaced_at) WHERE surfaced_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_safety_reports_target ON safety_reports (target_user_id, status);
CREATE INDEX IF NOT EXISTS idx_safety_reports_status ON safety_reports (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_events_user ON analytics_events (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_name ON analytics_events (event_name, created_at DESC);

-- Enable Row Level Security
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE super_swipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE spotlight_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE extend_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE backtrack_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE view_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE safety_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE experiments ENABLE ROW LEVEL SECURITY;
ALTER TABLE feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for users
CREATE POLICY "Users can read own profile" ON users
  FOR SELECT TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON users
  FOR UPDATE TO authenticated
  USING (auth.uid() = id);

-- RLS Policies for profiles
CREATE POLICY "Users can read own profile" ON profiles
  FOR ALL TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can read other profiles for discovery" ON profiles
  FOR SELECT TO authenticated
  USING (true); -- Discovery logic handled by application

-- RLS Policies for photos
CREATE POLICY "Users can manage own photos" ON photos
  FOR ALL TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view other photos for discovery" ON photos
  FOR SELECT TO authenticated
  USING (true); -- Discovery logic handled by application

-- RLS Policies for preferences
CREATE POLICY "Users can manage own preferences" ON preferences
  FOR ALL TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for devices
CREATE POLICY "Users can manage own devices" ON devices
  FOR ALL TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for likes
CREATE POLICY "Users can read own likes" ON likes
  FOR SELECT TO authenticated
  USING (auth.uid() = from_user_id OR auth.uid() = to_user_id);

CREATE POLICY "Users can create likes" ON likes
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = from_user_id);

-- RLS Policies for passes
CREATE POLICY "Users can read own passes" ON passes
  FOR SELECT TO authenticated
  USING (auth.uid() = from_user_id);

CREATE POLICY "Users can create passes" ON passes
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = from_user_id);

-- RLS Policies for super_swipes
CREATE POLICY "Users can read own super swipes" ON super_swipes
  FOR SELECT TO authenticated
  USING (auth.uid() = from_user_id OR auth.uid() = to_user_id);

CREATE POLICY "Users can create super swipes" ON super_swipes
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = from_user_id);

-- RLS Policies for matches
CREATE POLICY "Users can read own matches" ON matches
  FOR SELECT TO authenticated
  USING (auth.uid() = user_a_id OR auth.uid() = user_b_id);

CREATE POLICY "Users can update own matches" ON matches
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_a_id OR auth.uid() = user_b_id);

-- RLS Policies for messages
CREATE POLICY "Users can read match messages" ON messages
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM matches 
      WHERE matches.id = messages.match_id 
      AND (matches.user_a_id = auth.uid() OR matches.user_b_id = auth.uid())
    )
  );

CREATE POLICY "Users can send messages" ON messages
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = from_user_id);

CREATE POLICY "Users can update own messages" ON messages
  FOR UPDATE TO authenticated
  USING (auth.uid() = from_user_id);

-- RLS Policies for message_reads
CREATE POLICY "Users can manage message reads" ON message_reads
  FOR ALL TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for premium features
CREATE POLICY "Users can read own spotlight sessions" ON spotlight_sessions
  FOR ALL TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can read own extend usage" ON extend_usage
  FOR ALL TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can read own backtrack usage" ON backtrack_usage
  FOR ALL TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for view_queue
CREATE POLICY "Users can read own view queue" ON view_queue
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for safety
CREATE POLICY "Users can create reports" ON safety_reports
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "Users can read own reports" ON safety_reports
  FOR SELECT TO authenticated
  USING (auth.uid() = reporter_id);

CREATE POLICY "Users can manage own blocks" ON blocks
  FOR ALL TO authenticated
  USING (auth.uid() = blocker_id);

-- RLS Policies for subscriptions
CREATE POLICY "Users can read own subscription" ON subscriptions
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for purchases
CREATE POLICY "Users can read own purchases" ON purchases
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for analytics
CREATE POLICY "Users can read own analytics" ON analytics_events
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "System can insert analytics" ON analytics_events
  FOR INSERT TO authenticated
  WITH CHECK (true);

-- RLS Policies for experiments
CREATE POLICY "Users can read own experiments" ON experiments
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for feature flags
CREATE POLICY "Anyone can read active feature flags" ON feature_flags
  FOR SELECT TO authenticated
  USING (is_active = true);

-- Admin policies (requires admin role)
CREATE POLICY "Admins can read all data" ON safety_reports
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.metadata->>'role' = 'admin'
    )
  );

CREATE POLICY "Admins can update reports" ON safety_reports
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.metadata->>'role' IN ('admin', 'moderator')
    )
  );

-- Insert default feature flags
INSERT INTO feature_flags (key, value, description) VALUES
  ('FIRST_MESSAGE_WINDOW_HOURS', '168', 'Hours before first message expires'),
  ('REPLY_WINDOW_HOURS', '168', 'Hours before reply expires'),
  ('EXTEND_HOURS', '24', 'Hours added when extending a match'),
  ('W1_PROXIMITY', '0.35', 'Weight for distance scoring'),
  ('W2_ACTIVITY', '0.25', 'Weight for activity recency'),
  ('W3_AFFINITY', '0.2', 'Weight for collaborative filtering'),
  ('W4_TRUST', '0.15', 'Weight for trust score'),
  ('W5_BOOSTS', '0.1', 'Weight for premium boosts'),
  ('W6_DIVERSITY', '0.05', 'Weight for diversity damping'),
  ('SUPERSWIPE_BOOST_MULTIPLIER', '5.0', 'Score multiplier for SuperSwipes'),
  ('SPOTLIGHT_BOOST_MULTIPLIER', '3.0', 'Score multiplier during Spotlight'),
  ('MAX_DAILY_LIKES', '100', 'Maximum likes per day for free users'),
  ('MAX_DAILY_SUPERLIKES_FREE', '1', 'Maximum SuperSwipes per day for free users'),
  ('DISCOVERY_CARD_POOL_SIZE', '50', 'Number of cards to pre-generate per user')
ON CONFLICT (key) DO NOTHING;

-- Create functions for common operations

-- Function to calculate age from date of birth
CREATE OR REPLACE FUNCTION calculate_age(birth_date date)
RETURNS integer AS $$
BEGIN
  RETURN EXTRACT(YEAR FROM AGE(birth_date));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to calculate distance between two points
CREATE OR REPLACE FUNCTION calculate_distance_km(point1 geography, point2 geography)
RETURNS numeric AS $$
BEGIN
  RETURN ST_Distance(point1, point2) / 1000; -- Convert meters to kilometers
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to create a match when mutual like exists
CREATE OR REPLACE FUNCTION create_match_if_mutual()
RETURNS trigger AS $$
DECLARE
  mutual_like_exists boolean;
  match_id uuid;
  expires_at_time timestamptz;
  female_first_required boolean;
BEGIN
  -- Check if there's a mutual like
  SELECT EXISTS(
    SELECT 1 FROM likes 
    WHERE from_user_id = NEW.to_user_id 
    AND to_user_id = NEW.from_user_id
  ) INTO mutual_like_exists;

  IF mutual_like_exists THEN
    -- Determine if female-first messaging is required
    SELECT 
      CASE 
        WHEN ua.gender = 'female' OR ub.gender = 'female' THEN true
        ELSE false
      END
    INTO female_first_required
    FROM users ua, users ub
    WHERE ua.id = NEW.from_user_id AND ub.id = NEW.to_user_id;

    -- Set expiration time
    expires_at_time := now() + interval '168 hours'; -- Default from feature flags

    -- Create match (ensure consistent user ordering)
    INSERT INTO matches (
      user_a_id, 
      user_b_id, 
      expires_at, 
      female_first_message_required,
      created_at
    ) VALUES (
      LEAST(NEW.from_user_id, NEW.to_user_id),
      GREATEST(NEW.from_user_id, NEW.to_user_id),
      expires_at_time,
      female_first_required,
      now()
    ) ON CONFLICT (user_a_id, user_b_id) DO NOTHING
    RETURNING id INTO match_id;

    -- Log analytics event
    INSERT INTO analytics_events (user_id, event_name, properties) VALUES
      (NEW.from_user_id, 'match_created', jsonb_build_object('match_id', match_id, 'to_user_id', NEW.to_user_id)),
      (NEW.to_user_id, 'match_created', jsonb_build_object('match_id', match_id, 'from_user_id', NEW.from_user_id));
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for automatic match creation
CREATE TRIGGER trigger_create_match_on_mutual_like
  AFTER INSERT ON likes
  FOR EACH ROW
  EXECUTE FUNCTION create_match_if_mutual();

-- Function to update last_active_at
CREATE OR REPLACE FUNCTION update_last_active()
RETURNS trigger AS $$
BEGIN
  UPDATE users SET last_active_at = now() WHERE id = NEW.user_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers to update last_active_at
CREATE TRIGGER trigger_update_last_active_on_like
  AFTER INSERT ON likes
  FOR EACH ROW
  EXECUTE FUNCTION update_last_active();

CREATE TRIGGER trigger_update_last_active_on_message
  AFTER INSERT ON messages
  FOR EACH ROW
  EXECUTE FUNCTION update_last_active();

-- Function to expire old matches
CREATE OR REPLACE FUNCTION expire_old_matches()
RETURNS void AS $$
BEGIN
  UPDATE matches 
  SET status = 'expired'
  WHERE status = 'active' 
  AND expires_at < now();
END;
$$ LANGUAGE plpgsql;