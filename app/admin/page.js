'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { guard } from '@/lib/guard';

async function api(action, body) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch('/api/admin/teachers', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ action, ...body }) });
  const j = await res.json(); if (!res.ok) throw new Error(j.error || 'خطأ'); return j;
}

export default function Admin() {
  const r = useRouter();
  const [ok, setOk] = useState(false), [list, setList] = useState([]), [st, setSt] = useState(null);
  const [q, setQ] = useState(''), [nf, setNf] = useState({ name: '', email: '' }), [cred, setCred] = useState(null), [ed, setEd] = useState(null);

  async function load() {
    if (!(await guard(r, '/admin'))) return; setOk(true);
    const a = await supabase.rpc('admin_list_teachers'), b = await supabase.rpc('admin_stats');
    setList(a.data || []); setSt(b.data);
  }
  useEffect(() => { load(); }, []);
  const run = async fn => { try { await fn(); await load(); } catch (e) { alert(e.message); } };
  const showCred = c => setCred({ ...c, link: `${location.origin}/login` });

  if (!ok) return <div className="wrap">جارٍ التحقق…</div>;
  const rows = list.filter(t => t.name.includes(q.trim()));
  return (
    <div className="wrap">
      <div className="row between"><h1>لوحة مديرة المنصة</h1>
        <button className="alt" onClick={async () => { await supabase.auth.signOut(); r.replace('/'); }}>خروج</button></div>
      {st && <div className="row" style={{ marginBottom: 14 }}>{[['المعلمون', st.teachers], ['المفعّلون', st.active_teachers], ['الامتحانات', st.exams], ['المنشورة', st.published], ['التسليمات', st.attempts], ['تسليمات آخر 7 أيام', st.attempts_7d]]
        .map(([l, v]) => <div className="card grow" key={l} style={{ textAlign: 'center', margin: 0 }}><div className="big" style={{ fontSize: 28 }}>{v}</div><div style={{ color: 'var(--mute)', fontSize: 13 }}>{l}</div></div>)}</div>}
      {cred && <div className="card" style={{ background: '#fff8e1', borderColor: '#e0a000' }}>
        <b>بيانات الدخول المؤقتة — تظهر مرة واحدة فقط، انسخيها وأرسليها للمعلم:</b>
        <pre dir="ltr" style={{ whiteSpace: 'pre-wrap', userSelect: 'all' }}>{`الرابط: ${cred.link}\nالبريد: ${cred.email}\nكلمة المرور المؤقتة: ${cred.password}`}</pre>
        <button className="alt" onClick={() => setCred(null)}>تم النسخ، إخفاء</button></div>}
      <form className="card" onSubmit={e => { e.preventDefault(); run(async () => { showCred(await api('create', nf)); setNf({ name: '', email: '' }); }); }}>
        <h2>إضافة معلم</h2>
        <div className="row"><div className="grow"><label>الاسم</label><input required value={nf.name} onChange={e => setNf({ ...nf, name: e.target.value })} /></div>
          <div className="grow"><label>البريد الإلكتروني</label><input type="email" dir="ltr" required value={nf.email} onChange={e => setNf({ ...nf, email: e.target.value })} /></div></div>
        <button>إنشاء الحساب بكلمة مرور مؤقتة</button>
      </form>
      <input placeholder="بحث باسم المعلم" value={q} onChange={e => setQ(e.target.value)} />
      {rows.map(t => (
        <div className="card" key={t.id}>
          {ed?.id === t.id ? (
            <div className="row"><input className="grow" value={ed.name} onChange={e => setEd({ ...ed, name: e.target.value })} />
              <input className="grow" dir="ltr" value={ed.email} onChange={e => setEd({ ...ed, email: e.target.value })} />
              <button onClick={() => run(async () => { await api('update', ed); setEd(null); })}>حفظ</button><button className="alt" onClick={() => setEd(null)}>إلغاء</button></div>
          ) : (
            <div className="row between"><div><b>{t.name}</b> <span className={`badge ${t.active ? 'published' : 'closed'}`}>{t.active ? 'مفعّل' : 'معطّل'}</span>
              {t.must_change && <span className="badge"> لم يغيّر كلمة المرور</span>}
              <div dir="ltr" style={{ color: 'var(--mute)', fontSize: 14, textAlign: 'right' }}>{t.email}</div>
              <div style={{ color: 'var(--mute)', fontSize: 14 }}>{t.exams} امتحان • {t.attempts} تسليم</div></div></div>)}
          <div className="row" style={{ marginTop: 8 }}>
            <button className="alt" onClick={() => setEd({ id: t.id, name: t.name, email: t.email })}>تعديل</button>
            <button className="alt" onClick={() => run(() => api('setActive', { id: t.id, active: !t.active }))}>{t.active ? 'تعطيل' : 'تفعيل'}</button>
            <button className="alt" onClick={() => confirm('إعادة تعيين كلمة المرور؟') && run(async () => showCred(await api('resetPassword', { id: t.id })))}>إعادة تعيين كلمة المرور</button>
            <button className="bad" onClick={() => confirm(`حذف ${t.name} مع كل امتحاناته ونتائجه نهائياً؟`) && run(() => api('delete', { id: t.id }))}>حذف</button>
          </div></div>))}
      {!rows.length && <p>لا يوجد معلمون.</p>}
    </div>);
}
