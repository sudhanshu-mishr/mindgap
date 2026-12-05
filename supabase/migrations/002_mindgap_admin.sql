create table public.mindgap_admin_config (
 singleton boolean primary key default true check(singleton),
 username text not null,
 salt_hex text not null check(salt_hex ~ '^[0-9a-f]{32}$'),
 hash_hex text not null check(hash_hex ~ '^[0-9a-f]{64}$'),
 window_start timestamptz not null default now(),
 attempts integer not null default 0 check(attempts between 0 and 5)
);
alter table public.mindgap_admin_config enable row level security;
revoke all on public.mindgap_admin_config from public, anon, authenticated, service_role;
grant select, update on public.mindgap_admin_config to service_role;
grant select on public.mindgap_sessions to service_role;
create function public.mindgap_admin_attempt() returns table(username text,salt_hex text,hash_hex text)
language sql security invoker set search_path='' as $$
update public.mindgap_admin_config c
set attempts=case when c.window_start <= now()-interval '1 minute' then 1 else c.attempts+1 end,
window_start=case when c.window_start <= now()-interval '1 minute' then now() else c.window_start end
where c.singleton and (c.window_start <= now()-interval '1 minute' or c.attempts<5)
returning c.username,c.salt_hex,c.hash_hex;
$$;
revoke all on function public.mindgap_admin_attempt() from public, anon, authenticated;
grant execute on function public.mindgap_admin_attempt() to service_role;
-- Credentials are provisioned separately, never committed.
