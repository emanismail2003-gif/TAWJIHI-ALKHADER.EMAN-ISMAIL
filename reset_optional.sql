-- ⚠️ يحذف كل بيانات المنصة وكل المستخدمين نهائياً. استخدميه فقط إن أردتِ تفريغ مشروع Supabase الحالي بدل إنشاء مشروع جديد.
drop trigger if exists a_block_unapproved_signup on auth.users;
drop trigger if exists on_auth_user_created on auth.users;
drop table if exists answers, attempts, questions, exams, profiles cascade;
drop function if exists public_exam, start_attempt, finish_attempt, get_question, save_answer, get_progress,
  get_review, handle_new_user, block_unapproved_signup, is_admin, is_active_teacher, admin_list_teachers, admin_stats;
delete from auth.users;
