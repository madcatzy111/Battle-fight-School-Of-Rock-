import type { User } from '@supabase/supabase-js';
import { getSupabase } from '../../lib/supabase';

export type CharacterSummary = {
  id: string;
  character_name: string;
  institution: string | null;
  level: number;
  experience: number;
};

export async function listCharacters(user: User): Promise<CharacterSummary[]> {
  const { data, error } = await getSupabase()
    .from('characters')
    .select('id,character_name,institution,level,experience')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })
    .limit(5);
  if (error) throw error;
  return (data ?? []) as CharacterSummary[];
}
