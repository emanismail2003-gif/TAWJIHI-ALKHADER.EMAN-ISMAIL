'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { destination } from '@/lib/guard';

const ADMIN_EMAIL = 'emanismail2003@gmail.com';
const INTERNAL_PASS = 'TeacherInternal#2026!';

const BRANCHES = [
  { id: 'علمي', label: 'الفرع العلمي', icon: '🔬', desc: 'الفيزياء، الكيمياء، الأحياء، الرياضيات، والمواد المشتركة', gradient: 'linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%)', shadow: '0 10px 20px -5px rgba(37, 99, 235, 0.35)' },
  { id: 'أدبي', label: 'الفرع الأدبي', icon: '📚', desc: 'التاريخ، الجغرافيا، الدراسات الإسلامية، اللغة العربية، والمشتركة', gradient: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)', shadow: '0 10px 20px -5px rgba(109, 40, 217, 0.35)' },
  { id: 'تجاري', label: 'الفرع التجاري', icon: '💼', desc: 'المحاسبة، الإدارة والاقتصاد، المشاريع، والمواد المشتركة', gradient: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', shadow: '0 10px 20px -5px rgba(5, 150, 105, 0.35)' },
];

const SUBJECT_THEMES = [
  { bg: '#eff6ff', border: '#bfdbfe', text: '#1d4ed8', badge: '#2563eb' },
  { bg: '#f5f3ff', border: '#ddd6fe', text: '#6d28d9', badge: '#7c3aed' },
  { bg: '#ecfdf5', border: '#a7f3d0', text: '#047857', badge: '#10b981' },
  { bg: '#fffbeb', border: '#fde68a', text: '#b45309', badge: '#f59e0b' },
  { bg: '#fff1f2', border: '#fecdd3', text: '#be123c', badge: '#f43f5e' },
  { bg: '#f0fdfa', border: '#99f6e4', text: '#0f766e', badge: '#14b8a6' },
];

export default function Home() {
  const r = useRouter();
  const [role, setRole] = useState(null);
  const [exams, setExams] = useState([]);
  const [loadingExams, setLoadingExams] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [f, setF] = useState({ email: '', password: '' });
  const [msg, setMsg] = useState('');

  const isAdmin = f.email.trim().toLowerCase() === ADMIN_EMAIL;

  async function go() {
    const d = await destination();
    if (d === null) return setMsg('هذا الحساب غير مفعّل. تواصلي مع مديرة المنصة.');
    if (d !== '/') r.replace(d);
  }

  useEffect(() => {
    if (location.search.includes('disabled')) {
      setRole('teacher');
      setMsg('هذا الحساب غير مفعّل. تواصلي مع مديرة المنصة.');
    } else if (location.pathname === '/login') {
      setRole('teacher');
      go();
    } else {
      go();
    }
  }, []);

  async function openStudentPortal() {
    setRole('student');
    setSelectedBranch(null);
    setSelectedSubject(null);
    setLoadingExams(true);
    const { data, error } = await supabase.rpc('list_published_exams');
    if (!error && Array.isArray(data)) setExams(data);
    setLoadingExams(false);
  }

  async function submitTeacher(e) {
    e.preventDefault();
    setMsg('');
    const email = f.email.trim().toLowerCase();
    const password = isAdmin ? f.password : INTERNAL_PASS;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const m = (error.message || '').toLowerCase();
      if (m.includes('banned')) return setMsg('هذا الحساب غير مفعّل.');
      if (m.includes('invalid login credentials')) {
        return setMsg(isAdmin ? 'كلمة المرور غير صحيحة.' : 'هذا البريد غير مسجّل كمعلم معتمد. تواصلي مع مديرة المنصة.');
      }
      return setMsg(`تعذّر الدخول. تفاصيل الخطأ: ${error.message}`);
    }
    go();
  }

  const branchExams = selectedBranch
    ? exams.filter((ex) => {
        const text = `${ex.grade || ''} ${ex.title || ''}`.trim();
        if (!ex.grade?.trim() || text.includes('مشترك') || text.includes('جميع') || text.includes('عام')) return true;
        return text.replace(/أدبي/g, 'ادبي').includes(selectedBranch.replace(/أدبي/g, 'ادبي'));
      })
    : [];

  const subjectsMap = {};
  branchExams.forEach((ex) => {
    const subjName = (ex.subject || '').trim() || 'مواد عامة';
    if (!subjectsMap[subjName]) subjectsMap[subjName] = [];
    subjectsMap[subjName].push(ex);
  });
  const availableSubjects = Object.keys(subjectsMap);
  const subjectExams = selectedSubject ? subjectsMap[selectedSubject] || [] : [];
  if (!role) {
    return (
      <div className="wrap" style={{ maxWidth: 540, textAlign: 'center', marginTop: 40 }}>
        <h1 style={{ fontSize: 28, marginBottom: 8 }}>منصة الامتحانات الإلكترونية</h1>
        <p style={{ color: 'var(--mute)', marginBottom: 28 }}>اختاري بوابة الدخول للمتابعة</p>
        <div style={{ display: 'grid', gap: 18 }}>
          <div onClick={openStudentPortal} style={{ cursor: 'pointer', padding: '28px 24px', borderRadius: 16, background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)', color: '#fff', boxShadow: '0 12px 24px -6px rgba(37, 99, 235, 0.4)' }}>
            <h2 style={{ margin: '0 0 8px', fontSize: 22, color: '#fff' }}>🎓 دخول طالب</h2>
            <p style={{ margin: 0, opacity: 0.9, fontSize: 14 }}>اختر تخصصك، ثم مادتك الدراسية، وابدأ حل الامتحانات مباشرة</p>
          </div>
          <div onClick={() => setRole('teacher')} style={{ cursor: 'pointer', padding: 24, borderRadius: 16, background: '#ffffff', border: '2px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.04)' }}>
            <h2 style={{ margin: '0 0 8px', fontSize: 20, color: '#1e293b' }}>👩‍🏫 دخول معلم / إدارة</h2>
            <p style={{ margin: 0, color: 'var(--mute)', fontSize: 14 }}>إنشاء الاختبارات وإدارة الأسئلة ومتابعة نتائج الطلبة</p>
          </div>
        </div>
      </div>
    );
  }

  if (role === 'student') {
    const currentBranchObj = BRANCHES.find((b) => b.id === selectedBranch);
    return (
      <div className="wrap" style={{ maxWidth: 780 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 24 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 24 }}>
              {!selectedBranch ? 'اختاري التخصص الدراسي' : !selectedSubject ? `مواد ${currentBranchObj?.label}` : `امتحانات مادة: ${selectedSubject}`}
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--mute)' }}>
              {!selectedBranch ? 'اضغطي على تخصصك لعرض المواد المتاحة' : !selectedSubject ? 'تظهر هنا المواد التي تحتوي على امتحانات منشورة فقط' : `${currentBranchObj?.label} • عدد الامتحانات: ${subjectExams.length}`}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {selectedSubject && <button type="button" onClick={() => setSelectedSubject(null)} style={{ background: '#3b82f6' }}>← المواد</button>}
            {selectedBranch && !selectedSubject && <button type="button" onClick={() => setSelectedBranch(null)} style={{ background: '#3b82f6' }}>← التخصصات</button>}
            <button type="button" onClick={() => setRole(null)} style={{ background: '#64748b' }}>الرئيسية</button>
          </div>
        </div>

        {loadingExams ? (
          <div className="card" style={{ textAlign: 'center', padding: 30 }}><p style={{ margin: 0 }}>جاري تحميل بيانات المنصة...</p></div>
        ) : !selectedBranch ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 18 }}>
            {BRANCHES.map((b) => (
              <div key={b.id} onClick={() => setSelectedBranch(b.id)} style={{ cursor: 'pointer', padding: '28px 20px', borderRadius: 18, background: b.gradient, color: '#ffffff', boxShadow: b.shadow, textAlign: 'center', display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: 170 }}>
                <div style={{ fontSize: 40, marginBottom: 10 }}>{b.icon}</div>
                <h2 style={{ margin: '0 0 8px', fontSize: 22, color: '#ffffff' }}>{b.label}</h2>
                <p style={{ margin: 0, fontSize: 13, opacity: 0.92, lineHeight: 1.5 }}>{b.desc}</p>
              </div>
            ))}
          </div>
        ) : !selectedSubject ? (
          availableSubjects.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 32 }}>
              <p style={{ marginBottom: 16 }}>لا توجد مواد مضاف لها امتحانات في <b>{currentBranchObj?.label}</b> حالياً.</p>
              <button type="button" onClick={() => setSelectedBranch(null)}>اختيار تخصص آخر</button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 16 }}>
              {availableSubjects.map((subj, idx) => {
                const theme = SUBJECT_THEMES[idx % SUBJECT_THEMES.length];
                const count = subjectsMap[subj].length;
                return (
                  <div key={subj} onClick={() => setSelectedSubject(subj)} style={{ cursor: 'pointer', padding: '22px 18px', borderRadius: 16, background: theme.bg, border: `2px solid ${theme.border}`, textAlign: 'center', boxShadow: '0 4px 10px rgba(0,0,0,0.03)' }}>
                    <h3 style={{ margin: '0 0 12px', fontSize: 19, color: theme.text }}>📖 {subj}</h3>
                    <span style={{ display: 'inline-block', padding: '4px 14px', borderRadius: 999, background: theme.badge, color: '#ffffff', fontSize: 13, fontWeight: 'bold' }}>
                      {count === 1 ? 'امتحان واحد' : count === 2 ? 'امتحانان' : `${count} امتحانات`}
                    </span>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <div style={{ display: 'grid', gap: 14 }}>
            {subjectExams.map((ex) => (
              <div key={ex.slug} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, borderRight: '5px solid #2563eb' }}>
                <div>
                  <h3 style={{ margin: '0 0 6px', fontSize: 18 }}>{ex.title}</h3>
                  <p style={{ margin: 0, fontSize: 14, color: 'var(--mute)' }}>
                    {ex.grade ? `الفئة: ${ex.grade} • ` : 'مشترك لجميع الفروع • '}
                    عدد الأسئلة: <b>{ex.questions_count}</b> • المعلم: {ex.teacher}
                  </p>
                </div>
                <Link href={`/e/${ex.slug}`} style={{ textDecoration: 'none' }}>
                  <button type="button">ابدأ الامتحان</button>
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="wrap" style={{ maxWidth: 420 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h1 style={{ margin: 0 }}>منصة الامتحانات</h1>
        <button type="button" onClick={() => { setRole(null); setMsg(''); }} style={{ background: '#64748b' }}>رجوع</button>
      </div>
      <form className="card" onSubmit={submitTeacher}>
        <h2>دخول المعلمين المعتمدين</h2>
        <label>البريد الإلكتروني</label>
        <input type="email" required value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
        {isAdmin && (
          <>
            <label>كلمة المرور (خاصة بالمديرة)</label>
            <input type="password" required value={f.password} onChange={e => setF({ ...f, password: e.target.value })} />
          </>
        )}
        {msg && <p className="err">{msg}</p>}
        <button style={{ width: '100%' }}>دخول</button>
        <p style={{ fontSize: 13, color: 'var(--mute)' }}>الحسابات تُنشأ من قبل مديرة المنصة فقط.</p>
      </form>
    </div>
  );
}
