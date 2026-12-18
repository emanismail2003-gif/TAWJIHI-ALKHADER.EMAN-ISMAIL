'use client';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { dprops, getDirs } from '@/lib/dir';

const ERR = { exam_unavailable: 'هذا الامتحان غير متاح حالياً.', already_submitted: 'لقد قدّمتِ هذا الامتحان مسبقاً.', name_required: 'اكتبي الاسم الكامل.' };
const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export default function StudentExam() {
  const { slug } = useParams();
  const key = `attempt:${slug}`;
  const tok = useRef(null), deadline = useRef(0), busy = useRef(false);
  const [phase, setPhase] = useState('loading');
  const [info, setInfo] = useState(null), [err, setErr] = useState('');
  const [form, setForm] = useState({ name: '', cls: '' });
  const [q, setQ] = useState(null), [pos, setPos] = useState(1), [left, setLeft] = useState(0);
  const [prog, setProg] = useState([]), [result, setResult] = useState(null), [notice, setNotice] = useState(''), [rev, setRev] = useState(null), [ri, setRi] = useState(0);
  const n = info?.count || 0;
  const rpc = (fn, a) => supabase.rpc(fn, a);

  async function refresh() { const { data } = await rpc('get_progress', { p_token: tok.current }); setProg(data || []); return data || []; }
  async function finish() {
    const { data, error } = await rpc('finish_attempt', { p_token: tok.current });
    if (error) return setErr(error.message);
    setResult(data);
    const { data: rv } = await rpc('get_review', { p_token: tok.current }); setRev(rv); setPhase('result');
  }
  async function open(p) {
    const { data, error } = await rpc('get_question', { p_token: tok.current, p_pos: p });
    if (error) return setErr(error.message);
    if (data.submitted || data.time_up) return finish();
    deadline.current = performance.now() + data.remaining * 1000;   // مقياس رتيب: لا يتأثر بتغيير ساعة الجهاز
    busy.current = false; setQ(data); setPos(p); setLeft(data.remaining); setPhase('exam'); refresh();
  }
  async function begin(t) {
    tok.current = t; localStorage.setItem(key, t);
    const pr = await refresh(); const first = pr.find(x => !x.opened);
    if (first) open(first.position); else { setPhase('review'); }
  }

  useEffect(() => {
    (async () => {
      const { data } = await rpc('public_exam', { p_slug: slug });
      if (!data || data.status !== 'published') { setErr(ERR.exam_unavailable); return setPhase('error'); }
      setInfo(data);
      const t = localStorage.getItem(key);
      if (t) { tok.current = t; const { data: p, error } = await rpc('get_progress', { p_token: t });
        if (!error && p?.length) return begin(t); localStorage.removeItem(key); }
      setPhase('intro');
    })();
  }, [slug]);

  // المؤقت
  useEffect(() => {
    if (phase !== 'exam' || !q) return;
    const id = setInterval(() => {
      const l = Math.max(0, Math.ceil((deadline.current - performance.now()) / 1000));
      setLeft(l);
      if (l === 0 && !q.locked && !busy.current) {
        busy.current = true; setQ(x => ({ ...x, locked: true }));
        setNotice('انتهى وقت السؤال، تم الانتقال تلقائياً.'); setTimeout(() => setNotice(''), 2500);
        pos < n ? open(pos + 1) : setPhase('review');
      }
    }, 250);
    return () => clearInterval(id);
  }, [phase, q, pos, n]);

  async function start(e) {
    e.preventDefault(); setErr('');
    const { data, error } = await rpc('start_attempt', { p_slug: slug, p_name: form.name, p_class: info.ask_class ? form.cls : null });
    if (error) return setErr(ERR[error.message.replace(/^.*?(exam_unavailable|already_submitted|name_required).*$/, '$1')] || error.message);
    begin(data);
  }
  async function choose(i) {
    if (q.locked) return;
    setQ({ ...q, chosen: i });
    await rpc('save_answer', { p_token: tok.current, p_question_id: q.id, p_chosen: i }); refresh();
  }
  async function flag() {
    setQ({ ...q, flagged: !q.flagged });
    await rpc('save_answer', { p_token: tok.current, p_question_id: q.id, p_chosen: null, p_flagged: !q.flagged }); refresh();
  }

  if (phase === 'loading') return <div className="wrap">جارٍ التحميل…</div>;
  if (phase === 'error') return <div className="wrap"><div className="card err">{err}</div></div>;

  if (phase === 'intro') return (
    <div className="wrap" style={{ maxWidth: 480 }}>
      <form className="card" onSubmit={start}>
        <a href="/" style={{ fontSize: 14 }}>← كل الامتحانات</a><h1>{info.title}</h1><p style={{ color: 'var(--mute)' }}>{info.subject} {info.grade} • {n} سؤال</p>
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
      {rev && rev.mode !== 'score_only' && <button style={{ padding: 14 }} onClick={() => { setRi(0); setPhase('feedback'); }}>مراجعة إجاباتي</button>}
      <p style={{ marginTop: 14 }}><a className="btn alt" href="/" style={{ padding: '12px 24px' }}>🏠 العودة إلى قائمة الامتحانات</a></p>
      {info?.allow_retake && <p><button className="alt" onClick={() => { localStorage.removeItem(key); setForm({ name: '', cls: '' }); setPhase('intro'); }}>تقديم محاولة جديدة</button></p>}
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
        <div className="card qcard">
          <b>السؤال {ri + 1} من {items.length}</b>
          <h2 style={{ lineHeight: 1.7 }} {...dprops(getDirs(it.dirs).q)}>{it.text}</h2>
          {it.image_url && <img src={it.image_url} alt="" style={{ maxWidth: '100%', maxHeight: 260, borderRadius: 10 }} />}
          {it.chosen == null && <p className="err"><b>○ لم تجيبي عن هذا السؤال</b> — الإجابة الصحيحة موضّحة باللون الأخضر.</p>}
          {it.options.map((o, i) => {
            const right = i === it.correct, mine = i === it.chosen;
            return (<div key={i} className={`choice ${right ? 'rv-ok' : mine ? 'rv-bad' : ''}`} style={{ cursor: 'default' }}>
              <div style={{ flex: 1 }}>{(it.option_images || [])[i] && <img src={it.option_images[i]} alt="" style={{ display: 'block', maxWidth: '100%', maxHeight: 180, borderRadius: 8, marginBottom: o ? 6 : 0 }} />}{o && <span {...dprops(getDirs(it.dirs).o[i])}>{o}</span>}</div>
              {right && <span className="tag" style={{ color: 'var(--ok)' }}>✓ الإجابة الصحيحة{mine ? ' (اختيارك)' : ''}</span>}
              {mine && !right && <span className="tag" style={{ color: 'var(--bad)' }}>✗ اختيارك</span>}
            </div>);
          })}
          {withExp && it.explanation && <div className="expl"><b>التفسير:</b> <span {...dprops(getDirs(it.dirs).e)}>{it.explanation}</span></div>}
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
      return <button key={i} className={cls} onClick={() => open(i + 1)}>{p.flagged ? '⚑ ' : ''}{i + 1}</button>;
    })}</div>
      <p style={{ fontSize: 13, color: 'var(--mute)', margin: '8px 0 0' }}>أخضر = تمت الإجابة • ⚑ = للمراجعة • رمادي = انتهى وقته • أبيض = بلا إجابة</p></div>);

  if (phase === 'review') {
    const a = prog.filter(x => x.answered).length, f = prog.filter(x => x.flagged).length;
    return (<div className="wrap"><h1>المراجعة النهائية</h1><Nav />
      <div className="card"><p>تمت الإجابة: <b>{a}</b> • بلا إجابة: <b>{n - a}</b> • عليها علامة: <b>{f}</b></p>
        <p style={{ color: 'var(--mute)' }}>يمكنك الرجوع إلى سؤال لم ينتهِ وقته، أما الأسئلة التي انتهى وقتها فمغلقة.</p>
        <button className="ok" style={{ padding: 14 }} onClick={() => confirm('تسليم الامتحان نهائياً؟') && finish()}>تسليم الامتحان</button></div></div>);
  }

  return (
    <div className="wrap">
      <div className="card row between">
        <div><b>{info.title}</b><div style={{ color: 'var(--mute)' }}>السؤال {pos} من {n}</div></div>
        <div className={`timer ${left <= 10 ? 'low' : ''}`}>⏱ {fmt(left)}</div>
      </div>
      {notice && <div className="card" style={{ background: '#fff2d6' }}>{notice}</div>}
      <Nav />
      <div className="card qcard">
        <div className="row between"><h2 style={{ lineHeight: 1.7 }} {...dprops(getDirs(q.dirs).q)}>{q.text}</h2>
          <button className={q.flagged ? '' : 'alt'} onClick={flag}>⚑ {q.flagged ? 'إزالة العلامة' : 'للمراجعة'}</button></div>
        {q.image_url && <img src={q.image_url} alt="" style={{ maxWidth: '100%', maxHeight: 260, borderRadius: 10 }} />}
        {q.locked && <p className="err">انتهى وقت هذا السؤال ولا يمكن تغيير إجابته.</p>}
        {q.options.map((o, i) => (
          <label key={i} className={`choice ${q.chosen === i ? 'sel' : ''} ${q.locked ? 'dis' : ''}`}>
            <input type="radio" name="opt" checked={q.chosen === i} disabled={q.locked} onChange={() => choose(i)} /><div style={{ flex: 1 }}>{(q.option_images || [])[i] && <img src={q.option_images[i]} alt="" style={{ display: 'block', maxWidth: '100%', maxHeight: 180, borderRadius: 8, marginBottom: o ? 6 : 0 }} />}{o && <span {...dprops(getDirs(q.dirs).o[i])}>{o}</span>}</div></label>))}
      </div>
      <div className="row between">
        <button className="alt" disabled={pos <= 1} onClick={() => open(pos - 1)}>→ السابق</button>
        {pos < n ? <button onClick={() => open(pos + 1)}>التالي ←</button> : <button className="ok" onClick={() => setPhase('review')}>مراجعة وتسليم</button>}
      </div>
    </div>);
}
