import { NextResponse } from 'next/server';
import { svc } from '@/lib/admin';
export const dynamic = 'force-dynamic';
const fail = (m, c = 400) => NextResponse.json({ error: m }, { status: c });

// دخول بالبريد فقط: يتحقق من وجود البريد في profiles ثم يُصدر جلسة.
// حساب المديرة يتطلب كلمة مرور ما لم يُفعَّل ALLOW_EMAIL_ONLY_ADMIN=true في Vercel.
export async function POST(req) {
  const { email } = await req.json().catch(() => ({}));
  const e = String(email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(e)) return fail('اكتبي بريداً إلكترونياً صحيحاً');
  const s = svc();
  const { data: p } = await s.rpc('profile_by_email', { p_email: e });
  if (!p || !p.active) return fail('هذا البريد غير مسجّل أو الحساب غير مفعّل. تواصلي مع مديرة المنصة.', 403);
  if (p.role === 'admin' && process.env.ALLOW_EMAIL_ONLY_ADMIN !== 'true') return NextResponse.json({ needPassword: true });
  const { data, error } = await s.auth.admin.generateLink({ type: 'magiclink', email: e });
  const th = data && data.properties && data.properties.hashed_token;
  if (error || !th) return fail('تعذّر الدخول: ' + (error ? error.message : 'لم يتم إنشاء الجلسة'), 500);
  return NextResponse.json({ token_hash: th });
}
