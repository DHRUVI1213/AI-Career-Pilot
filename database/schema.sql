create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  storage_path text,
  extracted_text text not null,
  analysis jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists resumes_user_created_idx on public.resumes(user_id, created_at desc);

create table if not exists public.match_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  resume_id uuid references public.resumes(id) on delete set null,
  job_title text not null,
  company text,
  job_description text not null,
  report jsonb not null default '{}'::jsonb,
  match_percentage integer not null check (match_percentage between 0 and 100),
  created_at timestamptz not null default now()
);

create table if not exists public.interview_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  resume_id uuid references public.resumes(id) on delete set null,
  job_title text,
  category text not null,
  questions jsonb not null default '[]'::jsonb,
  score integer check (score between 0 and 100),
  status text not null default 'in_progress',
  created_at timestamptz not null default now()
);
create table if not exists public.interview_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.interview_sessions(id) on delete cascade,
  question_index integer not null,
  question text not null,
  answer text not null,
  evaluation jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(session_id, question_index)
);

create table if not exists public.learning_roadmaps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_role text not null,
  summary text not null default '',
  weeks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create table if not exists public.learning_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  roadmap_id uuid not null references public.learning_roadmaps(id) on delete cascade,
  week integer not null,
  title text not null,
  topic text not null default '',
  resource text not null default '',
  estimated_hours integer not null default 1,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  company text not null,
  job_title text not null,
  job_description text not null default '',
  application_url text not null default '',
  applied_date date,
  interview_date date,
  notes text not null default '',
  status text not null default 'Applied' check (status in ('Applied', 'Under Review', 'Interview Scheduled', 'Selected', 'Rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists applications_user_created_idx on public.job_applications(user_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists set_job_applications_updated_at on public.job_applications;
create trigger set_job_applications_updated_at before update on public.job_applications
for each row execute procedure public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles(id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.resumes enable row level security;
alter table public.match_reports enable row level security;
alter table public.interview_sessions enable row level security;
alter table public.interview_questions enable row level security;
alter table public.learning_roadmaps enable row level security;
alter table public.learning_tasks enable row level security;
alter table public.job_applications enable row level security;

drop policy if exists "profiles are private" on public.profiles;
create policy "profiles are private" on public.profiles for all to authenticated
using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "user owns resumes" on public.resumes;
create policy "user owns resumes" on public.resumes for all to authenticated
using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "user owns match reports" on public.match_reports;
create policy "user owns match reports" on public.match_reports for all to authenticated
using (auth.uid() = user_id and (resume_id is null or exists (select 1 from public.resumes r where r.id = resume_id and r.user_id = auth.uid())))
with check (auth.uid() = user_id and (resume_id is null or exists (select 1 from public.resumes r where r.id = resume_id and r.user_id = auth.uid())));
drop policy if exists "user owns interview sessions" on public.interview_sessions;
create policy "user owns interview sessions" on public.interview_sessions for all to authenticated
using (auth.uid() = user_id and (resume_id is null or exists (select 1 from public.resumes r where r.id = resume_id and r.user_id = auth.uid())))
with check (auth.uid() = user_id and (resume_id is null or exists (select 1 from public.resumes r where r.id = resume_id and r.user_id = auth.uid())));
drop policy if exists "user owns interview questions" on public.interview_questions;
create policy "user owns interview questions" on public.interview_questions for all to authenticated
using (auth.uid() = user_id and exists (select 1 from public.interview_sessions s where s.id = session_id and s.user_id = auth.uid()))
with check (auth.uid() = user_id and exists (select 1 from public.interview_sessions s where s.id = session_id and s.user_id = auth.uid()));
drop policy if exists "user owns roadmaps" on public.learning_roadmaps;
create policy "user owns roadmaps" on public.learning_roadmaps for all to authenticated
using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "user owns learning tasks" on public.learning_tasks;
create policy "user owns learning tasks" on public.learning_tasks for all to authenticated
using (auth.uid() = user_id and exists (select 1 from public.learning_roadmaps r where r.id = roadmap_id and r.user_id = auth.uid()))
with check (auth.uid() = user_id and exists (select 1 from public.learning_roadmaps r where r.id = roadmap_id and r.user_id = auth.uid()));
drop policy if exists "user owns applications" on public.job_applications;
create policy "user owns applications" on public.job_applications for all to authenticated
using (auth.uid() = user_id) with check (auth.uid() = user_id);

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 8388608, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 8388608, allowed_mime_types = array['application/pdf'];
drop policy if exists "users manage their resume files" on storage.objects;
create policy "users manage their resume files" on storage.objects for all to authenticated
using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);

grant select, insert, update, delete on public.profiles, public.resumes, public.match_reports,
  public.interview_sessions, public.interview_questions, public.learning_roadmaps,
  public.learning_tasks, public.job_applications to authenticated;
