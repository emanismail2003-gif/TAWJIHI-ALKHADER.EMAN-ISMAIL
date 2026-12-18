-- ===== إعداد قاعدة بيانات جديدة بالكامل (ملف واحد) =====
-- 1) عدّلي البريد وكلمة المرور في آخر الملف (قسم حساب المديرة)  2) اضغطي Run

-- منصة الامتحانات: المخطط + RLS + الدوال (Supabase / PostgreSQL)
create extension if not exists pgcrypto;

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null,
  created_at timestamptz default now()
);

create table exams (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references profiles(id) on delete cascade,
  title text not null, subject text, grade text,
  status text not null default 'draft' check (status in ('draft','published','closed')),
  slug text unique default encode(gen_random_bytes(6),'hex'),
  seconds_per_question int not null default 60,
  duration_minutes int,                       -- وقت كلي اختياري
  ask_class boolean not null default false,
  allow_retake boolean not null default false,
  created_at timestamptz default now()
);

create table questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references exams(id) on delete cascade,
  position int not null,
  text text not null, image_url text,
  options text[] not null check (array_length(options,1) = 4),
  correct_index int not null check (correct_index between 0 and 3),
  points numeric not null default 1,
  unique (exam_id, position)
);

create table attempts (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),   -- مفتاح الطالبة السري
  exam_id uuid not null references exams(id) on delete cascade,
  student_name text not null, student_class text,
  status text not null default 'in_progress' check (status in ('in_progress','submitted')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  score numeric, total numeric, correct_count int, wrong_count int, unanswered_count int
);

create table answers (
  attempt_id uuid not null references attempts(id) on delete cascade,
  question_id uuid not null references questions(id) on delete cascade,
  chosen_index int check (chosen_index between 0 and 3),
  flagged boolean not null default false,
  opened_at timestamptz not null default now(),            -- لحظة فتح السؤال (من الخادم)
  answered_at timestamptz,
  primary key (attempt_id, question_id)
);

-- ===== عزل البيانات (RLS): كل معلم يرى بياناته فقط =====
alter table profiles  enable row level security;
alter table exams     enable row level security;
alter table questions enable row level security;
alter table attempts  enable row level security;
alter table answers   enable row level security;

create policy own_profile on profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy own_exams on exams for all using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
create policy own_questions on questions for all
  using (exists (select 1 from exams e where e.id = exam_id and e.teacher_id = auth.uid()))
  with check (exists (select 1 from exams e where e.id = exam_id and e.teacher_id = auth.uid()));
create policy own_attempts on attempts for select
  using (exists (select 1 from exams e where e.id = exam_id and e.teacher_id = auth.uid()));
create policy own_answers on answers for select
  using (exists (select 1 from attempts a join exams e on e.id = a.exam_id
                 where a.id = attempt_id and e.teacher_id = auth.uid()));
-- الطالبات بلا حساب: لا صلاحية مباشرة على الجداول، فقط عبر الدوال أدناه (SECURITY DEFINER)

