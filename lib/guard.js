import { supabase } from '@/lib/supabase';
// يرجع المسار المناسب: '/login' (غير مسجّلة) | null (معطّل) | '/admin' | '/dashboard'
export async function destination() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return '/login';
  const { data: p } = await supabase.from('profiles').select('role,active').eq('id', session.user.id).single();
  if (!p || !p.active) { await supabase.auth.signOut(); return null; }
  return p.role === 'admin' ? '/admin' : '/dashboard';
}
export async function guard(r, want) {
  const d = await destination();
  if (d === null) { r.replace('/login?disabled=1'); return false; }
  if (want === '/dashboard' && d === '/admin') return true;   // المديرة تستطيع أيضاً إدارة امتحاناتها
  if (d !== want) { r.replace(d); return false; }
  return true;
}
