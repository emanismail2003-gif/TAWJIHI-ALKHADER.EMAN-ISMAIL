'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { destination } from '@/lib/guard';

const ADMIN_EMAIL = 'emanismail2003@gmail.com';
const INTERNAL_PASS = 'TeacherInternal#2026!';

export default function Home() {
  const r = useRouter();
  const [role, setRole] = useState(null); // null = شاشة الاختيار | 'student' = قائمة الامتحانات | 'teacher' = دخول المعلمين
  const [exams, setExams] = useState([]);
  const [loadingExams, setLoadingExams] = useState(false);

  // بيانات دخول المعلم/المديرة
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

  // 1. شاشة الاختيار الرئيسية (طالب أم معلم)
  if (!role) {
    return (
      <div className="wrap" style={{ maxWidth: 520, textAlign: 'center', marginTop: 40 }}>
        <h1>منصة الامتحانات الإلكترونية</h1>
        <p style={{ color: 'var(--mute)', marginBottom: 24 }}>اختاري طريقة الدخول للمتابعة</p>
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="card" style={{ cursor: 'pointer', padding: 24 }} onClick={openStudentPortal}>
            <h2 style={{ margin: '0 0 8px' }}>🎓 دخول طالب</h2>
            <p style={{ margin: 0, color: 'var(--mute)', fontSize: 14 }}>
              تصفّح جميع الامتحانات المتاحة على المنصة وابدأ الحل مباشرة
            </p>
          </div>

          <div className="card" style={{ cursor: 'pointer', padding: 24 }} onClick={() => setRole('teacher')}>
            <h2 style={{ margin: '0 0 8px' }}>👩‍🏫 دخول معلم / إدارة</h2>
            <p style={{ margin: 0, color: 'var(--mute)', fontSize: 14 }}>
              إنشاء الاختبارات وإدارة الأسئلة ومتابعة نتائج الطلبة
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 2. واجهة الطالب (عرض كل الامتحانات المنشورة)
  if (role === 'student') {
    return (
      <div className="wrap" style={{ maxWidth: 720 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h1 style={{ margin: 0 }}>الامتحانات المتاحة</h1>
          <button type="button" onClick={() => setRole(null)} style={{ background: '#64748b' }}>
            العودة للرئيسية
          </button>
        </div>

        {loadingExams ? (
          <div className="card"><p>جاري تحميل الامتحانات المتاحة...</p></div>
        ) : exams.length === 0 ? (
          <div className="card">
            <p style={{ margin: 0 }}>لا توجد امتحانات منشورة حالياً. يرجى المحاولة لاحقاً.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 14 }}>
            {exams.map((ex) => (
              <div key={ex.slug} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <h3 style={{ margin: '0 0 6px' }}>{ex.title}</h3>
                  <p style={{ margin: 0, fontSize: 14, color: 'var(--mute)' }}>
                    {ex.subject ? `المادة: ${ex.subject} • ` : ''}
                    {ex.grade ? `الصف: ${ex.grade} • ` : ''}
                    عدد الأسئلة: {ex.questions_count} • المعلم: {ex.teacher}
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

  // 3. واجهة دخول المعلمين والمديرة
  return (
    <div className="wrap" style={{ maxWidth: 420 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h1 style={{ margin: 0 }}>منصة الامتحانات</h1>
        <button type="button" onClick={() => { setRole(null); setMsg(''); }} style={{ background: '#64748b' }}>
          رجوع
        </button>
      </div>
      <form className="card" onSubmit={submitTeacher}>
        <h2>دخول المعلمين المعتمدين</h2>
        <label>البريد الإلكتروني</label>
        <input
          type="email"
          required
          value={f.email}
          onChange={e => setF({ ...f, email: e.target.value })}
        />
        {isAdmin && (
          <>
            <label>كلمة المرور (خاصة بالمديرة)</label>
            <input
              type="password"
              required
              value={f.password}
              onChange={e => setF({ ...f, password: e.target.value })}
            />
          </>
        )}
        {msg && <p className="err">{msg}</p>}
        <button style={{ width: '100%' }}>دخول</button>
        <p style={{ fontSize: 13, color: 'var(--mute)' }}>الحسابات تُنشأ من قبل مديرة المنصة فقط.</p>
      </form>
    </div>
  );
}
