import { NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { requireAdmin } from '@/lib/admin';
export const dynamic = 'force-dynamic';
const tmp = () => randomBytes(9).toString('base64url');           // كلمة مرور مؤقتة عشوائية (12 حرفاً)
const fail = (m, c = 400) => NextResponse.json({ error: m }, { status: c });

export async function POST(req) {
  const ctx = await requireAdmin(req);
  if (!ctx) return fail('غير مصرّح', 403);
  const { s } = ctx; const b = await req.json().catch(() => ({}));
  try {
    if (b.action === 'create') {
      const email = String(b.email || '').trim().toLowerCase(), name = String(b.name || '').trim();
      if (!name || !/^\S+@\S+\.\S+$/.test(email)) return fail('الاسم أو البريد غير صالح');
      const password = tmp();
      const { data, error } = await s.auth.admin.createUser({ email, password, email_confirm: true,
        user_metadata: { full_name: name }, app_metadata: { approved: true, role: 'teacher', must_change: true } });
      if (error) return fail(error.message);
      const { error: pe } = await s.from('profiles').upsert({ id: data.user.id, full_name: name, role: 'teacher', active: true, must_change_password: true });
      if (pe) { await s.auth.admin.deleteUser(data.user.id); return fail(pe.message); }
      return NextResponse.json({ email, password });
    }
    const { data: t } = await s.from('profiles').select('id,role').eq('id', b.id).single();
    if (!t || t.role !== 'teacher') return fail('معلم غير موجود', 404);   // لا تمسّ حسابات المديرات
    if (b.action === 'update') {
      const name = String(b.name || '').trim(), email = String(b.email || '').trim().toLowerCase();
      if (!name || !/^\S+@\S+\.\S+$/.test(email)) return fail('الاسم أو البريد غير صالح');
      const { error } = await s.auth.admin.updateUserById(b.id, { email, email_confirm: true, user_metadata: { full_name: name } });
      if (error) return fail(error.message);
      await s.from('profiles').update({ full_name: name }).eq('id', b.id);
      return NextResponse.json({ ok: true });
    }
    if (b.action === 'setActive') {
      const active = !!b.active;
      await s.from('profiles').update({ active }).eq('id', b.id);                       // يقطع الوصول للبيانات فوراً عبر RLS
      await s.auth.admin.updateUserById(b.id, { ban_duration: active ? 'none' : '876000h' });  // ويمنع تسجيل دخول جديد
      if (!active) await s.from('exams').update({ status: 'closed' }).eq('teacher_id', b.id).eq('status', 'published');
      return NextResponse.json({ ok: true });
    }
    if (b.action === 'resetPassword') {
      const password = tmp();
      const { data, error } = await s.auth.admin.updateUserById(b.id, { password });
      if (error) return fail(error.message);
      await s.from('profiles').update({ must_change_password: true }).eq('id', b.id);
      return NextResponse.json({ email: data.user.email, password });
    }
    if (b.action === 'delete') {
      const { error } = await s.auth.admin.deleteUser(b.id);   // يحذف ملفه وامتحاناته ونتائجها (CASCADE)
      if (error) return fail(error.message);
      return NextResponse.json({ ok: true });
    }
    return fail('إجراء غير معروف');
  } catch (e) { return fail(e.message, 500); }
}