-- إنشاء ملف المعلم تلقائياً عند التسجيل
create function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into profiles(id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name','معلم'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ===== عرض معلومات الامتحان العامة (بدون إجابات) =====
create function public_exam(p_slug text) returns jsonb
language sql security definer set search_path=public as $$
  select jsonb_build_object('title',title,'subject',subject,'grade',grade,'ask_class',ask_class,
         'status',status,'count',(select count(*) from questions q where q.exam_id=e.id))
  from exams e where slug = p_slug;
$$;

-- ===== بدء المحاولة =====
create function start_attempt(p_slug text, p_name text, p_class text default null) returns uuid
language plpgsql security definer set search_path=public as $$
declare e exams; a attempts;
begin
  select * into e from exams where slug = p_slug;
  if not found or e.status <> 'published' then raise exception 'exam_unavailable'; end if;
  if length(trim(p_name)) < 3 then raise exception 'name_required'; end if;
  select * into a from attempts where exam_id = e.id and lower(trim(student_name)) = lower(trim(p_name))
    and coalesce(student_class,'') = coalesce(p_class,'') order by started_at desc limit 1;
  if found then
    if a.status = 'in_progress' then return a.token; end if;   -- استئناف نفس المحاولة (لا وقت إضافي)
    if not e.allow_retake then raise exception 'already_submitted'; end if;
  end if;
  insert into attempts(exam_id, student_name, student_class) values (e.id, trim(p_name), p_class) returning * into a;
  return a.token;
end $$;

-- ===== إنهاء وتصحيح =====
create function finish_attempt(p_token uuid) returns jsonb
language plpgsql security definer set search_path=public as $$
declare a attempts; c int; w int; u int; sc numeric; tot numeric; n int;
begin
  select * into a from attempts where token = p_token for update;
  if not found then raise exception 'invalid_token'; end if;
  if a.status = 'in_progress' then
    select count(*), coalesce(sum(q.points),0),
           count(*) filter (where an.chosen_index = q.correct_index),
           count(*) filter (where an.chosen_index is not null and an.chosen_index <> q.correct_index),
           coalesce(sum(q.points) filter (where an.chosen_index = q.correct_index),0)
      into n, tot, c, w, sc
    from questions q left join answers an on an.question_id = q.id and an.attempt_id = a.id
    where q.exam_id = a.exam_id;
    u := n - c - w;
    update attempts set status='submitted', finished_at=now(), score=sc, total=tot,
      correct_count=c, wrong_count=w, unanswered_count=u where id = a.id;
  end if;
  select * into a from attempts where token = p_token;
  return jsonb_build_object('student_name',a.student_name,
    'exam_title',(select title from exams where id=a.exam_id),
    'score',a.score,'total',a.total,
    'percent',case when a.total>0 then round(a.score/a.total*100,1) else 0 end,
    'correct',a.correct_count,'wrong',a.wrong_count,'unanswered',a.unanswered_count);
end $$;

-- ===== جلب سؤال (بدون الإجابة الصحيحة) وبدء مؤقته من الخادم =====
create function get_question(p_token uuid, p_pos int) returns jsonb
language plpgsql security definer set search_path=public as $$
declare a attempts; e exams; q questions; an answers; rem int;
begin
  select * into a from attempts where token = p_token;
  if not found then raise exception 'invalid_token'; end if;
  if a.status <> 'in_progress' then return jsonb_build_object('submitted', true); end if;
  select * into e from exams where id = a.exam_id;
  if e.duration_minutes is not null and now() > a.started_at + make_interval(mins => e.duration_minutes) then
    return jsonb_build_object('time_up', true, 'result', finish_attempt(p_token));
  end if;
  select * into q from questions where exam_id = e.id and position = p_pos;
  if not found then raise exception 'no_such_question'; end if;
  insert into answers(attempt_id, question_id) values (a.id, q.id) on conflict do nothing;  -- opened_at مرة واحدة فقط
  select * into an from answers where attempt_id = a.id and question_id = q.id;
  rem := greatest(0, ceil(extract(epoch from (an.opened_at + make_interval(secs => e.seconds_per_question) - now())))::int);
  return jsonb_build_object('id',q.id,'position',q.position,'text',q.text,'image_url',q.image_url,
    'options',to_jsonb(q.options),'remaining',rem,'locked',rem = 0,
    'chosen',an.chosen_index,'flagged',an.flagged);
end $$;

-- ===== حفظ الإجابة / العلامة (يرفض التعديل بعد انتهاء وقت السؤال) =====
create function save_answer(p_token uuid, p_question_id uuid, p_chosen int, p_flagged boolean default null) returns jsonb
language plpgsql security definer set search_path=public as $$
declare a attempts; e exams; an answers; expired boolean;
begin
  select * into a from attempts where token = p_token;
  if not found or a.status <> 'in_progress' then raise exception 'not_allowed'; end if;
  select * into e from exams where id = a.exam_id;
  select * into an from answers where attempt_id = a.id and question_id = p_question_id;
  if not found then raise exception 'question_not_opened'; end if;
  expired := now() > an.opened_at + make_interval(secs => e.seconds_per_question + 2);  -- سماح 2 ثانية للشبكة
  update answers set
    chosen_index = case when not expired and p_chosen is not null then p_chosen else chosen_index end,
    answered_at  = case when not expired and p_chosen is not null then now() else answered_at end,
    flagged      = coalesce(p_flagged, flagged)
  where attempt_id = a.id and question_id = p_question_id;
  return jsonb_build_object('saved', not expired, 'locked', expired);
end $$;

-- ===== حالة شريط التنقل =====
create function get_progress(p_token uuid) returns jsonb
language sql security definer set search_path=public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'position', q.position, 'answered', an.chosen_index is not null,
      'flagged', coalesce(an.flagged,false), 'opened', an.opened_at is not null,
      'expired', an.opened_at is not null and now() > an.opened_at + make_interval(secs => e.seconds_per_question)
    ) order by q.position), '[]'::jsonb)
  from attempts a join exams e on e.id = a.exam_id
  join questions q on q.exam_id = e.id
  left join answers an on an.question_id = q.id and an.attempt_id = a.id
  where a.token = p_token;
