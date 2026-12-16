import type { Session, User } from '@supabase/supabase-js';
import { getSupabase } from '../../lib/supabase';

export type AuthResult = { user: User; session: Session | null };

export async function restoreSession(): Promise<Session | null> {
  const { data, error } = await getSupabase().auth.getSession();
  if (error) throw error;
  return data.session;
}

export function subscribeToAuth(callback: (session: Session | null) => void): () => void {
  const { data } = getSupabase().auth.onAuthStateChange((_event, session) => callback(session));
  return () => data.subscription.unsubscribe();
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  const { data, error } = await getSupabase().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) throw error;
  if (!data.user) throw new Error('เข้าสู่ระบบไม่สำเร็จ ไม่พบข้อมูลบัญชี');
  return { user: data.user, session: data.session };
}

export async function signUp(email: string, password: string): Promise<AuthResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const { data, error } = await getSupabase().auth.signUp({
    email: normalizedEmail, password,
    options: { data: { display_name: normalizedEmail.split('@')[0].slice(0, 32) }, emailRedirectTo: window.location.origin + window.location.pathname },
  });
  if (error) throw error;
  if (!data.user) throw new Error('สมัครสมาชิกไม่สำเร็จ');
  return { user: data.user, session: data.session };
}

export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await getSupabase().auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: window.location.origin + window.location.pathname,
  });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  const { error } = await getSupabase().auth.signOut();
  if (error) throw error;
}
