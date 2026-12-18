'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { destination } from '@/lib/guard';

export default function Login() {
  const r = useRouter();
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [needPw, setNeedPw] = useState(false), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  async function go() {
    const d = await destination();
    if (d === null) return setMsg('هذا الحساب غير مفعّل. تواصلي مع مديرة المنصة.');
    if (d !== '/login') r.replace(d);
  }
  useEffect(() => { if (location.search.includes('disabled')) setMsg('هذا الحساب غير مفعّل. تواصلي مع مديرة المنصة.'); else go(); }, []);
  async function submit(e) {
    e.preventDefault(); setMsg(''); setBusy(true);
    try {
      if (needPw) {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
        if (error) throw new Error(error.message.toLowerCase().includes('invalid login') ? 'كلمة المرور غير صحيحة' : error.message);
      } else {
        const res = await fetch('/api/auth/email-login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
        const j = await res.json(); if (!res.ok) throw new Error(j.error || 'خطأ');
        if (j.needPassword) { setNeedPw(true); setBusy(false); return; }
        const { error } = await supabase.auth.verifyOtp({ token_hash: j.token_hash, type: 'magiclink' });
        if (error) throw error;
      }
      await go();
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  }
  return (
    <div className="wrap" style={{ maxWidth: 420 }}>
      <h1>منصة الامتحانات</h1>
      <form className="card" onSubmit={submit}>
        <h2>دخول المعلمات والمديرة</h2>
        <label>البريد الإلكتروني</label>
        <input type="email" dir="ltr" required value={email} disabled={needPw} onChange={e => setEmail(e.target.value)} />
        {needPw && <><label>كلمة المرور (حساب المديرة)</label><input type="password" required autoFocus value={pw} onChange={e => setPw(e.target.value)} /></>}
        {msg && <p className="err">{msg}</p>}
        <button style={{ width: '100%' }} disabled={busy}>{busy ? 'جارٍ الدخول…' : 'دخول'}</button>
        <p style={{ fontSize: 13, color: 'var(--mute)' }}>الحسابات تُضاف من قبل مديرة المنصة فقط.</p>
      </form>
      <a href="/" style={{ fontSize: 14 }}>← صفحة الطالبات</a>
    </div>
  );
}
