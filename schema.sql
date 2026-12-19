-- Run in Supabase > SQL Editor (safe to run again)
create table if not exists public.analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  score int not null,
  job_description text,
  resume_text text,
  result jsonb not null,
  created_at timestamptz default now()
);
alter table public.analyses add column if not exists role text;
alter table public.analyses add column if not exists built_resume text;
alter table public.analyses enable row level security;
drop policy if exists "users manage own analyses" on public.analyses;
create policy "users manage own analyses" on public.analyses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Visitor and install tracking (used by the admin portal "Visitors and installs" panel)
create table if not exists public.app_events (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null check (length(visitor_id) between 8 and 64),
  kind text not null check (kind in ('view','install','standalone')),
  created_at timestamptz default now()
);
create index if not exists app_events_kind_time on public.app_events (kind, created_at);
alter table public.app_events enable row level security;
drop policy if exists "anyone can log events" on public.app_events;
create policy "anyone can log events" on public.app_events for insert to anon, authenticated
  with check (kind in ('view','install','standalone') and length(visitor_id) between 8 and 64);
-- no select policy: only the admin function (service role) can read the numbers

create or replace function public.app_stats() returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object(
    'views',            (select count(*) from app_events where kind = 'view'),
    'visitors',         (select count(distinct visitor_id) from app_events where kind = 'view'),
    'views_today',      (select count(*) from app_events where kind = 'view' and created_at >= date_trunc('day', now())),
    'views_7d',         (select count(*) from app_events where kind = 'view' and created_at >= now() - interval '7 days'),
    'visitors_7d',      (select count(distinct visitor_id) from app_events where kind = 'view' and created_at >= now() - interval '7 days'),
    'installs',         (select count(distinct visitor_id) from app_events where kind in ('install','standalone')),
    'install_events',   (select count(*) from app_events where kind = 'install'),
    'standalone_opens', (select count(*) from app_events where kind = 'standalone'),
    'daily', coalesce((select jsonb_agg(x order by x.day) from (
        select to_char(d::date, 'YYYY-MM-DD') as day,
               (select count(*) from app_events e where e.kind = 'view' and e.created_at::date = d::date) as views,
               (select count(distinct visitor_id) from app_events e where e.kind = 'view' and e.created_at::date = d::date) as visitors
        from generate_series(now() - interval '13 days', now(), interval '1 day') d) x), '[]'::jsonb)
  );
$$;
revoke all on function public.app_stats() from public, anon, authenticated;
grant execute on function public.app_stats() to service_role;

-- Permissions for the Data API roles (newer Supabase projects do not grant these automatically)
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on public.analyses to authenticated;
grant insert on public.app_events to anon, authenticated;
grant all on public.analyses, public.app_events to service_role;
grant execute on function public.app_stats() to service_role;
