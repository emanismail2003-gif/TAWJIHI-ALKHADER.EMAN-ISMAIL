'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { destination } from '@/lib/guard';

const ADMIN_EMAIL = 'emanismail2003@gmail.com';
const INTERNAL_PASS = 'TeacherInternal#2026!';

export default function Login() {
  const r = useRouter();
  const [f, setF] = useState({ email: '', password: '' });
  const [msg, setMsg] = useState('');

  const isAdmin = f.email.trim().toLowerCase() === ADMIN_EMAIL;

  async function go() {
    const d = await destination();
    if (d === null) return setMsg('هذا الحساب غير مفعّل. تواصلي مع مديرة المنصة.');
    if (d !== '/') r.replace(d);
  }

  useEffect(() => {
    if (location.search.includes('disabled')) setMsg('هذا الحساب غير مفعّل. تواصلي مع مديرة المنصة.');
    else go();
  }, []);

  async function submit(e) {
    e.preventDefault();
    setMsg('');
    const email = f.email.trim().toLowerCase();
    const password = isAdmin ? f.password : INTERNAL_PASS;

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const m = (error.message || '').toLowerCase();
      if (m.includes('banned')) return setMsg('هذا الحساب غير مفعّل.');
      if (m.includes('invalid login credentials')) {
        return setMsg(isAdmin ? 'كلمة المرور غير صحيحة.' : 'هذا البريد غير مسجّل كمعلم معتمد. تواصلي مع مديرة المنصة.');
      }
      return setMsg(`تعذّر الدخول. تفاصيل الخطأ: ${error.message} (الرمز ${error.status ?? '—'}).`);
    }
    go();
  }

  return (
    <div className="wrap" style={{ maxWidth: 420 }}>
      <h1>منصة الامتحانات</h1>
      <form className="card" onSubmit={submit}>
        <h2>دخول المعلمين المعتمدين</h2>
        <label>البريد الإلكتروني</label>
        <input
          type="email"
          required
          value={f.email}
          onChange={e => setF({ ...f, email: e.target.value })}
        />
        {isAdmin && (
          <>
            <label>كلمة المرور (خاصة بالمديرة)</label>
            <input
              type="password"
              required
              value={f.password}
              onChange={e => setF({ ...f, password: e.target.value })}
            />
          </>
        )}
        {msg && <p className="err">{msg}</p>}
        <button style={{ width: '100%' }}>دخول</button>
        <p style={{ fontSize: 13, color: 'var(--mute)' }}>الحسابات تُنشأ من قبل مديرة المنصة فقط.</p>
      </form>
    </div>
  );
}