$$;

revoke all on function public_exam, start_attempt, finish_attempt, get_question, save_answer, get_progress from public;
grant execute on function public_exam, start_attempt, finish_attempt, get_question, save_answer, get_progress to anon, authenticated;
-- ترقية: مراجعة الإجابات بعد التسليم + التفسير (آمنة لإعادة التشغيل)
alter table exams add column if not exists review_mode text not null default 'score_only'
  check (review_mode in ('score_only','answers','answers_explanations'));
alter table questions add column if not exists explanation text;

create or replace function public_exam(p_slug text) returns jsonb
language sql security definer set search_path=public as $$
  select jsonb_build_object('title',title,'subject',subject,'grade',grade,'ask_class',ask_class,
         'allow_retake',allow_retake,'status',status,'count',(select count(*) from questions q where q.exam_id=e.id))
  from exams e where slug = p_slug;
$$;

-- لا تُرجع شيئاً قبل التسليم؛ وتحترم إعداد المعلم لحظة الاستدعاء
create or replace function get_review(p_token uuid) returns jsonb
language plpgsql security definer set search_path=public as $$
declare a attempts; e exams;
begin
  select * into a from attempts where token = p_token;
  if not found then raise exception 'invalid_token'; end if;
  if a.status <> 'submitted' then raise exception 'not_submitted'; end if;
  select * into e from exams where id = a.exam_id;
  if e.review_mode = 'score_only' then return jsonb_build_object('mode','score_only'); end if;
  return jsonb_build_object('mode', e.review_mode, 'items', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'position',q.position,'text',q.text,'image_url',q.image_url,'options',to_jsonb(q.options),
      'chosen',an.chosen_index,'correct',q.correct_index,
      'explanation', case when e.review_mode = 'answers_explanations' then nullif(trim(q.explanation),'') end
    ) order by q.position), '[]'::jsonb)
    from questions q left join answers an on an.question_id = q.id and an.attempt_id = a.id
    where q.exam_id = e.id));
end $$;

revoke all on function get_review from public;
grant execute on function get_review to anon, authenticated;
-- نظام التسجيل المغلق + مديرة المنصة (آمن لإعادة التشغيل)
alter table profiles add column if not exists role text not null default 'teacher' check (role in ('admin','teacher'));
alter table profiles add column if not exists active boolean not null default true;
alter table profiles add column if not exists must_change_password boolean not null default false;

-- 1) منع أي حساب جديد لا ينشئه الخادم بمفتاح الخدمة (app_metadata لا يستطيع المستخدم تعديله)
drop trigger if exists a_block_unapproved_signup on auth.users;
drop function if exists block_unapproved_signup();

-- أي مستخدم جديد يبدأ "غير مفعّل" إلا إذا أنشأه الخادم/السكربت بعلامة approved؛ والخادم يفعّله بعد إنشائه
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare ok boolean := coalesce(new.raw_app_meta_data->>'approved','') = 'true';
begin
  insert into profiles(id, full_name, role, active, must_change_password)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name','معلم'),
          case when ok and new.raw_app_meta_data->>'role' = 'admin' then 'admin' else 'teacher' end,
          ok,
          ok and coalesce(new.raw_app_meta_data->>'must_change','') = 'true')
  on conflict (id) do nothing;
  return new;
