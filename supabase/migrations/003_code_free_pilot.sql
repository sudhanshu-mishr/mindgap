alter table public.mindgap_pilot_settings add column code_free_testing_enabled boolean not null default false, add column save_window timestamptz not null default now(), add column save_attempts integer not null default 0 check(save_attempts between 0 and 60);
alter table public.mindgap_sessions drop constraint mindgap_sessions_consent_version_check, add constraint mindgap_sessions_consent_version_check check(consent_version in ('pilot-share-1','pilot-share-2'));
alter table public.mindgap_sessions drop constraint mindgap_sessions_submission_mode_check, add constraint mindgap_sessions_submission_mode_check check(submission_mode in ('technical-pilot','approved-pilot','open-technical-pilot'));
grant update(save_window,save_attempts) on public.mindgap_pilot_settings to service_role;
create function public.mindgap_reserve_save() returns boolean language sql security invoker set search_path='' as $$
with reserved as (
update public.mindgap_pilot_settings set save_attempts=case when save_window<=now()-interval '1 minute' then 1 else save_attempts+1 end,save_window=case when save_window<=now()-interval '1 minute' then now() else save_window end
where singleton and code_free_testing_enabled and (save_window<=now()-interval '1 minute' or save_attempts<60)
returning singleton)
select exists(select 1 from reserved);
$$;
revoke all on function public.mindgap_reserve_save() from public, anon, authenticated;
grant execute on function public.mindgap_reserve_save() to service_role;
