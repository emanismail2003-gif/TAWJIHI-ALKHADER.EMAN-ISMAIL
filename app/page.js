'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { destination } from '@/lib/guard';

const ADMIN_EMAIL = 'emanismail2003@gmail.com';
const INTERNAL_PASS = 'TeacherInternal#2026!';

const BRANCHES = [
  { id: 'all', label: 'الكل' },
  { id: 'علمي', label: '🔬 العلمي' },
  { id: 'أدبي', label: '📚 الأدبي' },
  { id: 'تجاري', label: '💼 التجاري' },
];

export default function Home() {
  const r = useRouter();
  const [role, setRole] = useState(null); // null = شاشة الاختيار | 'student' = قائمة الامتحانات | 'teacher' = دخول المعلمين
  const [exams, setExams] = useState([]);
  const [loadingExams, setLoadingExams] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState('all');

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
    setSelectedBranch('all');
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

  // تصفية ذكية تدعم الفروع المنفردة والمشتركة بين فرعين أو جميع الفروع
  const filteredExams = exams.filter((ex) => {
    if (selectedBranch === 'all') return true;
    const text = `${ex.grade || ''} ${ex.title || ''}`.trim();

    // 1. إذا كان الامتحان مشتركاً لجميع الفروع أو لم يُحدد له فرع معين
    if (!ex.grade?.trim() || text.includes('مشترك') || text.includes('جميع') || text.includes('عام')) {
      return true;
    }

    // 2. توحيد الهمزات لكلمة (أدبي / ادبي) لضمان الدقة
    const normalizedText = text.replace(/أدبي/g, 'ادبي');
    const normalizedBranch = selectedBranch.replace(/أدبي/g, 'ادبي');

    // يظهر الامتحان إذا ذُكر اسم الفرع ضمن النص (مثل: "علمي وادبي" سيظهر في العلمي وفي الأدبي)
    return normalizedText.includes(normalizedBranch);
  });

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
              تصفّح الامتحانات حسب الفرع (علمي، أدبي، تجاري، والمشتركة) وابدأ الحل مباشرة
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

  // 2. واجهة الطالب (مقسمة إلى علمي وأدبي وتجاري + المشترك)
  if (role === 'student') {
    return (
      <div className="wrap" style={{ maxWidth: 760 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h1 style={{ margin: 0 }}>الامتحانات المتاحة</h1>
          <button type="button" onClick={() => setRole(null)} style={{ background: '#64748b' }}>
            العودة للرئيسية
          </button>
        </div>

        {/* أزرار اختيار الفرع */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
          {BRANCHES.map((b) => {
            const active = selectedBranch === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedBranch(b.id)}
                style={{
                  background: active ? '#2563eb' : '#e2e8f0',
                  color: active ? '#ffffff' : '#1e293b',
                  fontWeight: active ? 'bold' : 'normal',
                  padding: '8px 16px',
                  borderRadius: 8,
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                {b.label}
              </button>
            );
          })}
        </div>

        {loadingExams ? (
          <div className="card"><p>جاري تحميل الامتحانات المتاحة...</p></div>
        ) : filteredExams.length === 0 ? (
          <div className="card">
            <p style={{ margin: 0 }}>
              {selectedBranch === 'all'
                ? 'لا توجد امتحانات منشورة حالياً. يرجى المحاولة لاحقاً.'
                : `لا توجد امتحانات منشورة للفرع (${selectedBranch}) حالياً.`}
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 14 }}>
            {filteredExams.map((ex) => (
              <div key={ex.slug} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <h3 style={{ margin: '0 0 6px' }}>{ex.title}</h3>
                  <p style={{ margin: 0, fontSize: 14, color: 'var(--mute)' }}>
                    {ex.grade ? `الفرع: ${ex.grade} • ` : 'مشترك لجميع الفروع • '}
                    {ex.subject ? `المادة: ${ex.subject} • ` : ''}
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
