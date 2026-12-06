'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { guard } from '@/lib/guard';

export default function ChangePassword() {
  const r = useRouter();
  const [ok, setOk] = useState(false), [p1, setP1] = useState(''), [p2, setP2] = useState(''), [msg, setMsg] = useState('');
  useEffect(() => { guard(r, '/change-password').then(setOk); }, []);
  async function submit(e) {
    e.preventDefault(); setMsg('');
    if (p1 !== p2) return setMsg('كلمتا المرور غير متطابقتين');
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch('/api/me/password', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ password: p1 }) });
    const j = await res.json(); if (!res.ok) return setMsg(j.error);
    r.replace('/dashboard');
  }
  if (!ok) return <div className="wrap">جارٍ التحقق…</div>;
  return (
    <div className="wrap" style={{ maxWidth: 420 }}>
      <form className="card" onSubmit={submit}>
        <h2>تغيير كلمة المرور</h2><p>يجب تغيير كلمة المرور المؤقتة قبل المتابعة.</p>
        <label>كلمة المرور الجديدة (8 أحرف على الأقل)</label><input type="password" minLength={8} required value={p1} onChange={e => setP1(e.target.value)} />
        <label>تأكيد كلمة المرور</label><input type="password" minLength={8} required value={p2} onChange={e => setP2(e.target.value)} />
        {msg && <p className="err">{msg}</p>}<button>حفظ ومتابعة</button>
      </form></div>);
}
