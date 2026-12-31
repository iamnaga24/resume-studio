-- Disposable local Supabase only, after BOTH migrations. Never run on production.
begin;
insert into auth.users(id,email,phone,phone_confirmed_at) values
 ('85fda19a-81a2-47d1-840a-5df0bb744f11','test-a@example.test','919876543210',now()),
 ('85fda19a-81a2-47d1-840a-5df0bb744f12','test-b@example.test','919876543211',now()),
 ('85fda19a-81a2-47d1-840a-5df0bb744f13','test-c@example.test','919876543212',null);
insert into auth.sessions(id,user_id) values
 ('85fda19a-81a2-47d1-840a-5df0bb744f31','85fda19a-81a2-47d1-840a-5df0bb744f11'),
 ('85fda19a-81a2-47d1-840a-5df0bb744f32','85fda19a-81a2-47d1-840a-5df0bb744f11'),
 ('85fda19a-81a2-47d1-840a-5df0bb744f33','85fda19a-81a2-47d1-840a-5df0bb744f12'),
 ('85fda19a-81a2-47d1-840a-5df0bb744f34','85fda19a-81a2-47d1-840a-5df0bb744f13');
do $$
declare u uuid:='85fda19a-81a2-47d1-840a-5df0bb744f11'; b uuid:='85fda19a-81a2-47d1-840a-5df0bb744f12'; c uuid:='85fda19a-81a2-47d1-840a-5df0bb744f13'; s uuid:='85fda19a-81a2-47d1-840a-5df0bb744f31'; s2 uuid:='85fda19a-81a2-47d1-840a-5df0bb744f32'; sb uuid:='85fda19a-81a2-47d1-840a-5df0bb744f33'; sc uuid:='85fda19a-81a2-47d1-840a-5df0bb744f34'; p jsonb:='{"name":"Same Name","phone":"+919876543210","email":"student@example.test","location":"Mysuru","sections":{"Education":"B.Com College A 2026","Skills":"Excel"}}';
begin
 if public.activate_student_session(c,sc)<>'unverified' then raise exception 'Unconfirmed phone admitted';end if;
 if public.activate_student_session(u,sb)<>'unverified' then raise exception 'Cross-user session admitted';end if;
 if public.activate_student_session(u,s)<>'active' then raise exception 'Activation failed';end if;
 if public.activate_student_session(b,sb)<>'active' then raise exception 'Second student failed';end if;
 if public.lock_student_profile(u,s,p)<>'locked_now' then raise exception 'Lock failed';end if;
 if public.lock_student_profile(u,s,p)<>'unchanged' then raise exception 'Exact replay not idempotent';end if;
 if public.lock_student_profile(u,s,jsonb_set(p,'{sections,Education}','"B.Tech College B 2027"'))<>'locked' then raise exception 'Same-name education swap succeeded';end if;
 if public.lock_student_profile(u,s,jsonb_set(p,'{email}','"friend@example.test"'))<>'locked' then raise exception 'Email swap succeeded';end if;
 if public.activate_student_session(u,s2)<>'active' then raise exception 'New login failed';end if;
 if public.lock_student_profile(u,s,p)<>'inactive' then raise exception 'Old session write accepted';end if;
 if (public.reserve_student_generation(u,s,gen_random_uuid(),1000,10000)->>'error')<>'inactive' then raise exception 'Old session reserved credit';end if;
 if has_table_privilege('authenticated','public.profiles','UPDATE') or has_function_privilege('authenticated','public.lock_student_profile(uuid,uuid,jsonb)','EXECUTE') then raise exception 'Client can mutate lock';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','85fda19a-81a2-47d1-840a-5df0bb744f11',true);
select set_config('request.jwt.claims','{"sub":"85fda19a-81a2-47d1-840a-5df0bb744f11","role":"authenticated","session_id":"85fda19a-81a2-47d1-840a-5df0bb744f31"}',true);
do $$begin
 if public.active_student_session() or (select count(*) from public.profiles)<>0 then raise exception 'Old JWT still reads data';end if;
end$$;
select set_config('request.jwt.claims','{"sub":"85fda19a-81a2-47d1-840a-5df0bb744f11","role":"authenticated","session_id":"85fda19a-81a2-47d1-840a-5df0bb744f32"}',true);
do $$begin
 if not public.active_student_session() or (select count(*) from public.profiles)<>1 then raise exception 'Active owner read failed';end if;
end$$;
reset role;
rollback;
