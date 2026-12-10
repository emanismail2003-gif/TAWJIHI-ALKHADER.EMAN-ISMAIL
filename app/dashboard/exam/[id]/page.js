'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

const blank = { text: '', image_url: '', options: ['', '', '', ''], correct_index: 0, points: 1, explanation: '' };

function parseOption(opt) {
  const s = String(opt || '');
  if (s.startsWith('http://') || s.startsWith('https://')) {
    const [img, ...rest] = s.split('||');
    return { img, label: rest.join('||') };
  }
  return { img: '', label: s };
}

function QEditor({ q, n, onSave, onDelete, onMove, isNew }) {
  const [v, setV] = useState({ ...q, image_url: q.image_url || '' });
  const [upQ, setUpQ] = useState(false);
  const [upOpt, setUpOpt] = useState(null);

  const setOpt = (i, t) => setV({ ...v, options: v.options.map((o, j) => (j === i ? t : o)) });
  const valid = v.text.trim() && v.options.every(o => String(o || '').trim()) && !upQ && upOpt === null;

  async function uploadImg(file) {
    const ext = file.name.split('.').pop();
    const name = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage.from('exam-images').upload(name, file);
    if (error) throw error;
    return supabase.storage.from('exam-images').getPublicUrl(name).data.publicUrl;
  }

  async function onQImg(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUpQ(true);
    try { setV({ ...v, image_url: await uploadImg(file) }); } catch (err) { alert(err.message); }
    setUpQ(false); e.target.value = '';
  }

  async function onOptImg(i, e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUpOpt(i);
    try {
      const url = await uploadImg(file);
      const cur = parseOption(v.options[i]);
      setOpt(i, cur.label.trim() ? `${url}||${cur.label.trim()}` : url);
    } catch (err) { alert(err.message); }
    setUpOpt(null); e.target.value = '';
  }

  return (
    <div className="card">
      <div className="row between">
        <b>{isNew ? 'سؤال جديد' : `السؤال ${n}`}</b>
        {!isNew && <div className="row"><button type="button" className="alt" onClick={() => onMove(-1)}>↑</button><button type="button" className="alt" onClick={() => onMove(1)}>↓</button><button type="button" className="bad" onClick={onDelete}>حذف</button></div>}
      </div>
      <label>نص السؤال</label>
      <textarea rows={2} value={v.text} onChange={e => setV({ ...v, text: e.target.value })} />
      <label>صورة توضيحية للسؤال (اختياري)</label>
      <div className="row" style={{ marginBottom: 8 }}>
        <label style={{ padding: '7px 14px', background: '#2563eb', color: '#fff', borderRadius: 8, cursor: 'pointer', margin: 0 }}>
          {upQ ? 'جاري الرفع...' : '📷 صورة للسؤال'}
          <input type="file" accept="image/*" disabled={upQ} onChange={onQImg} style={{ display: 'none' }} />
        </label>
        {v.image_url && <button type="button" className="bad" onClick={() => setV({ ...v, image_url: '' })}>إزالة</button>}
      </div>
      {v.image_url && <img src={v.image_url} alt="" style={{ maxWidth: '100%', maxHeight: 200, borderRadius: 8, marginBottom: 10 }} />}

      <label>الخيارات الأربعة (نص أو صورة لكل خيار)</label>
      {v.options.map((o, i) => {
        const p = parseOption(o);
        return (
          <div key={i} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 8, marginBottom: 8 }}>
            <div className="opt">
              <input type="radio" name={`c${q.id || 'new'}`} checked={v.correct_index === i} onChange={() => setV({ ...v, correct_index: i })} />
              <input type="text" placeholder={p.img ? `وصف اختياري (خيار ${i + 1})` : `الخيار ${i + 1}`} value={p.label}
                onChange={e => setOpt(i, p.img ? (e.target.value.trim() ? `${p.img}||${e.target.value}` : p.img) : e.target.value)} />
              <label style={{ padding: '6px 10px', background: '#0ea5e9', color: '#fff', borderRadius: 6, cursor: 'pointer', margin: 0, whiteSpace: 'nowrap' }}>
                {upOpt === i ? '...' : '📷 صورة'}
                <input type="file" accept="image/*" disabled={upOpt !== null} onChange={e => onOptImg(i, e)} style={{ display: 'none' }} />
              </label>
            </div>
            {p.img && <div className="row" style={{ marginTop: 6 }}><img src={p.img} alt="" style={{ maxHeight: 100, borderRadius: 6 }} /><button type="button" className="bad" onClick={() => setOpt(i, p.label || '')}>حذف</button></div>}
          </div>
        );
      })}
      <label>تفسير الإجابة</label>
      <textarea rows={2} value={v.explanation || ''} onChange={e => setV({ ...v, explanation: e.target.value })} />
      <label>الدرجة</label>
      <input type="number" min="0" step="0.5" style={{ maxWidth: 120 }} value={v.points} onChange={e => setV({ ...v, points: e.target.value })} />
      <div><button type="button" disabled={!valid} onClick={() => { onSave({ ...v, image_url: v.image_url || null, points: Number(v.points) || 0 }); if (isNew) setV({ ...blank }); }}>{isNew ? 'إضافة السؤال' : 'حفظ التعديل'}</button></div>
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
          <button className="alt" onClick={() => setPreview(!preview)}>{preview ? 'العودة للتعديل' : 'معاينة'}</button>
          {ex.status !== 'published' ? <button className="ok" onClick={() => status('published')}>نشر</button> : <button className="alt" onClick={() => status('closed')}>إغلاق</button>}</div></div>
      <h1>{ex.title}</h1>
      {preview ? (
        <div>{qs.map(q => (
          <div className="card" key={q.id}><b>{q.position}. {q.text}</b> <span className="badge">{q.points} درجة</span>
            {q.image_url && <div><img src={q.image_url} alt="" style={{ maxWidth: '100%', maxHeight: 200 }} /></div>}
            {q.options.map((o, i) => { const p = parseOption(o); return (<div className="opt" key={i}><input type="radio" disabled /><div>{p.img && <img src={p.img} alt="" style={{ maxHeight: 100, display: 'block' }} />}{p.label}</div>{i === q.correct_index && <span style={{ color: 'var(--ok)' }}> ✓</span>}</div>); })}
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
