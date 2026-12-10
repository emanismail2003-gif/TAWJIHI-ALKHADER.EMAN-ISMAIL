'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import QEditor, { blank, parseOpt } from './QEditor';

export default function ExamEditor() {
  const { id } = useParams(); const r = useRouter();
  const [ex, setEx] = useState(null); const [qs, setQs] = useState([]); const [preview, setPreview] = useState(false);

  async function load() {
    const { data: e } = await supabase.from('exams').select('*').eq('id', id).single();
    if (!e) return r.replace('/dashboard');
    const { data: q } = await supabase.from('questions').select('*').eq('exam_id', id).order('position');
    setEx(e); setQs(q || []);
  }
  useEffect(() => { load(); }, [id]);

  async function saveSettings(e) {
    e.preventDefault();
    const { id: _i, teacher_id, slug, created_at, ...rest } = ex;
    const { error } = await supabase.from('exams').update(rest).eq('id', id);
    alert(error ? error.message : 'تم حفظ الإعدادات');
  }
  async function addQ(v) {
    const { id: _i, ...row } = v;
    const { error } = await supabase.from('questions').insert({ ...row, exam_id: id, position: qs.length + 1 });
    if (error) alert(error.message); load();
  }
  async function saveQ(q, v) {
    const { id: _i, exam_id, position, ...row } = v;
    const { error } = await supabase.from('questions').update(row).eq('id', q.id);
    alert(error ? error.message : 'تم الحفظ'); load();
  }
  async function renumber(list) {
    for (let i = 0; i < list.length; i++) if (list[i].position !== i + 1) await supabase.from('questions').update({ position: i + 1 }).eq('id', list[i].id);
  }
  async function delQ(q) {
    if (!confirm('حذف هذا السؤال؟')) return;
    await supabase.from('questions').delete().eq('id', q.id);
    await renumber(qs.filter(x => x.id !== q.id)); load();
  }
  async function move(i, d) {
    const a = qs[i], b = qs[i + d]; if (!b) return;
    await supabase.from('questions').update({ position: -1 }).eq('id', a.id);
    await supabase.from('questions').update({ position: a.position }).eq('id', b.id);
    await supabase.from('questions').update({ position: b.position }).eq('id', a.id); load();
  }
  async function status(s) {
    if (s === 'published' && !qs.length) return alert('أضف سؤالاً واحداً على الأقل');
    await supabase.from('exams').update({ status: s }).eq('id', id); load();
  }
  if (!ex) return <div className="wrap">جارٍ التحميل…</div>;
  const total = qs.reduce((s, q) => s + Number(q.points), 0);
  const set = (k, v) => setEx({ ...ex, [k]: v });

  return (
    <div className="wrap">
      <div className="row between"><Link href="/dashboard">← لوحة التحكم</Link>
        <div className="row"><span className={`badge ${ex.status}`}>{ex.status === 'draft' ? 'مسودة' : ex.status === 'published' ? 'منشور' : 'مغلق'}</span>
          <button type="button" className="alt" onClick={() => setPreview(!preview)}>{preview ? 'العودة للتعديل' : 'معاينة'}</button>
          {ex.status !== 'published' ? <button type="button" className="ok" onClick={() => status('published')}>نشر</button> : <button type="button" className="alt" onClick={() => status('closed')}>إغلاق</button>}</div></div>
      <h1>{ex.title}</h1>
      {preview ? (
        <div>{qs.map(q => (
          <div className="card" key={q.id}><b>{q.position}. {q.text}</b> <span className="badge">{q.points} درجة</span>
            {q.image_url && <div><img src={q.image_url} alt="" style={{ maxWidth: '100%', maxHeight: 200 }} /></div>}
            {q.options.map((o, i) => { const p = parseOpt(o); return (<div className="opt" key={i}><input type="radio" disabled /><div>{p.img && <img src={p.img} alt="" style={{ maxHeight: 100, display: 'block' }} />}{p.label}</div>{i === q.correct_index && <span style={{ color: 'var(--ok)' }}> ✓</span>}</div>); })}
          </div>))}
          <p>الدرجة الكلية: <b>{total}</b></p></div>
      ) : (<>
        <form className="card" onSubmit={saveSettings}>
          <h2>الإعدادات</h2>
          <div className="row">
            <div className="grow"><label>اسم الامتحان</label><input value={ex.title} onChange={e => set('title', e.target.value)} /></div>
            <div className="grow"><label>المادة</label><input value={ex.subject || ''} onChange={e => set('subject', e.target.value)} /></div>
            <div className="grow"><label>الصف</label><input value={ex.grade || ''} onChange={e => set('grade', e.target.value)} /></div>
          </div>
          <div className="row">
            <div className="grow"><label>ثواني كل سؤال</label><input type="number" min="10" value={ex.seconds_per_question} onChange={e => set('seconds_per_question', +e.target.value)} /></div>
            <div className="grow"><label>مدة الامتحان بالدقائق</label><input type="number" min="1" value={ex.duration_minutes || ''} onChange={e => set('duration_minutes', e.target.value ? +e.target.value : null)} /></div>
          </div>
          <label>العرض بعد التسليم</label>
          <select value={ex.review_mode || 'score_only'} onChange={e => set('review_mode', e.target.value)}>
            <option value="score_only">العلامة فقط</option>
            <option value="answers">الإجابات دون تفسير</option>
            <option value="answers_explanations">الإجابات مع التفسير</option>
          </select>
          <label><input type="checkbox" style={{ width: 'auto' }} checked={ex.ask_class} onChange={e => set('ask_class', e.target.checked)} /> طلب الصف/الشعبة</label><br />
          <label><input type="checkbox" style={{ width: 'auto' }} checked={ex.allow_retake} onChange={e => set('allow_retake', e.target.checked)} /> السماح بالإعادة</label><br /><br />
          <button>حفظ الإعدادات</button>
          <p style={{ color: 'var(--mute)' }}>عدد الأسئلة: {qs.length} • الدرجة الكلية: {total}</p>
        </form>
        {qs.map((q, i) => <QEditor key={q.id + '-' + q.position} q={q} n={i + 1} onSave={v => saveQ(q, v)} onDelete={() => delQ(q)} onMove={d => move(i, d)} />)}
        <QEditor q={blank} isNew onSave={addQ} />
      </>)}
    </div>
  );
}