end $$;

-- 3) دوال الصلاحيات
create or replace function is_admin() returns boolean language sql security definer stable set search_path=public as $$
  select exists(select 1 from profiles where id = auth.uid() and role = 'admin' and active);
$$;
create or replace function is_active_teacher() returns boolean language sql security definer stable set search_path=public as $$
  select exists(select 1 from profiles where id = auth.uid() and role = 'teacher' and active and not must_change_password);
$$;

-- 4) سياسات RLS: لا أحد يعدّل profiles من المتصفح (لا يستطيع معلم منح نفسه صلاحية)
drop policy if exists own_profile on profiles;
drop policy if exists read_own_profile on profiles;
create policy read_own_profile on profiles for select using (id = auth.uid());
drop policy if exists own_exams on exams;
create policy own_exams on exams for all
  using (teacher_id = auth.uid() and is_active_teacher())
  with check (teacher_id = auth.uid() and is_active_teacher());
-- questions / attempts / answers تعتمد على exams داخل سياساتها فتُحجب فوراً عند التعطيل

-- 5) دوال لوحة المديرة (تتحقق من الدور داخل قاعدة البيانات)
create or replace function admin_list_teachers() returns jsonb language plpgsql security definer set search_path=public as $$
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
    'id',p.id,'name',p.full_name,'email',u.email,'active',p.active,'must_change',p.must_change_password,
    'created_at',p.created_at,
    'exams',(select count(*) from exams e where e.teacher_id = p.id),
    'attempts',(select count(*) from attempts a join exams e on e.id = a.exam_id where e.teacher_id = p.id and a.status = 'submitted')
  ) order by p.created_at desc) from profiles p join auth.users u on u.id = p.id where p.role = 'teacher'), '[]'::jsonb);
end $$;

create or replace function admin_stats() returns jsonb language plpgsql security definer set search_path=public as $$
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'teachers',(select count(*) from profiles where role='teacher'),
    'active_teachers',(select count(*) from profiles where role='teacher' and active),
    'exams',(select count(*) from exams),
    'published',(select count(*) from exams where status='published'),
    'attempts',(select count(*) from attempts where status='submitted'),
    'attempts_7d',(select count(*) from attempts where status='submitted' and finished_at > now() - interval '7 days'));
end $$;

revoke all on function admin_list_teachers, admin_stats from public, anon;
grant execute on function admin_list_teachers, admin_stats to authenticated;

-- ترقية: حفظ اتجاه النص (تلقائي/LTR/RTL) لكل حقل في السؤال — آمن لإعادة التشغيل
alter table questions add column if not exists dirs jsonb not null default '{}'::jsonb;

create or replace function get_question(p_token uuid, p_pos int) returns jsonb
language plpgsql security definer set search_path=public as $$
declare a attempts; e exams; q questions; an answers; rem int;
begin
  select * into a from attempts where token = p_token;
  if not found then raise exception 'invalid_token'; end if;
  if a.status <> 'in_progress' then return jsonb_build_object('submitted', true); end if;
  select * into e from exams where id = a.exam_id;
  if e.duration_minutes is not null and now() > a.started_at + make_interval(mins => e.duration_minutes) then
    return jsonb_build_object('time_up', true, 'result', finish_attempt(p_token));
  end if;
  select * into q from questions where exam_id = e.id and position = p_pos;
  if not found then raise exception 'no_such_question'; end if;
  insert into answers(attempt_id, question_id) values (a.id, q.id) on conflict do nothing;  -- opened_at مرة واحدة فقط
  select * into an from answers where attempt_id = a.id and question_id = q.id;
  rem := greatest(0, ceil(extract(epoch from (an.opened_at + make_interval(secs => e.seconds_per_question) - now())))::int);
  return jsonb_build_object('id',q.id,'position',q.position,'text',q.text,'image_url',q.image_url,
    'options',to_jsonb(q.options),'remaining',rem,'locked',rem = 0,
    'chosen',an.chosen_index,'flagged',an.flagged,'dirs',q.dirs);
