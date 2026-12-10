'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';

export const blank = { text: '', image_url: '', options: ['', '', '', ''], correct_index: 0, points: 1, explanation: '' };

export function parseOpt(opt) {
  const s = String(opt || '');
  if (s.startsWith('http://') || s.startsWith('https://')) {
    const [img, ...rest] = s.split('||');
    return { img, label: rest.join('||') };
  }
  return { img: '', label: s };
}

export default function QEditor({ q, n, onSave, onDelete, onMove, isNew }) {
  const [v, setV] = useState({ ...q, image_url: q.image_url || '' });
  const [upQ, setUpQ] = useState(false);
  const [upOpt, setUpOpt] = useState(null);

  const setOpt = (i, t) => setV({ ...v, options: v.options.map((o, j) => (j === i ? t : o)) });
  const valid = v.text.trim() && v.options.every(o => String(o || '').trim()) && !upQ && upOpt === null;

  async function upload(file) {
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
    try { setV({ ...v, image_url: await upload(file) }); } catch (err) { alert(err.message); }
    setUpQ(false); e.target.value = '';
  }

  async function onOptImg(i, e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUpOpt(i);
    try {
      const url = await upload(file);
      const cur = parseOpt(v.options[i]);
      setOpt(i, cur.label.trim() ? `${url}||${cur.label.trim()}` : url);
    } catch (err) { alert(err.message); }
    setUpOpt(null); e.target.value = '';
  }

  return (
    <div className="card">
      <div className="row between">
        <b>{isNew ? 'سؤال جديد' : `السؤال ${n}`}</b>
        {!isNew && (
          <div className="row">
            <button type="button" className="alt" onClick={() => onMove(-1)}>↑</button>
            <button type="button" className="alt" onClick={() => onMove(1)}>↓</button>
            <button type="button" className="bad" onClick={onDelete}>حذف</button>
          </div>
        )}
      </div>
      <label>نص السؤال</label>
      <textarea rows={2} value={v.text} onChange={e => setV({ ...v, text: e.target.value })} />
      <label>صورة للسؤال (اختياري)</label>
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
        const p = parseOpt(o);
        return (
          <div key={i} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 8, marginBottom: 8 }}>
            <div className="opt">
              <input type="radio" name={`c${q.id || 'new'}`} checked={v.correct_index === i} onChange={() => setV({ ...v, correct_index: i })} />
              <input
                type="text"
                placeholder={p.img ? `وصف اختياري (خيار ${i + 1})` : `الخيار ${i + 1}`}
                value={p.label}
                onChange={e => setOpt(i, p.img ? (e.target.value.trim() ? `${p.img}||${e.target.value}` : p.img) : e.target.value)}
              />
              <label style={{ padding: '6px 10px', background: '#0ea5e9', color: '#fff', borderRadius: 6, cursor: 'pointer', margin: 0, whiteSpace: 'nowrap' }}>
                {upOpt === i ? '...' : '📷 صورة'}
                <input type="file" accept="image/*" disabled={upOpt !== null} onChange={e => onOptImg(i, e)} style={{ display: 'none' }} />
              </label>
            </div>
            {p.img && (
              <div className="row" style={{ marginTop: 6 }}>
                <img src={p.img} alt="" style={{ maxHeight: 100, borderRadius: 6 }} />
                <button type="button" className="bad" onClick={() => setOpt(i, p.label || '')}>حذف</button>
              </div>
            )}
          </div>
        );
      })}
      <label>تفسير الإجابة</label>
      <textarea rows={2} value={v.explanation || ''} onChange={e => setV({ ...v, explanation: e.target.value })} />
      <label>الدرجة</label>
      <input type="number" min="0" step="0.5" style={{ maxWidth: 120 }} value={v.points} onChange={e => setV({ ...v, points: e.target.value })} />
      <div>
        <button type="button" disabled={!valid} onClick={() => { onSave({ ...v, image_url: v.image_url || null, points: Number(v.points) || 0 }); if (isNew) setV({ ...blank }); }}>
          {isNew ? 'إضافة السؤال' : 'حفظ التعديل'}
        </button>
      </div>
    </div>
  );
}
