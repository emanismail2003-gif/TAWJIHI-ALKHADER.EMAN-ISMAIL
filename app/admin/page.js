'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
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
  const [q, setQ] = useState(''), [nf, setNf] = useState({ name: '', email: '' }), [info, setInfo] = useState(null), [ed, setEd] = useState(null);

  async function load() {
    if (!(await guard(r, '/admin'))) return; setOk(true);
    const a = await supabase.rpc('admin_list_teachers'), b = await supabase.rpc('admin_stats');
    setList(a.data || []); setSt(b.data);
  }
  useEffect(() => { load(); }, []);
  const run = async fn => { try { await fn(); await load(); } catch (e) { alert(e.message); } };

  if (!ok) return <div className="wrap">جارٍ التحقق…</div>;
  const rows = list.filter(t => t.name.includes(q.trim()));
  return (
    <div className="wrap">
      <div className="row between"><h1>لوحة مديرة المنصة</h1>
        <div className="row"><Link className="btn alt" href="/dashboard">امتحاناتي</Link>
          <button className="alt" onClick={async () => { await supabase.auth.signOut(); r.replace('/login'); }}>خروج</button></div></div>
      {st && <div className="row" style={{ marginBottom: 14 }}>{[['المعلمات', st.teachers], ['المفعّلات', st.active_teachers], ['الامتحانات', st.exams], ['المنشورة', st.published], ['التسليمات', st.attempts], ['تسليمات آخر 7 أيام', st.attempts_7d]]
        .map(([l, v]) => <div className="card grow" key={l} style={{ textAlign: 'center', margin: 0 }}><div className="big" style={{ fontSize: 28 }}>{v}</div><div style={{ color: 'var(--mute)', fontSize: 13 }}>{l}</div></div>)}</div>}
      {info && <div className="card" style={{ background: '#e8f7ee', borderColor: 'var(--ok)' }}>
        <b>تمت الإضافة. تدخل المعلمة بكتابة بريدها فقط (بلا كلمة مرور) من هذا الرابط:</b>
        <pre dir="ltr" style={{ whiteSpace: 'pre-wrap', userSelect: 'all' }}>{`${info.link}\n${info.email}`}</pre>
        <button className="alt" onClick={() => setInfo(null)}>إخفاء</button></div>}
      <form className="card" onSubmit={e => { e.preventDefault(); run(async () => { const j = await api('create', nf); setInfo({ ...j, link: `${location.origin}/login` }); setNf({ name: '', email: '' }); }); }}>
        <h2>إضافة معلمة</h2>
        <div className="row"><div className="grow"><label>الاسم</label><input required value={nf.name} onChange={e => setNf({ ...nf, name: e.target.value })} /></div>
          <div className="grow"><label>البريد الإلكتروني</label><input type="email" dir="ltr" required value={nf.email} onChange={e => setNf({ ...nf, email: e.target.value })} /></div></div>
        <button>إضافة</button>
      </form>
      <input placeholder="بحث باسم المعلمة" value={q} onChange={e => setQ(e.target.value)} />
      {rows.map(t => (
        <div className="card" key={t.id}>
          {ed?.id === t.id ? (
            <div className="row"><input className="grow" value={ed.name} onChange={e => setEd({ ...ed, name: e.target.value })} />
              <input className="grow" dir="ltr" value={ed.email} onChange={e => setEd({ ...ed, email: e.target.value })} />
              <button onClick={() => run(async () => { await api('update', ed); setEd(null); })}>حفظ</button><button className="alt" onClick={() => setEd(null)}>إلغاء</button></div>
          ) : (
            <div><b>{t.name}</b> <span className={`badge ${t.active ? 'published' : 'closed'}`}>{t.active ? 'مفعّلة' : 'معطّلة'}</span>
              <div dir="ltr" style={{ color: 'var(--mute)', fontSize: 14, textAlign: 'right' }}>{t.email}</div>
              <div style={{ color: 'var(--mute)', fontSize: 14 }}>{t.exams} امتحان • {t.attempts} تسليم</div></div>)}
          <div className="row" style={{ marginTop: 8 }}>
            <button className="alt" onClick={() => setEd({ id: t.id, name: t.name, email: t.email })}>تعديل</button>
            <button className="alt" onClick={() => run(() => api('setActive', { id: t.id, active: !t.active }))}>{t.active ? 'تعطيل' : 'تفعيل'}</button>
            <button className="bad" onClick={() => confirm(`حذف ${t.name} مع كل امتحاناتها ونتائجها نهائياً؟`) && run(() => api('delete', { id: t.id }))}>حذف</button>
          </div></div>))}
      {!rows.length && <p>لا توجد معلمات.</p>}
    </div>);
}
