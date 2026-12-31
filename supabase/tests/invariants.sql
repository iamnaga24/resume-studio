-- Run ONLY on a disposable local Supabase database, after migrations.
-- Every assertion throws and rolls back. No real users or orders are affected.
begin;
insert into auth.users(id,email,phone,phone_confirmed_at) values('85fda19a-81a2-47d1-840a-5df0bb744f11','test-a@example.test','919876543210',now()),('85fda19a-81a2-47d1-840a-5df0bb744f12','test-b@example.test','919876543211',now());
insert into auth.sessions(id,user_id) values('85fda19a-81a2-47d1-840a-5df0bb744f31','85fda19a-81a2-47d1-840a-5df0bb744f11'),('85fda19a-81a2-47d1-840a-5df0bb744f32','85fda19a-81a2-47d1-840a-5df0bb744f12');
select public.activate_student_session('85fda19a-81a2-47d1-840a-5df0bb744f11','85fda19a-81a2-47d1-840a-5df0bb744f31');
select public.activate_student_session('85fda19a-81a2-47d1-840a-5df0bb744f12','85fda19a-81a2-47d1-840a-5df0bb744f32');
do $$
declare a uuid:='85fda19a-81a2-47d1-840a-5df0bb744f11'; b uuid:='85fda19a-81a2-47d1-840a-5df0bb744f12'; r jsonb; g uuid;
begin
 if has_function_privilege('authenticated','public.reserve_generation(uuid,uuid,integer,integer)','EXECUTE') then raise exception 'Browser can reserve via RPC';end if;
 perform public.ensure_trial(a);perform public.ensure_trial(a);if public.credit_balance(a)<>1 then raise exception 'Trial duplication';end if;
 r:=public.reserve_generation(a,'85fda19a-81a2-47d1-840a-5df0bb744f21',1000,10000000);if r->>'status'<>'reserved' then raise exception 'Reserve failed %',r;end if;g:=(r->>'id')::uuid;
 if public.credit_balance(a)<>0 or public.credit_balance(b)<>0 then raise exception 'Incorrect balance';end if;
 r:=public.reserve_generation(a,'85fda19a-81a2-47d1-840a-5df0bb744f21',1000,10000000);if r->>'duplicate'<>'true' then raise exception 'Not idempotent';end if;
 if not public.finish_generation(g,a,false,null,'test',0,0,0) then raise exception 'Release failed';end if;
 if public.finish_generation(g,a,false,null,'test',0,0,0) then raise exception 'Duplicate release';end if;
 if public.credit_balance(a)<>1 then raise exception 'Release balance invalid';end if;
 insert into public.payments(user_id,order_id,pack_id,amount_paise,credits,days) values(a,'order_test','starter',19900,8,30);
 if public.capture_payment('test_wrong','order_test','pay_test',1,'INR')<>'mismatch' then raise exception 'Price tampering';end if;
 if public.capture_payment('test_capture','order_test','pay_test',19900,'INR')<>'captured' then raise exception 'Capture failed';end if;
 if public.capture_payment('test_replay','order_test','pay_test',19900,'INR')<>'duplicate' then raise exception 'Capture duplicate';end if;
 if public.credit_balance(a)<>9 then raise exception 'Credits duplicated';end if;
 if public.record_refund('test_refund','pay_test',true)<>'recorded' or public.credit_balance(a)<>1 then raise exception 'Refund credits not revoked';end if;
 if public.record_refund('test_refund','pay_test',true)<>'duplicate' then raise exception 'Refund replay';end if;
 insert into public.profiles values(a,'{"name":"A"}',now()),(b,'{"name":"B"}',now());
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','85fda19a-81a2-47d1-840a-5df0bb744f11',true);
select set_config('request.jwt.claims','{"sub":"85fda19a-81a2-47d1-840a-5df0bb744f11","role":"authenticated","session_id":"85fda19a-81a2-47d1-840a-5df0bb744f31"}',true);
do $$begin
 if (select count(*) from public.profiles)<>1 then raise exception 'RLS leak';end if;
 if exists(select 1 from public.profiles where user_id='85fda19a-81a2-47d1-840a-5df0bb744f12') then raise exception 'RLS leak cross-user';end if;
end$$;
reset role;
rollback;
