// lib/countries.ts
import { supabase } from './supabase';

export type Country = {
  id: number;
  name: string;
  code: string;       // ISO2
  phone_code: string; // +90, +1-868 vs.
  flag: string | null;
};

export async function getCountries(): Promise<Country[]> {
  console.log('Fetching countries from Supabase...');
  const { data, error } = await supabase
    .from('countries')
    .select('id,name,code,phone_code,flag')
    .order('name', { ascending: true });
    console.log('Countries data:', data, 'Error:', error);
  if (error) {
    console.error('Error fetching countries:', error);
    return [];
  }
  return data ?? [];
}