end $$;

create or replace function get_review(p_token uuid) returns jsonb
language plpgsql security definer set search_path=public as $$
declare a attempts; e exams;
begin
  select * into a from attempts where token = p_token;
  if not found then raise exception 'invalid_token'; end if;
  if a.status <> 'submitted' then raise exception 'not_submitted'; end if;
  select * into e from exams where id = a.exam_id;
  if e.review_mode = 'score_only' then return jsonb_build_object('mode','score_only'); end if;
  return jsonb_build_object('mode', e.review_mode, 'items', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'position',q.position,'text',q.text,'image_url',q.image_url,'options',to_jsonb(q.options),
      'chosen',an.chosen_index,'correct',q.correct_index,
      'explanation', case when e.review_mode = 'answers_explanations' then nullif(trim(q.explanation),'') end,
      'dirs', q.dirs
    ) order by q.position), '[]'::jsonb)
    from questions q left join answers an on an.question_id = q.id and an.attempt_id = a.id
    where q.exam_id = e.id));
end $$;

-- ترقية: رفع صور للسؤال ولكل خيار (Supabase Storage) — آمن لإعادة التشغيل
alter table questions add column if not exists option_images jsonb not null default '[]'::jsonb;

-- حاوية الصور: القراءة عامة (ليراها الطلاب)، والرفع والحذف للمعلم المفعّل داخل مجلده فقط
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('question-images', 'question-images', true, 2097152, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists qimg_insert on storage.objects;
drop policy if exists qimg_select on storage.objects;
drop policy if exists qimg_delete on storage.objects;
create policy qimg_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'question-images' and (storage.foldername(name))[1] = auth.uid()::text and is_active_teacher());
create policy qimg_select on storage.objects for select to authenticated
  using (bucket_id = 'question-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy qimg_delete on storage.objects for delete to authenticated
  using (bucket_id = 'question-images' and (storage.foldername(name))[1] = auth.uid()::text and is_active_teacher());

create or replace function get_question(p_token uuid, p_pos int) returns jsonb
language plpgsql security definer set search_path=public as $$
declare a attempts; e exams; q questions; an answers; rem int;
begin
  select * into a from attempts where token = p_token;
  if not found then raise exception 'invalid_token'; end if;
  if a.status <> 'in_progress' then return jsonb_build_object('submitted', true); end if;
  select * into e from exams where id = a.exam_id;
  if e.duration_minutes is not null and now() > a.started_at + make_interval(mins => e.duration_minutes) then
    return jsonb_build_object('time_up', true, 'result', finish_attempt(p_token));
  end if;
  select * into q from questions where exam_id = e.id and position = p_pos;
  if not found then raise exception 'no_such_question'; end if;
  insert into answers(attempt_id, question_id) values (a.id, q.id) on conflict do nothing;  -- opened_at مرة واحدة فقط
  select * into an from answers where attempt_id = a.id and question_id = q.id;
  rem := greatest(0, ceil(extract(epoch from (an.opened_at + make_interval(secs => e.seconds_per_question) - now())))::int);
  return jsonb_build_object('id',q.id,'position',q.position,'text',q.text,'image_url',q.image_url,
    'options',to_jsonb(q.options),'remaining',rem,'locked',rem = 0,
    'chosen',an.chosen_index,'flagged',an.flagged,'dirs',q.dirs,'option_images',q.option_images);
end $$;

create or replace function get_review(p_token uuid) returns jsonb
language plpgsql security definer set search_path=public as $$
declare a attempts; e exams;
begin
  select * into a from attempts where token = p_token;
  if not found then raise exception 'invalid_token'; end if;
  if a.status <> 'submitted' then raise exception 'not_submitted'; end if;
  select * into e from exams where id = a.exam_id;
  if e.review_mode = 'score_only' then return jsonb_build_object('mode','score_only'); end if;
  return jsonb_build_object('mode', e.review_mode, 'items', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'position',q.position,'text',q.text,'image_url',q.image_url,'options',to_jsonb(q.options),
      'chosen',an.chosen_index,'correct',q.correct_index,
      'explanation', case when e.review_mode = 'answers_explanations' then nullif(trim(q.explanation),'') end,
      'dirs', q.dirs,
      'option_images', q.option_images
    ) order by q.position), '[]'::jsonb)
    from questions q left join answers an on an.question_id = q.id and an.attempt_id = a.id
    where q.exam_id = e.id));
