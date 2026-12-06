# منصة الامتحانات — البدء من جديد (6 خطوات فقط)

## 1) مشروع Supabase جديد
supabase.com ← New project ← اكتبي اسماً وكلمة مرور لقاعدة البيانات ← انتظري حتى يجهز المشروع (دقيقة أو دقيقتان).

## 2) تشغيل ملف الإعداد (ملف واحد)
1. افتحي الملف `setup_fresh.sql` بأي محرر نصوص (Notepad).
2. انزلي إلى آخره وغيّري **ثلاث قيم فقط**: بريدكِ، وكلمة مرور المديرة (8 أحرف فأكثر)، والاسم.
3. انسخي الملف **كاملاً** ← في Supabase: SQL Editor ← New query ← الصقي ← **Run**.
4. يجب أن يظهر في النتيجة بريدكِ مع دور `admin`. هذا هو حساب المديرة.

## 3) جمع القيم الثلاث من Supabase
| ماذا | أين تجدينه |
|---|---|
| **الرابط** | Project Settings ← General ← **Project ID**، ثم اكتبي: `https://` + المعرّف + `.supabase.co` |
| **anon** | Project Settings ← API Keys ← تبويب **Legacy** ← `anon public` ← Copy |
| **service_role** | نفس المكان ← `service_role` ← Reveal ← Copy (سري جداً، لا ترسليه لأحد) |

## 4) رفع المشروع على GitHub
فكّي ضغط الملف، وأنشئي مستودعاً جديداً على github.com، وارفعي **محتويات** مجلد `exam-platform` (يجب أن يظهر `package.json` مباشرة في أول المستودع).

## 5) النشر على Vercel
vercel.com ← Add New ← Project ← اختاري المستودع ← قبل الضغط على Deploy افتحي **Environment Variables** وأضيفي:
- `NEXT_PUBLIC_SUPABASE_URL` = الرابط
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` = مفتاح anon (إن رفض Vercel الاسم بسبب تحذير، استخدمي الاسم `NEXT_PUBLIC_SUPABASE_ANON`)
- `SUPABASE_SERVICE_ROLE_KEY` = مفتاح service_role (بلا NEXT_PUBLIC)

ثم **Deploy**. التحذير الأحمر عن «public prefix» يخص المفاتيح العلنية فقط وهو طبيعي.

## 6) الدخول
افتحي رابط موقعكِ من زر **Visit** وأضيفي `/login`، وسجّلي بالبريد وكلمة المرور من الخطوة 2. تفتح لوحة المديرة `/admin`، ومنها تضيفين المعلمين.

---
**مهم:** من Supabase ← Authentication ← Sign In / Providers عطّلي «Allow new users to sign up». وأبقي مزوّد **Email** مفعّلاً.

**لتفريغ مشروع قديم بدل إنشاء جديد:** شغّلي `reset_optional.sql` أولاً (يحذف كل البيانات!) ثم `setup_fresh.sql`.
