'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import { supabase } from '@/lib/supabase';

export default function Results() {
  const { id } = useParams();
  const [ex, setEx] = useState(null), [rows, setRows] = useState([]), [qs, setQs] = useState([]);
  const [search, setSearch] = useState(''), [sort, setSort] = useState('score'), [open, setOpen] = useState(null), [det, setDet] = useState([]);
  useEffect(() => { (async () => {
    const { data: e } = await supabase.from('exams').select('*').eq('id', id).single(); setEx(e);
    const { data } = await supabase.from('attempts').select('*').eq('exam_id', id).eq('status', 'submitted'); setRows(data || []);
    const { data: q } = await supabase.from('questions').select('*').eq('exam_id', id).order('position'); setQs(q || []);
  })(); }, [id]);

  const pct = r => (r.total > 0 ? Math.round((r.score / r.total) * 1000) / 10 : 0);
  const list = rows.filter(r => r.student_name.includes(search.trim()))
    .sort((a, b) => sort === 'name' ? a.student_name.localeCompare(b.student_name, 'ar') : b.score - a.score);
  const table = () => list.map((r, i) => ({ 'الرقم': i + 1, 'اسم الطالبة': r.student_name, 'الصف': r.student_class || '', 'العلامة': r.score,
    'الدرجة الكلية': r.total, 'النسبة %': pct(r), 'صحيحة': r.correct_count, 'خاطئة': r.wrong_count, 'بلا إجابة': r.unanswered_count,
    'وقت التقديم': new Date(r.finished_at).toLocaleString('ar') }));
  function excel() { const ws = XLSX.utils.json_to_sheet(table()); ws['!views'] = [{ RTL: true }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'النتائج'); XLSX.writeFile(wb, `${ex.title}.xlsx`); }
  async function show(r) {
    if (open === r.id) return setOpen(null);
    const { data } = await supabase.from('answers').select('*').eq('attempt_id', r.id); setDet(data || []); setOpen(r.id);
  }
  if (!ex) return <div className="wrap">جارٍ التحميل…</div>;
  return (
    <div className="wrap">
      <div className="noprint"><Link href="/dashboard">← لوحة التحكم</Link></div>
      <h1>نتائج: {ex.title}</h1>
      <div className="row noprint">
        <input className="grow" placeholder="بحث باسم الطالبة" value={search} onChange={e => setSearch(e.target.value)} />
        <select style={{ width: 160 }} value={sort} onChange={e => setSort(e.target.value)}><option value="score">الأعلى علامة</option><option value="name">الاسم</option></select>
        <button onClick={excel} disabled={!rows.length}>تصدير Excel</button><button className="alt" onClick={() => window.print()}>تصدير PDF</button>
      </div>
      <div className="card" style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right' }}>
          <thead><tr>{['#', 'الطالبة', 'العلامة', '%', 'صحيحة', 'خاطئة', 'الوقت', ''].map(h => <th key={h} style={{ padding: 8, borderBottom: '2px solid var(--line)' }}>{h}</th>)}</tr></thead>
          <tbody>{list.map((r, i) => (<>
            <tr key={r.id}><td>{i + 1}</td><td>{r.student_name} {r.student_class && `(${r.student_class})`}</td><td>{r.score}/{r.total}</td><td>{pct(r)}%</td>
              <td>{r.correct_count}</td><td>{r.wrong_count}</td><td>{new Date(r.finished_at).toLocaleString('ar')}</td>
              <td className="noprint"><button className="alt" onClick={() => show(r)}>الإجابات</button></td></tr>
            {open === r.id && <tr key={r.id + 'd'}><td colSpan={8} style={{ background: '#f8faff', padding: 10 }}>
              {qs.map(q => { const a = det.find(x => x.question_id === q.id); const ok = a?.chosen_index === q.correct_index;
                return <div key={q.id} style={{ marginBottom: 8 }}><b>{q.position}. {q.text}</b><br />
                  <span style={{ color: a?.chosen_index == null ? 'var(--mute)' : ok ? 'var(--ok)' : 'var(--bad)' }}>
                    إجابتها: {a?.chosen_index == null ? 'لم تُجب' : q.options[a.chosen_index]}</span>
                  {!ok && <span> — الصحيحة: {q.options[q.correct_index]}</span>}</div>; })}</td></tr>}</>))}
          </tbody></table>
        {!rows.length && <p>لا توجد نتائج بعد.</p>}
      </div></div>);
}
