-- Apply once in the Supabase SQL editor, in a dedicated MINDGAP project.
begin;
create table if not exists public.mindgap_sessions (
  id uuid primary key,
  created_at timestamptz not null default now(),
  instrument_version text not null check (instrument_version = 'pilot-0.5'),
  consent_version text not null check (consent_version = 'pilot-share-1'),
  age_band text not null check (age_band in ('18-25','26-35','36-49','50-64','65+')),
  responses jsonb not null check (jsonb_typeof(responses) = 'array' and jsonb_array_length(responses) = 12),
  summary jsonb not null check (jsonb_typeof(summary) = 'object'),
  focus_loss integer not null check (focus_loss between 0 and 10000)
);
alter table public.mindgap_sessions enable row level security;
revoke all on table public.mindgap_sessions from public, anon, authenticated, service_role;
grant insert, delete on table public.mindgap_sessions to service_role;
-- DELETE with an id filter requires SELECT on the filter column.
grant select (id) on table public.mindgap_sessions to service_role;
-- No anon/authenticated policies. Owners use the SQL editor or Table Editor.
commit;
