begin;
insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000000001', 'owner-a@example.test'),
  ('10000000-0000-0000-0000-000000000002', 'owner-b@example.test'),
  ('10000000-0000-0000-0000-000000000003', 'anonymous@example.test');

set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"is_anonymous":false}',true);
do $$
begin
  if public.hub_family_children_v1(false) <> '{"familyId":null,"children":[]}'::jsonb
     or exists(select 1 from public.families where owner_id=auth.uid()) then
    raise exception 'read must not provision';
  end if;
end;
$$;
select public.import_family_backup('{
    "format":"chinese-writing-practice-backup","version":1,
    "vocabulary":{
        "books":[{"id":"b","name":"原班級"}],
        "words":[{"id":"w","bookId":"b","word":"晴天"}],
        "exams":[{"id":"e","book":{"id":"b"},"questions":[{"word":"晴天"}]}]},
    "teachingProgress":{"records":[{"lesson":1}]},
    "writingRecords":{"天":[{"status":"can_write"}]}
}') as old_import;
select set_config('edu.qa.legacy', public.read_family_backup()::text, true);
select set_config('edu.qa.owner_a_family',id::text,true) from public.families where owner_id=auth.uid();
select set_config('edu.qa.owner_a_primary',id::text,true) from public.family_children where is_primary;
select set_config('edu.qa.owner_a_second',
  public.hub_add_child_v1(current_setting('edu.qa.owner_a_family')::uuid,
    '40000000-0000-0000-0000-000000000002')::text,true);
select set_config('edu.qa.first','{
  "format":"wordtreegarden-web-family","version":1,
  "curriculumPreference":{"publisher":"kang-xuan","year":115,"grade":2,"semester":1,"lesson":1},
  "subjects":{
    "zh":{"source":"personal-input","recipe":{"text":"森林","readings":[{"char":"森","zhuyin":"ㄙㄣ"},{"char":"林","zhuyin":"ㄌㄧㄣˊ"}],"largeStrokes":true},"auto":true,"review":[1]},
    "en":{"source":"personal-input","recipe":{"version":1,"materials":[{"word":"forest","hint":""}],"order":[0],"seed":10,"shuffled":false,"count":1},"auto":false}
  },
  "reading":{
    "bookshelf":{"source":"original-reading","version":1,"contentId":"a1b2c3d4","stage":"questions","page":0,"active":0,"answers":[1,null,null,null],"completed":[0]}
  }
}',true);

do $$
declare
  family uuid := current_setting('edu.qa.owner_a_family')::uuid;
  primary_child uuid := current_setting('edu.qa.owner_a_primary')::uuid;
  another_child uuid := current_setting('edu.qa.owner_a_second')::uuid;
  latest jsonb := current_setting('edu.qa.first')::jsonb;
  before_version jsonb := current_setting('edu.qa.legacy')::jsonb;
  op_one uuid := '50000000-0000-0000-0000-000000000001';
  op_two uuid := '50000000-0000-0000-0000-000000000002';
  result jsonb;
begin
  if public.hub_add_child_v1(family,another_child) <> another_child then
    raise exception 'same child creation request was not idempotent';
  end if;
  result := public.hub_family_children_v1(true);
  if (result->>'familyId')::uuid <> family or (result#>>'{children,0,id}')::uuid <> primary_child
      or jsonb_array_length(result->'children') <> 2 then
    raise exception 'original family or child IDs lost';
  end if;
  if public.hub_read_child_v1(family,primary_child)->'snapshot' <> 'null'::jsonb then
    raise exception 'legacy data unexpectedly present in Hub';
  end if;
  if public.hub_save_child_v1(family,primary_child,0,op_one,latest) <> 1
      or public.hub_save_child_v1(family,primary_child,0,op_one,latest) <> 1 then
    raise exception 'first mutation or idempotent retry failed';
  end if;
  if public.hub_read_child_v1(family,primary_child)->'snapshot' <> latest
      or public.hub_read_child_v1(family,another_child)->'snapshot' <> 'null'::jsonb then
    raise exception 'snapshot readback or child isolation failed';
  end if;
  begin
    perform public.hub_save_child_v1(family,primary_child,0,op_two,latest);
    raise exception 'stale revision unexpectedly overwrote data';
  exception when sqlstate 'PT409' then null; end;
  begin
    perform public.hub_save_child_v1(family,primary_child,1,op_two,
      jsonb_set(latest,'{subjects,zh,source}','"private-curriculum"'::jsonb));
    raise exception 'publisher material was accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.hub_save_child_v1(family,primary_child,1,op_two,
      jsonb_set(latest,'{reading,bookshelf,realName}','"sample"'::jsonb));
    raise exception 'unsupported child information was accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.hub_save_child_v1(family,primary_child,1,op_two,
      jsonb_set(latest,'{curriculumPreference,title}','"course content"'::jsonb));
    raise exception 'course content was allowed in curriculum preference';
  exception when invalid_parameter_value then null; end;
  if public.read_family_backup() <> before_version then
    raise exception 'existing Chinese backup revision, books, words, exams, or learning records changed';
  end if;
  begin
    insert into public.hub_family_learning_v1 values (family,another_child,1,op_two,latest);
    raise exception 'direct write bypassed revision control';
  exception when insufficient_privilege then null; end;
end;
$$;

select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
do $$
declare
  family uuid := current_setting('edu.qa.owner_a_family')::uuid;
  child uuid := current_setting('edu.qa.owner_a_primary')::uuid;
  other jsonb;
begin
  other := public.hub_family_children_v1(true);
  if (other->>'familyId')::uuid = family then raise exception 'owner B reused owner A'; end if;
  if exists(select 1 from public.hub_family_learning_v1) then raise exception 'RLS leaked rows'; end if;
  begin
    perform public.hub_add_child_v1(family,'40000000-0000-0000-0000-000000000003');
    raise exception 'an unrelated family received a child';
  exception when insufficient_privilege then null; end;
  begin
    perform public.hub_read_child_v1(family,child);
    raise exception 'foreign family RPC read succeeded';
  exception when insufficient_privilege then null; end;
  begin
    perform public.hub_save_child_v1(family,child,1,'50000000-0000-0000-0000-000000000002',
      current_setting('edu.qa.first')::jsonb);
    raise exception 'foreign family RPC write succeeded';
  exception when insufficient_privilege then null; end;
  begin
    perform public.hub_read_child_v1((other->>'familyId')::uuid,child);
    raise exception 'mixed foreign child in a valid family was accepted';
  exception when insufficient_privilege then null; end;
end;
$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true);
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$
begin
  begin
    perform public.hub_family_children_v1(true);
    raise exception 'anonymous Supabase session could provision';
  exception when insufficient_privilege then null; end;
end;
$$;
set local role anon;
do $$
begin
  begin
    perform public.hub_family_children_v1(false);
    raise exception 'anon role has function privileges';
  exception when insufficient_privilege then null; end;
  begin
    perform 1 from public.hub_family_learning_v1;
    raise exception 'anon role has table privileges';
  exception when insufficient_privilege then null; end;
end;
$$;
rollback;
