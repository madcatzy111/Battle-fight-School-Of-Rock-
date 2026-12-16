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

export async function createCharacter(name: string, institution: string): Promise<string> {
  const cleanName = name.trim().replace(/\s+/g, ' ').slice(0, 24);
  if (cleanName.length < 2) throw new Error('ชื่อตัวละครต้องมีอย่างน้อย 2 ตัวอักษร');

  const { data, error } = await getSupabase().functions.invoke('game-control', {
    body: {
      action: 'save_character',
      institution,
      snapshot: {
        name: cleanName,
        x: 640,
        y: 0,
        z: 640,
        level: 1,
        xp: 0,
        money: 0,
        credits: 0,
        bank: 0,
        items: [],
        owned: ['scooter'],
        school: 0,
      },
    },
  });
  if (error) {
    const detail = await error.context?.json?.().catch(() => null);
    throw new Error(detail?.error || error.message || 'สร้างตัวละครไม่สำเร็จ');
  }
  if (data?.error) throw new Error(data.error);
  if (!data?.id) throw new Error('เซิร์ฟเวอร์ไม่ได้ส่งรหัสตัวละครกลับมา');
  return data.id as string;
}
