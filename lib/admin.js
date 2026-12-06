import { createClient } from '@supabase/supabase-js';
// عميل الخادم بمفتاح الخدمة — يُستورد من مسارات /api فقط ولا يصل للمتصفح
const origin = () => { const r = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim(); try { return new URL(r).origin; } catch { return r; } };
export const svc = () => createClient(origin(), (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
  { auth: { persistSession: false, autoRefreshToken: false } });
export const bearer = req => (req.headers.get('authorization') || '').replace(/^Bearer /, '');
export async function requireAdmin(req) {
  const s = svc(); const { data: { user } } = await s.auth.getUser(bearer(req));
  if (!user) return null;
  const { data: p } = await s.from('profiles').select('role,active').eq('id', user.id).single();
  return p && p.role === 'admin' && p.active ? { s, user } : null;
}
