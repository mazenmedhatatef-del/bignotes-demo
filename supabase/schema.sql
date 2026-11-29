-- BigNotes for teachers: run this once in Supabase → SQL Editor → New query → Run.
-- Safe to run again (it only creates what is missing).

create extension if not exists pgcrypto;

-- ───────────── Tables ─────────────
create table if not exists teachers (
  id uuid primary key references auth.users on delete cascade,
  name text not null,
  subject text default '',
  brand_color text default '#5483b3',
  phone text default '',
  created_at timestamptz default now()
);

create table if not exists classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references teachers on delete cascade,
  name text not null,
  created_at timestamptz default now()
);

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references teachers on delete cascade,
  class_id uuid references classes on delete set null,
  name text not null,
  parent_phone text default '',
  code text not null unique,
  user_id uuid references auth.users on delete set null,
  last_seen timestamptz,
  created_at timestamptz default now()
);
create index if not exists students_user on students(user_id);

create table if not exists lessons (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references teachers on delete cascade,
  class_id uuid references classes on delete set null, -- null = all my students
  subject text default '',
  title text not null,
  pages int default 0,
  published boolean default false,
  created_at timestamptz default now()
);

create table if not exists items (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references lessons on delete cascade,
  teacher_id uuid not null references teachers on delete cascade,
  kind text not null check (kind in ('mcq','card','case','notes')),
  data jsonb not null,
  approved boolean default false,
  created_at timestamptz default now()
);
create index if not exists items_lesson on items(lesson_id);

create table if not exists attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students on delete cascade,
  teacher_id uuid not null references teachers on delete cascade,
  lesson_id uuid references lessons on delete cascade,
  item_id uuid references items on delete cascade,
  kind text not null,
  correct boolean,
  seconds int default 0,
  created_at timestamptz default now()
);
create index if not exists attempts_teacher on attempts(teacher_id, created_at);
create index if not exists attempts_student on attempts(student_id, created_at);

create table if not exists exams (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references teachers on delete cascade,
  class_id uuid references classes on delete set null,
  title text not null,
  item_ids uuid[] not null default '{}',
  duration_min int default 30,
  published boolean default false,
  created_at timestamptz default now()
);

create table if not exists exam_results (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references exams on delete cascade,
  student_id uuid not null references students on delete cascade,
  teacher_id uuid not null references teachers on delete cascade,
  score int not null,
  total int not null,
  answers jsonb default '{}',
  submitted_at timestamptz default now(),
  unique (exam_id, student_id)
);

create table if not exists ai_usage (
  user_id uuid not null,
  day date not null default current_date,
  calls int not null default 0,
  primary key (user_id, day)
);

-- ───────────── Helpers ─────────────
-- the student row that belongs to whoever is signed in (null for teachers)
create or replace function my_student() returns students
language sql stable security definer set search_path = public as $$
  select * from students where user_id = auth.uid() limit 1
$$;

create or replace function is_teacher() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from teachers where id = auth.uid())
$$;