end $$;

-- ===== الفروع + دخول المعلمات بالبريد + كتالوج الطالبات =====
alter table exams add column if not exists branch text check (branch in ('science','arts','commerce'));

-- المعلمة أو المديرة المفعّلة تدير امتحاناتها (لم يعد تغيير كلمة المرور شرطاً)
create or replace function is_active_teacher() returns boolean language sql security definer stable set search_path=public as $$
  select exists(select 1 from profiles where id = auth.uid() and role in ('teacher','admin') and active);
$$;
update profiles set must_change_password = false where must_change_password;

-- كتالوج الطالبات: الامتحانات المنشورة المصنّفة بفرع فقط (لا إجابات ولا بيانات حساسة)
create or replace function public_catalog() returns jsonb language sql security definer stable set search_path=public as $$
  select coalesce(jsonb_agg(jsonb_build_object('slug',e.slug,'title',e.title,
           'subject',coalesce(nullif(trim(e.subject),''),'مواد أخرى'),'grade',e.grade,'branch',e.branch,
           'count',(select count(*) from questions q where q.exam_id = e.id)) order by e.created_at desc), '[]'::jsonb)
  from exams e join profiles p on p.id = e.teacher_id
  where e.status = 'published' and p.active and e.branch is not null
    and exists (select 1 from questions q where q.exam_id = e.id);
$$;
revoke all on function public_catalog from public;
grant execute on function public_catalog to anon, authenticated;

-- للخادم فقط (مفتاح الخدمة): البحث عن ملف شخص بالبريد لتسجيل الدخول بالبريد
create or replace function profile_by_email(p_email text) returns jsonb language sql security definer stable set search_path=public as $$
  select jsonb_build_object('id',p.id,'role',p.role,'active',p.active)
  from profiles p join auth.users u on u.id = p.id where lower(u.email) = lower(trim(p_email)) limit 1;
$$;
revoke all on function profile_by_email from public, anon, authenticated;
grant execute on function profile_by_email to service_role;

-- ===== إنشاء حساب مديرة المنصة =====
-- عدّلي القيم الثلاث التالية فقط، ثم شغّلي الملف كاملاً
do $$
declare
  v_email text := 'ضعي-بريدك@example.com';
  v_pass  text := 'ضعي-كلمة-مرور-قوية';
  v_name  text := 'مديرة المنصة';
  v_id    uuid := gen_random_uuid();
begin
  if v_email like 'ضعي%' or v_pass like 'ضعي%' or length(v_pass) < 8 then
    raise exception 'عدّلي البريد وكلمة المرور (8 أحرف فأكثر) في آخر الملف أولاً';
  end if;
  insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,
      raw_app_meta_data,raw_user_meta_data,created_at,updated_at,
      confirmation_token,recovery_token,email_change,email_change_token_new)
  values ('00000000-0000-0000-0000-000000000000', v_id,'authenticated','authenticated', lower(trim(v_email)),
      crypt(v_pass, gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"],"approved":true,"role":"admin"}'::jsonb,
      jsonb_build_object('full_name', v_name), now(), now(), '', '', '', '');
  insert into auth.identities (id,user_id,provider_id,identity_data,provider,last_sign_in_at,created_at,updated_at)
  values (gen_random_uuid(), v_id, v_id::text,
      jsonb_build_object('sub', v_id::text, 'email', lower(trim(v_email)), 'email_verified', true),
      'email', now(), now(), now());
end $$;

select u.email, p.role, p.active from profiles p join auth.users u on u.id = p.id;
