import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

// Database types (simplified for initial implementation)
export interface User {
  id: string;
  phone: string;
  email?: string;
  created_at: string;
  date_of_birth: string;
  gender: 'male' | 'female' | 'non_binary';
  orientation: string[];
  intents: string[];
  is_verified: boolean;
  location?: any;
  last_active_at: string;
  incognito_mode: boolean;
  banned_at?: string;
  trust_score: number;
  metadata: any;
}

export interface Profile {
  id: string;
  user_id: string;
  display_name: string;
  bio?: string;
  height_cm?: number;
  education?: string;
  job_title?: string;
  company?: string;
  smoking_habit?: string;
  drinking_habit?: string;
  badges: string[];
  opening_move_question?: string;
  is_complete: boolean;
}

export interface Photo {
  id: string;
  user_id: string;
  url: string;
  blur_hash?: string;
  order_index: number;
  is_verified_face: boolean;
  is_primary: boolean;
}

export interface Match {
  id: string;
  user_a_id: string;
  user_b_id: string;
  created_at: string;
  expires_at?: string;
  status: 'active' | 'expired' | 'unmatched' | 'reported';
  opened_by?: string;
  female_first_message_required: boolean;
  first_message_sent_at?: string;
  last_message_at?: string;
}

export interface Message {
  id: string;
  match_id: string;
  from_user_id: string;
  body?: string;
  media_url?: string;
  media_type?: string;
  created_at: string;
}

export interface DiscoveryCard {
  user_id: string;
  display_name: string;
  age: number;
  distance_km: number;
  photos: Photo[];
  badges: string[];
  bio?: string;
  opening_move_badge?: boolean;
}