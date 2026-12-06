import { supabase } from '@/lib/supabase';
// يرجع المسار المناسب للمستخدم: '/' (غير مسجّل) | null (معطّل) | '/admin' | '/change-password' | '/dashboard'
export async function destination() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return '/';
  const { data: p } = await supabase.from('profiles').select('role,active,must_change_password').eq('id', session.user.id).single();
  if (!p || !p.active) { await supabase.auth.signOut(); return null; }
  return p.role === 'admin' ? '/admin' : p.must_change_password ? '/change-password' : '/dashboard';
}
export async function guard(r, want) {
  const d = await destination();
  if (d === null) { r.replace('/?disabled=1'); return false; }
  if (d !== want) { r.replace(d); return false; }
  return true;
}