-- student types the code from the teacher → this device becomes that student
create or replace function redeem_code(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare s students; t teachers;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  update students set user_id = auth.uid(), last_seen = now()
   where code = upper(trim(p_code)) returning * into s;
  if s.id is null then raise exception 'wrong code'; end if;
  select * into t from teachers where id = s.teacher_id;
  return json_build_object('student_id', s.id, 'name', s.name, 'class_id', s.class_id,
    'teacher_id', t.id, 'teacher_name', t.name, 'subject', t.subject, 'brand_color', t.brand_color, 'phone', t.phone);
end $$;

create or replace function touch_student() returns void
language sql security definer set search_path = public as $$
  update students set last_seen = now() where user_id = auth.uid()
$$;

-- top students in my class (or all of the teacher's students), points from the last 7 days
create or replace function leaderboard(p_class uuid default null) returns table (student_id uuid, name text, points bigint, correct bigint, answered bigint)
language sql stable security definer set search_path = public as $$
  with me as (
    select coalesce((select teacher_id from students where user_id = auth.uid() limit 1), auth.uid()) as tid,
           coalesce(p_class, (select class_id from students where user_id = auth.uid() limit 1)) as cid
  )
  select s.id, s.name,
         coalesce(sum(case when a.correct then 10 else 2 end), 0)
           + coalesce((select sum(r.score * 5) from exam_results r where r.student_id = s.id and r.submitted_at > now() - interval '7 days'), 0) as points,
         count(a.id) filter (where a.correct) as correct,
         count(a.id) as answered
  from students s cross join me
  left join attempts a on a.student_id = s.id and a.created_at > now() - interval '7 days'
  where s.teacher_id = me.tid and (me.cid is null or s.class_id = me.cid)
  group by s.id, s.name
  order by points desc, s.name
  limit 50
$$;

-- ───────────── Row-level security ─────────────
alter table teachers enable row level security;
alter table classes enable row level security;
alter table students enable row level security;
alter table lessons enable row level security;
alter table items enable row level security;
alter table attempts enable row level security;
alter table exams enable row level security;
alter table exam_results enable row level security;
alter table ai_usage enable row level security;

drop policy if exists t_self on teachers;
-- anonymous sign-ins are students; only real (email) accounts can become teachers
create policy t_self on teachers for all using (id = auth.uid())
  with check (id = auth.uid() and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);
drop policy if exists t_student_reads on teachers;
create policy t_student_reads on teachers for select using (id = (my_student()).teacher_id);

drop policy if exists c_teacher on classes;
create policy c_teacher on classes for all using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());

drop policy if exists s_teacher on students;
create policy s_teacher on students for all using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
drop policy if exists s_self on students;
create policy s_self on students for select using (user_id = auth.uid());

drop policy if exists l_teacher on lessons;
create policy l_teacher on lessons for all using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
drop policy if exists l_student on lessons;
create policy l_student on lessons for select using (
  published and teacher_id = (my_student()).teacher_id
  and (class_id is null or class_id = (my_student()).class_id));

drop policy if exists i_teacher on items;
create policy i_teacher on items for all using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
drop policy if exists i_student on items;
create policy i_student on items for select using (
  approved and exists (select 1 from lessons l where l.id = lesson_id and l.published
    and l.teacher_id = (my_student()).teacher_id
    and (l.class_id is null or l.class_id = (my_student()).class_id)));

drop policy if exists a_teacher on attempts;
create policy a_teacher on attempts for select using (teacher_id = auth.uid());
drop policy if exists a_student_insert on attempts;
create policy a_student_insert on attempts for insert with check (
  student_id = (my_student()).id and teacher_id = (my_student()).teacher_id);
drop policy if exists a_student_read on attempts;
create policy a_student_read on attempts for select using (student_id = (my_student()).id);

drop policy if exists e_teacher on exams;
create policy e_teacher on exams for all using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
drop policy if exists e_student on exams;
create policy e_student on exams for select using (
  published and teacher_id = (my_student()).teacher_id
  and (class_id is null or class_id = (my_student()).class_id));

drop policy if exists r_teacher on exam_results;
create policy r_teacher on exam_results for select using (teacher_id = auth.uid());
drop policy if exists r_student on exam_results;
create policy r_student on exam_results for select using (student_id = (my_student()).id);
drop policy if exists r_student_insert on exam_results;
create policy r_student_insert on exam_results for insert with check (
  student_id = (my_student()).id and teacher_id = (my_student()).teacher_id);

-- exam items: a student may read the questions of an exam published to them, even if the lesson isn't
drop policy if exists i_exam_student on items;
create policy i_exam_student on items for select using (
  exists (select 1 from exams e where id = any(e.item_ids) and e.published
    and e.teacher_id = (my_student()).teacher_id
    and (e.class_id is null or e.class_id = (my_student()).class_id)));

grant execute on function redeem_code(text), touch_student(), leaderboard(uuid), my_student(), is_teacher() to anon, authenticated;
