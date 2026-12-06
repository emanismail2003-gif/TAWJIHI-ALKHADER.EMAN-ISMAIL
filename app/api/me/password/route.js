import { NextResponse } from 'next/server';
import { svc, bearer } from '@/lib/admin';
export const dynamic = 'force-dynamic';
export async function POST(req) {
  const s = svc(); const { data: { user } } = await s.auth.getUser(bearer(req));
  if (!user) return NextResponse.json({ error: 'غير مصرّح' }, { status: 401 });
  const { password } = await req.json().catch(() => ({}));
  if (!password || String(password).length < 8) return NextResponse.json({ error: 'كلمة المرور 8 أحرف على الأقل' }, { status: 400 });
  const { data: p } = await s.from('profiles').select('active').eq('id', user.id).single();
  if (!p?.active) return NextResponse.json({ error: 'الحساب معطّل' }, { status: 403 });
  const { error } = await s.auth.admin.updateUserById(user.id, { password });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  await s.from('profiles').update({ must_change_password: false }).eq('id', user.id);
  return NextResponse.json({ ok: true });
}
