'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

const BRANCHES = [
  { key: 'science', name: 'الفرع العلمي', icon: '🔬' },
  { key: 'arts', name: 'الفرع الأدبي', icon: '📖' },
  { key: 'commerce', name: 'الفرع التجاري', icon: '💼' },
];

export default function Home() {
  const [items, setItems] = useState(null), [branch, setBranch] = useState(null), [subject, setSubject] = useState(null), [err, setErr] = useState('');
  useEffect(() => { supabase.rpc('public_catalog').then(({ data, error }) => { if (error) setErr(error.message); setItems(data || []); }); }, []);
  const b = BRANCHES.find(x => x.key === branch);
  const inBranch = (items || []).filter(x => x.branch === branch);
  const subjects = [...new Set(inBranch.map(x => x.subject))];
  const exams = inBranch.filter(x => x.subject === subject);

  return (
    <div className="wrap" style={{ maxWidth: 640 }}>
      <h1>منصة الامتحانات</h1>
      {err && <p className="err">تعذّر تحميل الامتحانات: {err}</p>}
      {items === null && <p>جارٍ التحميل…</p>}

      {items && (<div className="crumbs">
        <button className="alt" style={{ padding: '4px 12px' }} onClick={() => { setBranch(null); setSubject(null); }}>الفروع</button>
        {b && <><span>←</span><button className="alt" style={{ padding: '4px 12px' }} onClick={() => setSubject(null)}>{b.name}</button></>}
        {subject && <><span>←</span><b style={{ color: 'var(--ink)' }}>{subject}</b></>}
      </div>)}

      {items && !branch && (<>
        <h2>اختاري فرعكِ</h2>
        {BRANCHES.map(x => { const c = items.filter(i => i.branch === x.key).length;
          return <button key={x.key} className={`pick ${c ? '' : 'off'}`} onClick={() => c && setBranch(x.key)}>{x.icon} {x.name}
            <small>{c ? `${c} امتحان متاح` : 'لا توجد امتحانات منشورة حالياً'}</small></button>; })}
      </>)}

      {items && branch && !subject && (<>
        <h2>اختاري المادة</h2>
        {subjects.map(sj => <button key={sj} className="pick" onClick={() => setSubject(sj)}>{sj}
          <small>{inBranch.filter(x => x.subject === sj).length} امتحان</small></button>)}
      </>)}

      {items && branch && subject && (<>
        <h2>اختاري الامتحان</h2>
        {exams.map(x => <Link key={x.slug} className="pick" href={`/e/${x.slug}`}>{x.title}
          <small>{x.grade ? `${x.grade} • ` : ''}{x.count} سؤال — بعد الاختيار اكتبي اسمكِ وابدئي</small></Link>)}
      </>)}

      <p style={{ marginTop: 30, fontSize: 14 }}><Link href="/login" style={{ color: 'var(--mute)' }}>دخول المعلمات والمديرة</Link></p>
    </div>
  );
}
