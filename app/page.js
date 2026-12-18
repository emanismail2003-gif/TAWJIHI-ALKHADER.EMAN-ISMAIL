'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

const BRANCHES = [
  { key: 'science', name: 'الفرع العلمي', icon: '🔬', a: '#4f46e5', b: '#06b6d4', desc: 'الرياضيات والفيزياء والكيمياء والأحياء' },
  { key: 'arts', name: 'الفرع الأدبي', icon: '📖', a: '#9333ea', b: '#ec4899', desc: 'اللغات والتاريخ والجغرافيا والعلوم الإنسانية' },
  { key: 'commerce', name: 'الفرع التجاري', icon: '💼', a: '#059669', b: '#f59e0b', desc: 'المحاسبة والاقتصاد وإدارة الأعمال' },
];
// أيقونة المادة حسب اسمها (للتجميل فقط)
const SUBJECT_ICONS = [
  [/رياض|math/i, '📐'], [/فيزياء/, '⚛️'], [/كيمياء/, '🧪'], [/أرض|ارض|جيولوج/, '🌋'], [/أحياء|احياء|علوم|بيولوج/, '🧬'],
  [/عربي|نحو|أدب|ادب|بلاغ/, '📚'], [/إنجليز|انجليز|english/i, '🔤'], [/تاريخ/, '🏛️'], [/جغراف/, '🌍'],
  [/إسلام|اسلام|دين|قرآن|قران/, '🕌'], [/حاسوب|حاسب|كمبيوتر|برمج|تكنولوج/, '💻'], [/محاسب/, '🧾'],
  [/اقتصاد|إقتصاد/, '📈'], [/إدارة|ادارة|أعمال|اعمال|تسويق/, '💼'], [/مال/, '💰'], [/فلسف|منطق/, '🧠'], [/نفس|اجتماع/, '👥'], [/ثقاف/, '🎓'],
];
const iconFor = s => (SUBJECT_ICONS.find(([re]) => re.test(s)) || [null, '📘'])[1];

export default function Home() {
  const [items, setItems] = useState(null), [branch, setBranch] = useState(null), [subject, setSubject] = useState(null), [err, setErr] = useState('');
  useEffect(() => { supabase.rpc('public_catalog').then(({ data, error }) => { if (error) setErr(error.message); setItems(data || []); }); }, []);
  const b = BRANCHES.find(x => x.key === branch);
  const inBranch = (items || []).filter(x => x.branch === branch);
  const subjects = [...new Set(inBranch.map(x => x.subject))];
  const exams = inBranch.filter(x => x.subject === subject);
  const accent = b ? { '--a': b.a, '--b': b.b } : {};

  return (
    <div className="wrap" style={{ maxWidth: 860 }}>
      <header className="hero">
        <div className="logo">🎓</div>
        <div><h1>منصة الامتحانات</h1><p>اختاري فرعكِ ثم مادتكِ وابدئي الامتحان</p></div>
      </header>
      {err && <p className="err">تعذّر تحميل الامتحانات: {err}</p>}
      {items === null && <p>جارٍ التحميل…</p>}

      {items && (<div className="crumbs">
        <button className="alt" onClick={() => { setBranch(null); setSubject(null); }}>🏠 الفروع</button>
        {b && <><span>←</span><button className="alt" onClick={() => setSubject(null)}>{b.name}</button></>}
        {subject && <><span>←</span><b style={{ color: 'var(--ink)' }}>{subject}</b></>}
      </div>)}

      {items && !branch && (<>
        <h2 className="sec">اختاري فرعكِ</h2>
        <div className="grid">
          {BRANCHES.map(x => { const c = items.filter(i => i.branch === x.key).length;
            return (<button key={x.key} className={`tile ${c ? '' : 'off'}`} style={{ '--a': x.a, '--b': x.b }} onClick={() => c && setBranch(x.key)}>
              <span className="ico">{x.icon}</span><b>{x.name}</b><em>{x.desc}</em>
              <small>{c ? `${c} امتحان متاح` : 'لا توجد امتحانات منشورة حالياً'}</small></button>); })}
        </div>
      </>)}

      {items && branch && !subject && (<>
        <h2 className="sec">اختاري المادة</h2>
        <div className="grid">
          {subjects.map(sj => (<button key={sj} className="tile" style={accent} onClick={() => setSubject(sj)}>
            <span className="ico">{iconFor(sj)}</span><b>{sj}</b>
            <small>{inBranch.filter(x => x.subject === sj).length} امتحان</small></button>))}
        </div>
      </>)}

      {items && branch && subject && (<>
        <h2 className="sec">اختاري الامتحان</h2>
        <div className="grid">
          {exams.map(x => (<Link key={x.slug} className="tile exam" style={accent} href={`/e/${x.slug}`}>
            <span className="ico">📝</span><b>{x.title}</b>
            <em>{x.grade ? `${x.grade} • ` : ''}{x.count} سؤال — بعد الاختيار اكتبي اسمكِ وابدئي</em>
            <span className="go">ابدئي الامتحان ←</span></Link>))}
        </div>
      </>)}

      <p style={{ marginTop: 32, fontSize: 14 }}><Link href="/login" style={{ color: 'var(--mute)' }}>دخول المعلمات والمديرة</Link></p>
    </div>
  );
}
