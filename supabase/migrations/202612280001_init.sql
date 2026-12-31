begin;
create table public.profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text)<=24000),
 updated_at timestamptz not null default now()
);
create table public.packs (
 id text primary key, name text not null, amount_paise integer not null check(amount_paise>0),
 credits integer not null check(credits>0), days integer not null check(days between 1 and 365), active boolean not null default true
);
insert into public.packs values ('starter','Starter',19900,8,30,true),('core','Core',29900,20,30,true),('intensive','Intensive',54900,50,60,true);
create table public.payments (
 id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete set null,
 order_id text unique not null, payment_id text unique, pack_id text not null references public.packs(id),
 amount_paise integer not null check(amount_paise>0), credits integer not null check(credits>0),
 days integer not null check(days>0), status text not null default 'created' check(status in ('created','captured','refund_review','refunded')),
 created_at timestamptz not null default now(), captured_at timestamptz
);
create index payments_owner_time on public.payments(user_id,created_at desc);
create table public.credit_grants (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 payment_ref uuid unique references public.payments(id), source text not null check(source in ('trial','purchase')),
 expires_at timestamptz not null, created_at timestamptz not null default now(),
 check((source='trial' and payment_ref is null) or (source='purchase' and payment_ref is not null))
);
create unique index one_trial_per_account on public.credit_grants(user_id) where source='trial';
create index grants_expiry on public.credit_grants(user_id,expires_at);
create table public.generations (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 request_key uuid not null, grant_id uuid references public.credit_grants(id) on delete set null,
 status text not null default 'reserved' check(status in ('reserved','complete','failed')),
 resume jsonb check(resume is null or (jsonb_typeof(resume)='object' and octet_length(resume::text)<=32000)),
 model text, input_tokens integer not null default 0, output_tokens integer not null default 0,
 cost_paise integer not null default 0 check(cost_paise>=0), created_at timestamptz not null default now(),
 finished_at timestamptz, unique(user_id,request_key)
);
create index generations_owner_recent on public.generations(user_id,created_at desc);
create index generations_pending on public.generations(created_at) where status='reserved';
create table public.credit_ledger (
 id bigint generated always as identity primary key, grant_id uuid not null references public.credit_grants(id) on delete cascade,
 generation_id uuid references public.generations(id) on delete cascade,
 delta integer not null check(delta<>0), reason text not null check(reason in ('trial','purchase','reserve','release','refund')),
 created_at timestamptz not null default now(),
 check((reason in ('reserve','release') and generation_id is not null) or (reason in ('trial','purchase','refund') and generation_id is null))
);
create unique index one_generation_entry_per_reason on public.credit_ledger(generation_id,reason) where generation_id is not null;
create index ledger_by_grant on public.credit_ledger(grant_id);
create table public.daily_budget (
 day date primary key, authorized_paise integer not null default 0 check(authorized_paise>=0)
);
create table public.applications (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 company text not null check(length(company) between 1 and 120), role text not null check(length(role) between 1 and 120),
 status text not null check(status in ('Saved','Applied','Interview','Offer','Rejected')),
 followup date, notes text not null default '' check(length(notes)<=1000),
 reminder_sent_at timestamptz, created_at timestamptz not null default now()
);
create index applications_owner on public.applications(user_id,created_at desc);
create index due_reminders on public.applications(followup) where reminder_sent_at is null and followup is not null;
create table public.webhook_events (
 event_id text primary key, received_at timestamptz not null default now(), event_type text not null
);
create table public.events_log (
 id bigint generated always as identity primary key,event_type text not null, created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
alter table public.packs enable row level security;
alter table public.payments enable row level security;
alter table public.credit_grants enable row level security;
alter table public.credit_ledger enable row level security;
alter table public.generations enable row level security;
alter table public.applications enable row level security;
alter table public.daily_budget enable row level security;
alter table public.webhook_events enable row level security;
alter table public.events_log enable row level security;
grant all on public.profiles,public.packs,public.payments,public.credit_grants,public.credit_ledger,public.generations,public.applications,public.daily_budget,public.webhook_events,public.events_log to service_role;
grant usage,select on all sequences in schema public to service_role;
revoke all on public.profiles,public.packs,public.payments,public.credit_grants,public.credit_ledger,public.generations,public.applications,public.daily_budget,public.webhook_events,public.events_log from anon,authenticated;
grant select,insert,update,delete on public.profiles,public.applications to authenticated;
grant select on public.packs,public.payments,public.credit_grants,public.credit_ledger,public.generations to authenticated;
create policy profiles_owner on public.profiles for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy apps_owner on public.applications for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy pack_read on public.packs for select to authenticated using (active);
create policy payments_owner on public.payments for select to authenticated using ((select auth.uid())=user_id);
create policy grants_owner on public.credit_grants for select to authenticated using ((select auth.uid())=user_id);
create policy generations_owner on public.generations for select to authenticated using ((select auth.uid())=user_id);
create policy ledger_owner on public.credit_ledger for select to authenticated using (exists(select 1 from public.credit_grants g where g.id=grant_id and g.user_id=(select auth.uid())));
-- All credit mutations below are server-only. They execute as the service role, with
-- row locks / user advisory locks, not via browser-controlled service credentials.
create function public.ensure_trial(p_user uuid) returns void language plpgsql security invoker set search_path='' as $$
declare g uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 insert into public.credit_grants(user_id,source,expires_at) values(p_user,'trial',now()+interval '7 days') on conflict do nothing returning id into g;
 if g is not null then insert into public.credit_ledger(grant_id,delta,reason) values(g,1,'trial'); end if;
end;$$;
create function public.credit_balance(p_user uuid) returns integer language sql stable security invoker set search_path='' as $$
select coalesce(sum(balance),0)::integer from (
 select greatest(coalesce(sum(l.delta),0),0) balance from public.credit_grants g
 left join public.credit_ledger l on l.grant_id=g.id
 where g.user_id=p_user and g.expires_at>now() group by g.id
) b;
$$;
create function public.reserve_generation(p_user uuid,p_key uuid,p_attempt integer,p_cap integer) returns jsonb language plpgsql security invoker set search_path='' as $$
declare g uuid; rec public.generations%rowtype; authorized integer; d date := (now() at time zone 'UTC')::date;
begin
 if p_attempt<=0 or p_attempt>p_cap or p_cap>10000000 then return jsonb_build_object('error','budget');end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 select * into rec from public.generations where user_id=p_user and request_key=p_key;
 if found then return jsonb_build_object('status',rec.status,'id',rec.id,'duplicate',true);end if;
 if (select count(*) from public.generations where user_id=p_user and created_at>now()-interval '24 hours')>=10 then return jsonb_build_object('error','rate');end if;
 select cg.id into g from public.credit_grants cg where cg.user_id=p_user and cg.expires_at>now()
 and (select coalesce(sum(delta),0) from public.credit_ledger where grant_id=cg.id)>0 order by cg.expires_at limit 1;
 if g is null then return jsonb_build_object('error','credits');end if;
 insert into public.daily_budget(day) values(d) on conflict do nothing;
 select authorized_paise into authorized from public.daily_budget where day=d for update;
 if authorized+p_attempt>p_cap then return jsonb_build_object('error','budget');end if;
 update public.daily_budget set authorized_paise=authorized_paise+p_attempt where day=d;
 insert into public.generations(user_id,request_key,grant_id) values(p_user,p_key,g) returning * into rec;
 insert into public.credit_ledger(grant_id,generation_id,delta,reason) values(g,rec.id,-1,'reserve');
 return jsonb_build_object('status','reserved','id',rec.id,'duplicate',false);
end;$$;
create function public.finish_generation(p_id uuid,p_user uuid,p_ok boolean,p_resume jsonb,p_model text,p_in integer,p_out integer,p_cost integer) returns boolean language plpgsql security invoker set search_path='' as $$
declare g public.generations%rowtype;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 select * into g from public.generations where id=p_id and user_id=p_user for update;
 if not found or g.status<>'reserved' then return false;end if;
 if p_ok and p_resume is null then raise exception 'missing resume';end if;
 if p_ok then
  update public.generations set status='complete',resume=p_resume,finished_at=now(),model=p_model,input_tokens=p_in,output_tokens=p_out,cost_paise=p_cost where id=p_id;
 else
  update public.generations set status='failed',finished_at=now(),model=p_model,input_tokens=p_in,output_tokens=p_out,cost_paise=p_cost where id=p_id;
  insert into public.credit_ledger(grant_id,generation_id,delta,reason) values(g.grant_id,p_id,1,'release') on conflict do nothing;
 end if;
 return true;
end;$$;
create function public.capture_payment(p_event text,p_order text,p_payment text,p_amount integer,p_currency text) returns text language plpgsql security invoker set search_path='' as $$
declare pay public.payments%rowtype; g uuid;
begin
 select * into pay from public.payments where order_id=p_order for update;
 if not found then return 'unknown';end if;
 if pay.amount_paise<>p_amount or p_currency<>'INR' then return 'mismatch';end if;
 if pay.status in ('captured','refund_review','refunded') then
   if pay.payment_id=p_payment then return 'duplicate';else return 'mismatch';end if;
 end if;
 if pay.user_id is null then return 'orphan';end if;
 if exists(select 1 from public.webhook_events where event_id=p_event) then return 'duplicate';end if;
 perform pg_advisory_xact_lock(hashtextextended(pay.user_id::text,0));
 insert into public.webhook_events(event_id,event_type) values(p_event,'payment.captured') on conflict do nothing;
 update public.payments set payment_id=p_payment,status='captured',captured_at=now() where id=pay.id;
 insert into public.credit_grants(user_id,payment_ref,source,expires_at) values(pay.user_id,pay.id,'purchase',now()+make_interval(days=>pay.days)) returning id into g;
 insert into public.credit_ledger(grant_id,delta,reason) values(g,pay.credits,'purchase');
 return 'captured';
end;$$;
create function public.record_refund(p_event text,p_payment text,p_full boolean) returns text language plpgsql security invoker set search_path='' as $$
declare pay public.payments%rowtype; g uuid; remaining integer;
begin
 select * into pay from public.payments where payment_id=p_payment for update;
 if not found then return 'unknown';end if;
 if exists(select 1 from public.webhook_events where event_id=p_event) then return 'duplicate';end if;
 if pay.user_id is not null then perform pg_advisory_xact_lock(hashtextextended(pay.user_id::text,0)); end if;
 insert into public.webhook_events(event_id,event_type) values(p_event,'refund.processed') on conflict do nothing;
 update public.payments set status=case when p_full then 'refunded' when status='refunded' then 'refunded' else 'refund_review' end where id=pay.id;
 select id into g from public.credit_grants where payment_ref=pay.id;
 if g is not null then
 select greatest(0,coalesce(sum(delta),0))::integer into remaining from public.credit_ledger where grant_id=g;
 if remaining>0 then insert into public.credit_ledger(grant_id,delta,reason) values(g,-remaining,'refund');end if;
 update public.credit_grants set expires_at=least(expires_at,now()) where id=g;
 end if;
 return 'recorded';
end;$$;
revoke execute on function public.ensure_trial(uuid),public.credit_balance(uuid),public.reserve_generation(uuid,uuid,integer,integer),public.finish_generation(uuid,uuid,boolean,jsonb,text,integer,integer,integer),public.capture_payment(text,text,text,integer,text),public.record_refund(text,text,boolean) from public,anon,authenticated;
grant execute on function public.ensure_trial(uuid),public.credit_balance(uuid),public.reserve_generation(uuid,uuid,integer,integer),public.finish_generation(uuid,uuid,boolean,jsonb,text,integer,integer,integer),public.capture_payment(text,text,text,integer,text),public.record_refund(text,text,boolean) to service_role;
create function public.credit_summary(p_user uuid) returns jsonb language sql stable security invoker set search_path='' as $$
select coalesce(jsonb_agg(jsonb_build_object('source',source,'expires_at',expires_at,'balance',balance) order by expires_at),'[]'::jsonb)
from (select g.id,g.source,g.expires_at,greatest(coalesce(sum(l.delta),0),0) balance from public.credit_grants g
 left join public.credit_ledger l on l.grant_id=g.id where g.user_id=p_user and g.expires_at>now() group by g.id,g.source,g.expires_at) grants
where balance>0;
$$;
revoke execute on function public.credit_summary(uuid) from public,anon,authenticated;
grant execute on function public.credit_summary(uuid) to service_role;
create function public.admin_metrics(p_day date) returns jsonb language sql stable security invoker set search_path='' as $$
select jsonb_build_object(
 'profiles',(select count(*) from public.profiles),
 'captured_orders',(select count(*) from public.payments where status='captured'),
 'refund_review',(select count(*) from public.payments where status='refund_review'),
 'captured_paise',(select coalesce(sum(amount_paise),0) from public.payments where status='captured'),
 'attempts',(select count(*) from public.generations where (created_at at time zone 'UTC')::date=p_day),
 'complete',(select count(*) from public.generations where (created_at at time zone 'UTC')::date=p_day and status='complete'),
 'failed',(select count(*) from public.generations where (created_at at time zone 'UTC')::date=p_day and status='failed'),
 'recorded_paise',(select coalesce(sum(cost_paise),0) from public.generations where (created_at at time zone 'UTC')::date=p_day),
 'authorized_paise',(select coalesce(max(authorized_paise),0) from public.daily_budget where day=p_day)
);
$$;
revoke execute on function public.admin_metrics(date) from public,anon,authenticated;
grant execute on function public.admin_metrics(date) to service_role;
commit;
