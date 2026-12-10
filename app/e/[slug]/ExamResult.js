'use client';
import { useState } from 'react';
import Link from 'next/link';

export function renderOptionContent(opt) {
  const s = String(opt || '');
  if (s.startsWith('http://') || s.startsWith('https://')) {
    const [img, ...rest] = s.split('||');
    const label = rest.join('||');
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <img src={img} alt="خيار" style={{ maxWidth: '100%', maxHeight: 160, borderRadius: 8, objectFit: 'contain' }} />
        {label && <span>{label}</span>}
      </div>
    );
  }
  return <span>{s}</span>;
}

export default function ExamResult({ result, rev, allowRetake, onRetake }) {
  const [view, setView] = useState('result');
  const [ri, setRi] = useState(0);

  if (view === 'feedback' && rev?.items) {
    const items = rev.items, it = items[ri], withExp = rev.mode === 'answers_explanations';
    const st = x => (x.chosen == null ? 'un' : x.chosen === x.correct ? 'ok' : 'bad');
    return (
      <div className="wrap">
        <div className="row between"><h1>مراجعة الإجابات</h1><button type="button" className="alt" onClick={() => setView('result')}>العودة للنتيجة</button></div>
        <div className="card">
          <div className="nav">{items.map((x, i) => <button type="button" key={i} className={`rv-${st(x)} ${ri === i ? 'cur' : ''}`} onClick={() => setRi(i)}>{i + 1}</button>)}</div>
          <p>✓ صحيحة: <b>{result.correct}</b> • ✗ خاطئة: <b>{result.wrong}</b> • ○ بلا إجابة: <b>{result.unanswered}</b></p>
        </div>
        <div className="card">
          <b>السؤال {ri + 1} من {items.length}</b>
          <h2 style={{ lineHeight: 1.7 }}>{it.text}</h2>
          {it.image_url && <img src={it.image_url} alt="" style={{ maxWidth: '100%', maxHeight: 260, borderRadius: 10 }} />}
          {it.chosen == null && <p className="err"><b>○ لم تجيبي عن هذا السؤال</b> — الإجابة الصحيحة موضّحة باللون الأخضر.</p>}
          {it.options.map((o, i) => {
            const right = i === it.correct, mine = i === it.chosen;
            return (
              <div key={i} className={`choice ${right ? 'rv-ok' : mine ? 'rv-bad' : ''}`} style={{ cursor: 'default' }}>
                {renderOptionContent(o)}
                {right && <span className="tag" style={{ color: 'var(--ok)' }}>✓ الإجابة الصحيحة{mine ? ' (اختيارك)' : ''}</span>}
                {mine && !right && <span className="tag" style={{ color: 'var(--bad)' }}>✗ اختيارك</span>}
              </div>
            );
          })}
          {withExp && it.explanation && <div className="expl"><b>التفسير:</b> {it.explanation}</div>}
        </div>
        <div className="row between">
          <button type="button" className="alt" disabled={ri <= 0} onClick={() => setRi(ri - 1)}>→ السابق</button>
          <button type="button" disabled={ri >= items.length - 1} onClick={() => setRi(ri + 1)}>التالي ←</button>
        </div>
      </div>
    );
  }

  return (
    <div className="wrap" style={{ maxWidth: 520, textAlign: 'center' }}>
      <div className="card">
        <h2>{result.exam_title}</h2><p>{result.student_name}</p>
        <div className="big">{result.score} / {result.total}</div><h2>{result.percent}%</h2>
        <p>✓ صحيحة: {result.correct} &nbsp; ✗ خاطئة: {result.wrong} &nbsp; ○ بلا إجابة: {result.unanswered}</p>
        <p style={{ color: 'var(--mute)' }}>تم تسليم الامتحان، ولا يمكن تعديل الإجابات.</p>
        {rev && rev.mode !== 'score_only' && <button type="button" style={{ padding: 14, marginBottom: 10 }} onClick={() => { setRi(0); setView('feedback'); }}>مراجعة إجاباتي</button>}
        {allowRetake && <p><button type="button" className="alt" onClick={onRetake}>تقديم محاولة جديدة</button></p>}
        <p><Link href="/"><button type="button" className="alt">العودة لقائمة الامتحانات</button></Link></p>
      </div>
    </div>
  );
}
