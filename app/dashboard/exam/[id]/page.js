'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

const blank = { text: '', image_url: '', options: ['', '', '', ''], correct_index: 0, points: 1, explanation: '' };

// دالة مساعدة لفصل النص عن رابط الصورة إذا وُجدا معاً في الخيار
function parseOption(opt) {
  const s = String(opt || '');
  if (s.startsWith('http://') || s.startsWith('https://')) {
    const parts = s.split('||');
    return { img: parts[0], label: parts[1] || '' };
  }
  return { img: '', label: s };
}

function QEditor({ q, n, onSave, onDelete, onMove, isNew }) {
  const [v, setV] = useState({ ...q, image_url: q.image_url || '' });
  const [uploadingQ, setUploadingQ] = useState(false);
  const [uploadingOpt, setUploadingOpt] = useState(null);

  const setOpt = (i, t) => setV({ ...v, options: v.options.map((o, j) => (j === i ? t : o)) });
  const valid = v.text.trim() && v.options.every(o => String(o || '').trim()) && !uploadingQ && uploadingOpt === null;

  async function uploadToStorage(file) {
    const ext = file.name.split('.').pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${ext}`;
    const { error } = await supabase.storage.from('exam-images').upload(fileName, file);
    if (error) throw error;
    const { data } = supabase.storage.from('exam-images').getPublicUrl(fileName);
    return data.publicUrl;
  }

  async function handleQuestionImg(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQ(true);
    try {
      const url = await uploadToStorage(file);
      setV({ ...v, image_url: url });
    } catch (err) {
      alert('تعذّر رفع الصورة: ' + err.message);
    }
    setUploadingQ(false);
    e.target.value = '';
  }

  async function handleOptionImg(i, e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingOpt(i);
    try {
      const url = await uploadToStorage(file);
      const current = parseOption(v.options[i]);
      const combined = current.label.trim() ? `${url}||${current.label.trim()}` : url;
      setOpt(i, combined);
    } catch (err) {
      alert('تعذّر رفع صورة الخيار: ' + err.message);
    }
    setUploadingOpt(null);
    e.target.value = '';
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

      <label>صورة توضيحية أو فقرة قراءة للسؤال (اختياري)</label>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
        <label style={{ display: 'inline-block', padding: '8px 14px', background: '#2563eb', color: '#fff', borderRadius: 8, cursor: uploadingQ ? 'wait' : 'pointer', fontSize: 14, margin: 0 }}>
          {uploadingQ ? 'جاري رفع الصورة...' : '📷 اختيار صورة للسؤال'}
          <input type="file" accept="image/*" disabled={uploadingQ} onChange={handleQuestionImg} style={{ display: 'none' }} />
        </label>
        {v.image_url && (
          <button type="button" className="bad" onClick={() => setV({ ...v, image_url: '' })} style={{ padding: '6px 12px', fontSize: 13 }}>
            إزالة الصورة
          </button>
        )}
      </div>

      {v.image_url && (
        <div style={{ marginBottom: 12, padding: 8, border: '1px solid #cbd5e1', borderRadius: 8, background: '#f8fafc' }}>
          <img src={v.image_url} alt="معاينة" style={{ maxWidth: '100%', maxHeight: 240, borderRadius: 6, display: 'block' }} />
        </div>
      )}

      <label>الخيارات الأربعة (يمكن كتابة نص أو إرفاق صورة لكل خيار)</label>
      {v.options.map((o, i) => {
        const parsed = parseOption(o);
        return (
          <div key={i} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 10, marginBottom: 10, background: v.correct_index === i ? '#f0fdf4' : '#fff' }}>
            <div className="opt" style={{ marginBottom: parsed.img ? 8 : 0 }}>
              <input type="radio" name={`c${q.id || 'new'}`} checked={v.correct_index === i} onChange={() => setV({ ...v, correct_index: i })} />
              <input
                type="text"
                placeholder={parsed.img ? `وصف اختياري للصورة (الخيار ${i + 1})` : `الخيار ${i + 1}`}
                value={parsed.label}
                onChange={e => {
                  const newLabel = e.target.value;
                  setOpt(i, parsed.img ? (newLabel.trim() ? `${parsed.img}||${newLabel}` : parsed.img) : newLabel);
                }}
              />
              <label style={{ display: 'inline-block', padding: '7px 12px', background: '#0ea5e9', color: '#fff', borderRadius: 8, cursor: uploadingOpt === i ? 'wait' : 'pointer', fontSize: 13, margin: 0, whiteSpace: 'nowrap' }}>
                {uploadingOpt === i ? 'جاري الرفع...' : '📷 صورة'}
                <input type="file" accept="image/*" disabled={uploadingOpt !== null} onChange={e => handleOptionImg(i, e)} style={{ display: 'none' }} />
              </label>
            </div>
            {parsed.img && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6, paddingRight: 26 }}>
                <img src={parsed.img} alt={`خيار ${i + 1}`} style={{ maxHeight: 110, maxWidth: '75%', borderRadius: 6, border: '1px solid #cbd5e1' }} />
                <button type="button" className="bad" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setOpt(i, parsed.label || '')}>
                  حذف الصورة
                </button>
              </div>
            )}
          </div>
        );
      })}
if (phase === 'loading') return <div className="wrap">جارٍ التحميل…</div>;
  if (phase === 'error') return <div className="wrap"><div className="card err">{err}</div></div>;

  if (phase === 'intro') return (
    <div className="wrap" style={{ maxWidth: 480 }}>
      <form className="card" onSubmit={start}>
        <h1>{info.title}</h1><p style={{ color: 'var(--mute)' }}>{info.subject} {info.grade} • {n} سؤال</p>
        <label>الاسم الكامل</label><input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
        {info.ask_class && <><label>الصف / الشعبة</label><input required value={form.cls} onChange={e => setForm({ ...form, cls: e.target.value })} /></>}
        <p style={{ fontSize: 14 }}>لكل سؤال وقت محدد، وينتقل الامتحان تلقائياً عند انتهائه.</p>
        {err && <p className="err">{err}</p>}<button style={{ width: '100%', padding: 14 }}>بدء الامتحان</button>
      </form></div>);

  if (phase === 'result') return (
    <div className="wrap" style={{ maxWidth: 520, textAlign: 'center' }}><div className="card">
      <h2>{result.exam_title}</h2><p>{result.student_name}</p>
      <div className="big">{result.score} / {result.total}</div><h2>{result.percent}%</h2>
      <p>✓ صحيحة: {result.correct} &nbsp; ✗ خاطئة: {result.wrong} &nbsp; ○ بلا إجابة: {result.unanswered}</p>
      <p style={{ color: 'var(--mute)' }}>تم تسليم الامتحان، ولا يمكن تعديل الإجابات.</p>
      {rev && rev.mode !== 'score_only' && <button style={{ padding: 14, marginBottom: 10 }} onClick={() => { setRi(0); setPhase('feedback'); }}>مراجعة إجاباتي</button>}
      {info?.allow_retake && <p><button className="alt" onClick={() => { localStorage.removeItem(key); setForm({ name: '', cls: '' }); setPhase('intro'); }}>تقديم محاولة جديدة</button></p>}
      <p><Link href="/"><button type="button" className="alt">العودة لقائمة الامتحانات</button></Link></p>
    </div></div>);

  if (phase === 'feedback') {
    const items = rev.items, it = items[ri], withExp = rev.mode === 'answers_explanations';
    const st = x => (x.chosen == null ? 'un' : x.chosen === x.correct ? 'ok' : 'bad');
    return (
      <div className="wrap">
        <div className="row between"><h1>مراجعة الإجابات</h1><button className="alt" onClick={() => setPhase('result')}>العودة للنتيجة</button></div>
        <div className="card">
          <div className="nav">{items.map((x, i) => <button key={i} className={`rv-${st(x)} ${ri === i ? 'cur' : ''}`} onClick={() => setRi(i)}>{i + 1}</button>)}</div>
          <p>✓ صحيحة: <b>{result.correct}</b> • ✗ خاطئة: <b>{result.wrong}</b> • ○ بلا إجابة: <b>{result.unanswered}</b></p>
        </div>
        <div className="card">
          <b>السؤال {ri + 1} من {items.length}</b>
          <h2 style={{ lineHeight: 1.7 }}>{it.text}</h2>
          {it.image_url && <img src={it.image_url} alt="" style={{ maxWidth: '100%', maxHeight: 260, borderRadius: 10 }} />}
          {it.chosen == null && <p className="err"><b>○ لم تجيبي عن هذا السؤال</b> — الإجابة الصحيحة موضّحة باللون الأخضر.</p>}
          {it.options.map((o, i) => {
            const right = i === it.correct, mine = i === it.chosen;
            return (<div key={i} className={`choice ${right ? 'rv-ok' : mine ? 'rv-bad' : ''}`} style={{ cursor: 'default' }}>
              {renderOptionContent(o)}
              {right && <span className="tag" style={{ color: 'var(--ok)' }}>✓ الإجابة الصحيحة{mine ? ' (اختيارك)' : ''}</span>}
              {mine && !right && <span className="tag" style={{ color: 'var(--bad)' }}>✗ اختيارك</span>}
            </div>);
          })}
          {withExp && it.explanation && <div className="expl"><b>التفسير:</b> {it.explanation}</div>}
        </div>
        <div className="row between">
          <button className="alt" disabled={ri <= 0} onClick={() => setRi(ri - 1)}>→ السابق</button>
          <button disabled={ri >= items.length - 1} onClick={() => setRi(ri + 1)}>التالي ←</button>
        </div>
      </div>);
  }

  const Nav = () => (
    <div className="card noprint"><div className="nav">{Array.from({ length: n }, (_, i) => {
      const p = prog[i] || {}; const cls = [p.answered && 'answered', p.flagged && 'flagged', p.expired && !p.answered && 'expired', phase === 'exam' && pos === i + 1 && 'cur'].filter(Boolean).join(' ');
      return <button key={i} className={cls} onClick={() => open(i + 1)}>{i + 1}</button>;
    })}</div><p style={{ fontSize: 13, color: 'var(--mute)', marginBottom: 0 }}>
      <span className="dot" style={{ background: 'var(--ok)' }} /> مُجاب &nbsp;
      <span className="dot" style={{ background: 'var(--warn)' }} /> للمراجعة &nbsp;
      <span className="dot" style={{ background: '#cbd5e1' }} /> انتهى وقته
    </p></div>);

  if (phase === 'review') return (
    <div className="wrap"><h1>مراجعة قبل التسليم</h1><Nav />
      <div className="card"><p>أجبتِ عن <b>{prog.filter(p => p.answered).length}</b> من <b>{n}</b> سؤال. اضغطي على رقم أي سؤال لم يتنهِ وقته لتعديله، أو سلّمي الامتحان.</p>
        <button className="ok" style={{ padding: 14, width: '100%' }} onClick={() => confirm('هل أنتِ متأكدة من تسليم الامتحان؟') && finish()}>تسليم الامتحان النهائي</button>
      </div></div>);

  return (
    <div className="wrap">
      <div className="row between"><b>السؤال {pos} من {n}</b>
        <span className={`timer ${left <= 10 ? 'low' : ''}`}>{fmt(left)}</span></div>
      {notice && <p className="err">{notice}</p>}
      <div className="card">
        <h2 style={{ lineHeight: 1.7 }}>{q.text}</h2>
        {q.image_url && <img src={q.image_url} alt="" style={{ maxWidth: '100%', maxHeight: 260, borderRadius: 10, marginBottom: 12 }} />}
        {q.options.map((o, i) => (
          <div key={i} className={`choice ${q.chosen === i ? 'sel' : ''}`} onClick={() => choose(i)}>
            {renderOptionContent(o)}
          </div>
        ))}
        <div className="row between" style={{ marginTop: 16 }}>
          <button type="button" className="alt" onClick={flag}>{q.flagged ? '★ مُعلّم للمراجعة' : '☆ تعليم للمراجعة'}</button>
          {pos < n
            ? <button type="button" onClick={() => open(pos + 1)}>التالي ←</button>
            : <button type="button" className="ok" onClick={() => setPhase('review')}>إنهاء ومراجعة</button>}
        </div>
      </div>
      <Nav />
    </div>
  );
}
