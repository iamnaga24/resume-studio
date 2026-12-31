-- One verified mobile account = one immutable, consented student profile.
-- No existing production users are assumed. Older profiles require manual review.
begin;
create table public.student_accounts (
 user_id uuid primary key references auth.users(id) on delete cascade,
 phone_e164 text not null unique check(phone_e164 ~ '^\+91[6-9][0-9]{9}$'),
 active_session_id uuid,
 profile_locked_at timestamptz,
 created_at timestamptz not null default now()
);
alter table public.student_accounts enable row level security;
revoke all on public.student_accounts from anon,authenticated;
grant select,insert,update,delete on public.student_accounts to service_role;
-- Defined on auth.users, not user_metadata. All supplied IDs verified against auth.sessions.
create function public.activate_student_session(p_user uuid,p_session uuid) returns text
language plpgsql security invoker set search_path='' as $$
declare mobile text; bound text;
begin
 select '+'||ltrim(u.phone,'+') into mobile from auth.users u
 where u.id=p_user and u.phone_confirmed_at is not null and u.phone ~ '^\+?91[6-9][0-9]{9}$'
 and exists(select 1 from auth.sessions s where s.id=p_session and s.user_id=u.id);
 if mobile is null then return 'unverified';end if;
 perform pg_advisory_xact_lock(hashtextextended(mobile,1));
 select phone_e164 into bound from public.student_accounts where user_id=p_user for update;
 if found and bound<>mobile then return 'phone_changed';end if;
 if exists(select 1 from public.student_accounts where phone_e164=mobile and user_id<>p_user) then return 'duplicate_phone';end if;
 insert into public.student_accounts(user_id,phone_e164,active_session_id) values(p_user,mobile,p_session)
 on conflict(user_id) do update set active_session_id=excluded.active_session_id;
 return 'active';
end;$$;
-- Service role may lack direct Auth-schema access on hosted Supabase.
-- Hardened postgres-owned definer with explicit, narrow execute privileges.
alter function public.activate_student_session(uuid,uuid) security definer;
create function public.active_student_session() returns boolean
language sql stable security definer set search_path='' as $$
select exists(
 select 1 from public.student_accounts a join auth.users u on u.id=a.user_id
 where a.user_id=(select auth.uid())
 and a.active_session_id::text=(select auth.jwt()->>'session_id')
 and u.phone_confirmed_at is not null and '+'||ltrim(u.phone,'+')=a.phone_e164
 and exists(select 1 from auth.sessions s where s.id=a.active_session_id and s.user_id=a.user_id)
);
$$;
create function public.lock_student_profile(p_user uuid,p_session uuid,p_data jsonb) returns text
language plpgsql security definer set search_path='' as $$
declare a public.student_accounts%rowtype; old_data jsonb;
begin
 select * into a from public.student_accounts where user_id=p_user for update;
 if not found or a.active_session_id is distinct from p_session then return 'inactive';end if;
 if not exists(select 1 from auth.users u join auth.sessions s on s.user_id=u.id where u.id=p_user and s.id=p_session
  and u.phone_confirmed_at is not null and '+'||ltrim(u.phone,'+')=a.phone_e164) then return 'inactive';end if;
 if jsonb_typeof(p_data)<>'object' or p_data->>'phone' is distinct from a.phone_e164 or
 length(trim(coalesce(p_data->>'name','')))<2 or length(trim(coalesce(p_data->>'email','')))<3 or
 length(trim(coalesce(p_data->'sections'->>'Education','')))<3 then return 'invalid';end if;
 select data into old_data from public.profiles where user_id=p_user for update;
 if a.profile_locked_at is not null then
  if old_data=p_data then return 'unchanged';else return 'locked';end if;
 end if;
 -- Existing legacy profile could be another person's; never silently overwrite.
 if old_data is not null then return 'legacy_review';end if;
 insert into public.profiles(user_id,data,updated_at) values(p_user,p_data,now());
 update public.student_accounts set profile_locked_at=now() where user_id=p_user;
 return 'locked_now';
end;$$;
revoke execute on function public.activate_student_session(uuid,uuid),public.lock_student_profile(uuid,uuid,jsonb),public.active_student_session() from public,anon,authenticated;
grant execute on function public.activate_student_session(uuid,uuid),public.lock_student_profile(uuid,uuid,jsonb) to service_role;
grant execute on function public.active_student_session() to authenticated;
-- Old JWTs cannot query another session's account data even via direct PostgREST.
drop policy profiles_owner on public.profiles;
revoke insert,update,delete on public.profiles from authenticated;
create policy profiles_locked_read on public.profiles for select to authenticated using ((select auth.uid())=user_id and (select public.active_student_session()));
drop policy apps_owner on public.applications;
create policy apps_active_owner on public.applications for all to authenticated using ((select auth.uid())=user_id and (select public.active_student_session())) with check ((select auth.uid())=user_id and (select public.active_student_session()));
drop policy payments_owner on public.payments;
create policy payments_active_owner on public.payments for select to authenticated using ((select auth.uid())=user_id and (select public.active_student_session()));
drop policy grants_owner on public.credit_grants;
create policy grants_active_owner on public.credit_grants for select to authenticated using ((select auth.uid())=user_id and (select public.active_student_session()));
drop policy generations_owner on public.generations;
create policy generations_active_owner on public.generations for select to authenticated using ((select auth.uid())=user_id and (select public.active_student_session()));
drop policy ledger_owner on public.credit_ledger;
create policy ledger_active_owner on public.credit_ledger for select to authenticated using ((select public.active_student_session()) and exists(select 1 from public.credit_grants g where g.id=grant_id and g.user_id=(select auth.uid())));
-- Check the session and the profile atomically before granting a billable generation reservation.
create function public.reserve_student_generation(p_user uuid,p_session uuid,p_key uuid,p_attempt integer,p_cap integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.student_accounts%rowtype;
begin
 select * into a from public.student_accounts where user_id=p_user for update;
 if not found or a.active_session_id is distinct from p_session or a.profile_locked_at is null then return jsonb_build_object('error','inactive');end if;
 if not exists(select 1 from auth.users u join auth.sessions s on s.user_id=u.id where u.id=p_user and s.id=p_session
 and u.phone_confirmed_at is not null and '+'||ltrim(u.phone,'+')=a.phone_e164) then return jsonb_build_object('error','inactive');end if;
 return public.reserve_generation(p_user,p_key,p_attempt,p_cap);
end;$$;
revoke execute on function public.reserve_student_generation(uuid,uuid,uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.reserve_student_generation(uuid,uuid,uuid,integer,integer) to service_role;
commit;
