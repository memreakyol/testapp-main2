// lib/users.ts
import { supabase } from './supabase';

export async function userExistsByPhone(e164: string): Promise<{ exists: boolean; error?: string }> {
  const { data, error } = await supabase.rpc('is_phone_registered', { p_e164: e164 });
  if (error) return { exists: false, error: error.message };
  return { exists: !!data };
}
