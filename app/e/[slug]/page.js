'use client';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import ExamResult, { renderOptionContent } from './ExamResult';

const ERR = { exam_unavailable: 'هذا الامتحان غير متاح حالياً.', already_submitted: 'لقد قدّمتِ هذا الامتحان مسبقاً.', name_required: 'اكتبي الاسم الكامل.' };
const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function StudentExam() {
  const { slug } = useParams();
  const key = `attempt:${slug}`;
  const tok = useRef(null), deadline = useRef(0), busy = useRef(false);
  const [phase, setPhase] = useState('loading');
  const [info, setInfo] = useState(null), [err, setErr] = useState('');
  const [form, setForm] = useState({ name: '', cls: '' });
  const [q, setQ] = useState(null), [pos, setPos] = useState(1), [left, setLeft] = useState(0);
  const [prog, setProg] = useState([]), [result, setResult] = useState(null), [notice, setNotice] = useState(''), [rev, setRev] = useState(null);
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
    deadline.current = performance.now() + data.remaining * 1000;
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
        <h1>{info.title}</h1><p style={{ color: 'var(--mute)' }}>{info.subject} {info.grade} • {n} سؤال</p>
        <label>الاسم الكامل</label><input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
        {info.ask_class && <><label>الصف / الشعبة</label><input required value={form.cls} onChange={e => setForm({ ...form, cls: e.target.value })} /></>}
        <p style={{ fontSize: 14 }}>لكل سؤال وقت محدد، وينتقل الامتحان تلقائياً عند انتهائه.</p>
        {err && <p className="err">{err}</p>}<button style={{ width: '100%', padding: 14 }}>بدء الامتحان</button>
      </form>
    </div>
  );

  if (phase === 'result') {
    return <ExamResult result={result} rev={rev} allowRetake={info?.allow_retake} onRetake={() => { localStorage.removeItem(key); setForm({ name: '', cls: '' }); setPhase('intro'); }} />;
  }

  const Nav = () => (
    <div className="card noprint"><div className="nav">{Array.from({ length: n }, (_, i) => {
      const p = prog[i] || {}; const cls = [p.answered && 'answered', p.flagged && 'flagged', p.expired && !p.answered && 'expired', phase === 'exam' && pos === i + 1 && 'cur'].filter(Boolean).join(' ');
      return <button type="button" key={i} className={cls} onClick={() => open(i + 1)}>{i + 1}</button>;
    })}</div><p style={{ fontSize: 13, color: 'var(--mute)', marginBottom: 0 }}>
      <span className="dot" style={{ background: 'var(--ok)' }} /> مُجاب &nbsp;
      <span className="dot" style={{ background: 'var(--warn)' }} /> للمراجعة &nbsp;
      <span className="dot" style={{ background: '#cbd5e1' }} /> انتهى وقته
    </p></div>
  );

  if (phase === 'review') return (
    <div className="wrap"><h1>مراجعة قبل التسليم</h1><Nav />
      <div className="card"><p>أجبتِ عن <b>{prog.filter(p => p.answered).length}</b> من <b>{n}</b> سؤال. اضغطي على رقم أي سؤال لم يتنهِ وقته لتعديله، أو سلّمي الامتحان.</p>
        <button type="button" className="ok" style={{ padding: 14, width: '100%' }} onClick={() => confirm('هل أنتِ متأكدة من تسليم الامتحان؟') && finish()}>تسليم الامتحان النهائي</button>
      </div>
    </div>
  );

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
