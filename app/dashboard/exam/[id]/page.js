'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { NEXT, dprops, getDirs } from '@/lib/dir';

const blank = { text: '', image_url: '', options: ['', '', '', ''], correct_index: 0, points: 1, explanation: '', dirs: getDirs() };

function DirBtn({ d, onClick }) {
  const label = d === 'ltr' ? 'LTR ←' : d === 'rtl' ? 'RTL →' : 'تلقائي';
  return <button type="button" className="alt" title="تبديل اتجاه النص: تلقائي / LTR / RTL" style={{ padding: '4px 8px', fontSize: 12, minWidth: 66 }} onClick={onClick}>{label}</button>;
}

function QEditor({ q, n, onSave, onDelete, onMove, isNew }) {
  const [v, setV] = useState({ ...q, image_url: q.image_url || '', dirs: getDirs(q.dirs) });
  const D = getDirs(v.dirs);
  const setOpt = (i, t) => setV({ ...v, options: v.options.map((o, j) => (j === i ? t : o)) });
  const cycle = (k, i) => {
    const cur = i == null ? D[k] : D.o[i], nx = NEXT[cur] || 'auto';
    setV({ ...v, dirs: i == null ? { ...D, [k]: nx } : { ...D, o: D.o.map((x, j) => (j === i ? nx : x)) } });
  };
  const valid = v.text.trim() && v.options.every(o => o.trim());
  return (
    <div className="card">
      <div className="row between"><b>{isNew ? 'سؤال جديد' : `السؤال ${n}`}</b>
        {!isNew && <div className="row"><button className="alt" onClick={() => onMove(-1)}>↑</button><button className="alt" onClick={() => onMove(1)}>↓</button>
          <button className="bad" onClick={onDelete}>حذف</button></div>}</div>
      <div className="row between"><label>نص السؤال</label><DirBtn d={D.q} onClick={() => cycle('q')} /></div>
      <textarea rows={2} {...dprops(D.q)} value={v.text} onChange={e => setV({ ...v, text: e.target.value })} />
      <label>رابط صورة توضيحية (اختياري)</label><input dir="ltr" value={v.image_url} onChange={e => setV({ ...v, image_url: e.target.value })} />
      {v.image_url && <img src={v.image_url} alt="" style={{ maxWidth: '100%', maxHeight: 180, borderRadius: 8 }} />}
      <label>الخيارات الأربعة (حدّد الدائرة بجانب الإجابة الصحيحة)</label>
      {v.options.map((o, i) => (
        <div className="opt" key={i}>
          <input type="radio" name={`c${q.id || 'new'}`} checked={v.correct_index === i} onChange={() => setV({ ...v, correct_index: i })} />
          <input type="text" placeholder={`الخيار ${i + 1}`} {...dprops(D.o[i])} value={o} onChange={e => setOpt(i, e.target.value)} />
          <DirBtn d={D.o[i]} onClick={() => cycle('o', i)} />
        </div>))}
      <div className="row between"><label>تفسير الإجابة الصحيحة (يظهر للطالبة بعد التسليم حسب إعداد العرض)</label><DirBtn d={D.e} onClick={() => cycle('e')} /></div>
      <textarea rows={2} {...dprops(D.e)} value={v.explanation || ''} onChange={e => setV({ ...v, explanation: e.target.value })} />
      <label>درجة السؤال</label><input type="number" min="0" step="0.5" style={{ maxWidth: 120 }} value={v.points} onChange={e => setV({ ...v, points: e.target.value })} />
      <div><button disabled={!valid} onClick={() => { onSave({ ...v, image_url: v.image_url || null, points: Number(v.points) || 0, dirs: D }); if (isNew) setV({ ...blank, dirs: getDirs() }); }}>
        {isNew ? 'إضافة السؤال' : 'حفظ التعديل'}</button></div>
    </div>
  );
}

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
  async function renumber(list) {  // يضمن أن الترتيب 1..n متصل (تعتمد عليه واجهة الطالبة)
    for (let i = 0; i < list.length; i++) if (list[i].position !== i + 1) await supabase.from('questions').update({ position: i + 1 }).eq('id', list[i].id);
  }
  async function delQ(q) {
    if (!confirm('حذف هذا السؤال؟')) return;
    await supabase.from('questions').delete().eq('id', q.id);
    await renumber(qs.filter(x => x.id !== q.id)); load();
  }
  async function move(i, d) {
    const a = qs[i], b = qs[i + d]; if (!b) return;
    await supabase.from('questions').update({ position: -1 }).eq('id', a.id);   // تجنّب تعارض UNIQUE مؤقتاً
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
          <button className="alt" onClick={() => setPreview(!preview)}>{preview ? 'العودة للتعديل' : 'معاينة'}</button>
          {ex.status !== 'published' ? <button className="ok" onClick={() => status('published')}>نشر</button> : <button className="alt" onClick={() => status('closed')}>إغلاق</button>}</div></div>
      <h1>{ex.title}</h1>

      {preview ? (
        <div>{qs.map(q => (
          <div className="card" key={q.id}><b>{q.position}. <span {...dprops(getDirs(q.dirs).q)}>{q.text}</span></b> <span className="badge">{q.points} درجة</span>
            {q.image_url && <div><img src={q.image_url} alt="" style={{ maxWidth: '100%', maxHeight: 200 }} /></div>}
            {q.options.map((o, i) => <div className="opt" key={i}><input type="radio" disabled /> <span {...dprops(getDirs(q.dirs).o[i])}>{o}</span>
              {i === q.correct_index && <span style={{ color: 'var(--ok)' }}> ✓ الإجابة الصحيحة</span>}</div>)}</div>))}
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
            <div className="grow"><label>مدة الامتحان الكلية بالدقائق (اختياري)</label><input type="number" min="1" value={ex.duration_minutes || ''} onChange={e => set('duration_minutes', e.target.value ? +e.target.value : null)} /></div>
          </div>
          <label>ما الذي تراه الطالبة بعد التسليم؟</label>
          <select value={ex.review_mode || 'score_only'} onChange={e => set('review_mode', e.target.value)}>
            <option value="score_only">العلامة فقط دون كشف الإجابات</option>
            <option value="answers">الإجابات الصحيحة والخاطئة دون تفسير</option>
            <option value="answers_explanations">الإجابات الصحيحة والخاطئة مع التفسير</option>
          </select>
          <label><input type="checkbox" style={{ width: 'auto' }} checked={ex.ask_class} onChange={e => set('ask_class', e.target.checked)} /> طلب الصف/الشعبة من الطالبة</label><br />
          <label><input type="checkbox" style={{ width: 'auto' }} checked={ex.allow_retake} onChange={e => set('allow_retake', e.target.checked)} /> السماح بإعادة التقديم</label><br /><br />
          <button>حفظ الإعدادات</button>
          <p style={{ color: 'var(--mute)' }}>عدد الأسئلة: {qs.length} • الدرجة الكلية: {total}</p>
        </form>
        {qs.map((q, i) => <QEditor key={q.id + '-' + q.position} q={q} n={i + 1} onSave={v => saveQ(q, v)} onDelete={() => delQ(q)} onMove={d => move(i, d)} />)}
        <QEditor isNew q={blank} onSave={addQ} />
      </>)}
    </div>
  );
}
