'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { guard } from '@/lib/guard';

const ST = { draft: 'مسودة', published: 'منشور', closed: 'مغلق' };
const BR = { science: 'العلمي', arts: 'الأدبي', commerce: 'التجاري' };

export default function Dashboard() {
  const r = useRouter();
  const [exams, setExams] = useState(null);
  const [nf, setNf] = useState({ title: '', subject: '', grade: '', branch: '' });
  const [msg, setMsg] = useState('');

  async function load() {
    if (!(await guard(r, '/dashboard'))) return;
    const { data } = await supabase.from('exams').select('*, questions(count)').order('created_at', { ascending: false });
    setExams(data || []);
  }
  useEffect(() => { load(); }, []);

  async function create(e) {
    e.preventDefault();
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase.from('exams').insert({ ...nf, branch: nf.branch || null, teacher_id: user.id }).select().single();
    if (error) return setMsg(error.message);
    r.push(`/dashboard/exam/${data.id}`);
  }
  async function setStatus(x, status) {
    if (status === 'published' && !x.questions[0].count) return alert('أضف سؤالاً واحداً على الأقل قبل النشر');
    await supabase.from('exams').update({ status }).eq('id', x.id); load();
  }
  async function duplicate(x) {
    const { id, slug, created_at, questions, ...rest } = x;
    const { data: ne, error } = await supabase.from('exams').insert({ ...rest, title: x.title + ' (نسخة)', status: 'draft' }).select().single();
    if (error) return alert(error.message);
    const { data: qs } = await supabase.from('questions').select('*').eq('exam_id', x.id);
    if (qs?.length) await supabase.from('questions').insert(qs.map(({ id, exam_id, ...q }) => ({ ...q, exam_id: ne.id })));
    load();
  }
  async function remove(x) {
    if (confirm('حذف الامتحان وكل نتائجه نهائياً؟')) { await supabase.from('exams').delete().eq('id', x.id); load(); }
  }
  const copy = (x) => { navigator.clipboard.writeText(`${location.origin}/e/${x.slug}`); alert('تم نسخ رابط الامتحان'); };

  return (
    <div className="wrap">
      <div className="row between"><h1>لوحة المعلم</h1>
        <button className="alt" onClick={async () => { await supabase.auth.signOut(); r.replace('/login'); }}>خروج</button></div>
      <form className="card" onSubmit={create}>
        <h2>امتحان جديد</h2>
        <div className="row">
          <div className="grow"><label>اسم الامتحان</label><input required value={nf.title} onChange={e => setNf({ ...nf, title: e.target.value })} /></div>
          <div className="grow"><label>المادة</label><input value={nf.subject} onChange={e => setNf({ ...nf, subject: e.target.value })} /></div>
          <div className="grow"><label>الصف</label><input value={nf.grade} onChange={e => setNf({ ...nf, grade: e.target.value })} /></div>
          <div className="grow"><label>الفرع</label><select value={nf.branch} onChange={e => setNf({ ...nf, branch: e.target.value })}><option value="">— اختاري —</option><option value="science">العلمي</option><option value="arts">الأدبي</option><option value="commerce">التجاري</option></select></div>
        </div>
        {msg && <p className="err">{msg}</p>}<button>إنشاء وإضافة الأسئلة</button>
      </form>
      {exams === null && <p>جارٍ التحميل…</p>}
      {exams?.length === 0 && <p>لا توجد امتحانات بعد.</p>}
      {exams?.map(x => (
        <div className="card" key={x.id}>
          <div className="row between">
            <div><b>{x.title}</b> <span className={`badge ${x.status}`}>{ST[x.status]}</span>
              <div style={{ color: 'var(--mute)', fontSize: 14 }}>{x.subject} {x.grade && `• ${x.grade}`} • {BR[x.branch] ? `الفرع ${BR[x.branch]}` : ''} • {x.questions[0].count} سؤال{!x.branch && <span className="err"> (حدّدي الفرع ليظهر للطالبات)</span>}</div></div>
            <div className="row">
              <Link className="btn alt" href={`/dashboard/exam/${x.id}`}>تعديل / معاينة</Link>
              <Link className="btn alt" href={`/dashboard/exam/${x.id}/results`}>النتائج</Link>
            </div>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            {x.status !== 'published' && <button className="ok" onClick={() => setStatus(x, 'published')}>نشر</button>}
            {x.status === 'published' && <>
              <button className="alt" onClick={() => copy(x)}>نسخ الرابط</button>
              <button className="alt" onClick={() => setStatus(x, 'closed')}>إغلاق</button>
              <button className="alt" onClick={() => setStatus(x, 'draft')}>إيقاف (مسودة)</button></>}
            <button className="alt" onClick={() => duplicate(x)}>نسخ الامتحان</button>
            <button className="bad" onClick={() => remove(x)}>حذف</button>
          </div>
        </div>
      ))}
    </div>
  );
}
