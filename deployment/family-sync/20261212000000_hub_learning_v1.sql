-- Additive companion to chinese-writing-practice 8cfa9aec's family tables.
-- Apply only to an explicitly approved project after running the local acceptance.
begin;

create table public.hub_family_learning_v1 (
    family_id uuid not null,
    child_id uuid not null,
    revision bigint not null check (revision between 1 and 9007199254740991),
    mutation_id uuid not null,
    snapshot jsonb not null,
    primary key (family_id, child_id),
    foreign key (family_id, child_id) references public.family_children(family_id, id) on delete cascade
);
alter table public.hub_family_learning_v1 enable row level security;
revoke all on public.hub_family_learning_v1 from public, anon, authenticated;
grant select on public.hub_family_learning_v1 to authenticated;
create policy read_own_hub_child on public.hub_family_learning_v1 for select to authenticated
    using ((select auth.jwt()->>'is_anonymous') is distinct from 'true'
        and family_id in (select id from public.families where owner_id = (select auth.uid())));

create function public.hub_valid_recipe_v1(p_subject text, p_recipe jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
    row_data jsonb;
begin
    if jsonb_typeof(p_recipe) is distinct from 'object' then return false; end if;
    if p_subject = 'zh' then
        if p_recipe - array['text','readings','largeStrokes'] <> '{}'::jsonb
            or not (p_recipe ?& array['text','readings','largeStrokes'])
            or jsonb_typeof(p_recipe->'text') <> 'string'
            or char_length(p_recipe->>'text') not between 1 and 12000
            or jsonb_typeof(p_recipe->'largeStrokes') <> 'boolean'
            or jsonb_typeof(p_recipe->'readings') <> 'array' then return false; end if;
        if jsonb_array_length(p_recipe->'readings') not between 1 and 4000 then return false; end if;
        for row_data in select value from jsonb_array_elements(p_recipe->'readings') loop
            if jsonb_typeof(row_data) <> 'object' or row_data - array['char','zhuyin'] <> '{}'::jsonb
                or not (row_data ?& array['char','zhuyin'])
                or jsonb_typeof(row_data->'char') <> 'string' or char_length(row_data->>'char') <> 1
                or jsonb_typeof(row_data->'zhuyin') <> 'string' or char_length(row_data->>'zhuyin') > 5
                then return false; end if;
        end loop;
    else
        if p_recipe - array['version','materials','order','seed','shuffled','count'] <> '{}'::jsonb
            or not (p_recipe ?& array['version','materials','order','seed','shuffled','count'])
            or p_recipe->'version' <> '1'::jsonb or jsonb_typeof(p_recipe->'shuffled') <> 'boolean'
            or jsonb_typeof(p_recipe->'materials') <> 'array' or jsonb_typeof(p_recipe->'order') <> 'array'
            or jsonb_typeof(p_recipe->'seed') <> 'number' or jsonb_typeof(p_recipe->'count') <> 'number'
            or (p_recipe->>'seed') !~ '^[0-9]{1,10}$' or (p_recipe->>'count') !~ '^[0-9]{1,3}$'
            then return false; end if;
        if jsonb_array_length(p_recipe->'materials') not between 1 and 120
            or jsonb_array_length(p_recipe->'materials') <> jsonb_array_length(p_recipe->'order')
            or (p_recipe->>'seed')::bigint > 4294967295
            or (p_recipe->>'count')::integer not between 1 and jsonb_array_length(p_recipe->'materials')
            then return false; end if;
        for row_data in select value from jsonb_array_elements(p_recipe->'materials') loop
            if jsonb_typeof(row_data) <> 'object' or row_data - array['word','hint'] <> '{}'::jsonb
                or not (row_data ?& array['word','hint'])
                or jsonb_typeof(row_data->'word') <> 'string' or char_length(row_data->>'word') not between 1 and 48
                or jsonb_typeof(row_data->'hint') <> 'string' or char_length(row_data->>'hint') > 60
                then return false; end if;
        end loop;
        if exists (select 1 from jsonb_array_elements(p_recipe->'order') i
                   where jsonb_typeof(i) <> 'number' or i::text !~ '^[0-9]{1,3}$'
                      or i > to_jsonb(jsonb_array_length(p_recipe->'materials') - 1))
            or (select count(distinct i) from jsonb_array_elements(p_recipe->'order') i)
                <> jsonb_array_length(p_recipe->'materials') then return false; end if;
    end if;
    return true;
end;
$$;
revoke all on function public.hub_valid_recipe_v1(text, jsonb) from public, anon, authenticated;

create function public.hub_valid_snapshot_v1(p_snapshot jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
    entry jsonb;
    field text;
    slug text;
begin
    if jsonb_typeof(p_snapshot) is distinct from 'object' or octet_length(p_snapshot::text) > 1100000
        or p_snapshot - array['format','version','subjects','reading','curriculumPreference'] <> '{}'::jsonb
        or p_snapshot->>'format' is distinct from 'wordtreegarden-web-family'
        or p_snapshot->'version' is distinct from '1'::jsonb
        or jsonb_typeof(p_snapshot->'subjects') is distinct from 'object'
        or jsonb_typeof(p_snapshot->'reading') is distinct from 'object'
        or (p_snapshot->'subjects') - array['zh','en'] <> '{}'::jsonb
        or not (p_snapshot->'subjects' ?& array['zh','en']) then return false; end if;
    if p_snapshot ? 'curriculumPreference' then
        entry := p_snapshot->'curriculumPreference';
        if jsonb_typeof(entry) is distinct from 'object'
            or entry - array['publisher','year','grade','semester','lesson'] <> '{}'::jsonb
            or not (entry ?& array['publisher','year','grade','semester','lesson'])
            or entry->>'publisher' not in ('kang-xuan','nan-yi','han-lin')
            or jsonb_typeof(entry->'publisher') <> 'string'
            or (entry->'year')::text !~ '^[1-9][0-9]{0,2}$'
            or (entry->'grade')::text !~ '^[1-6]$'
            or (entry->'semester')::text !~ '^[12]$'
            or (entry->'lesson')::text !~ '^(null|[1-9][0-9]?)$'
            then return false; end if;
    end if;
    foreach field in array array['zh','en'] loop
        entry := p_snapshot->'subjects'->field;
        if entry = 'null'::jsonb then continue; end if;
        if jsonb_typeof(entry) <> 'object' or entry - array['source','recipe','previous','auto','review'] <> '{}'::jsonb
            or entry->>'source' is distinct from 'personal-input'
            or jsonb_typeof(entry->'auto') is distinct from 'boolean'
            or not public.hub_valid_recipe_v1(field, entry->'recipe')
            or (entry ? 'previous' and not public.hub_valid_recipe_v1(field, entry->'previous'))
            or (entry ? 'review' and jsonb_typeof(entry->'review') <> 'array')
            then return false; end if;
        if (entry ? 'review') and (jsonb_array_length(entry->'review') > 4000
            or exists (select 1 from jsonb_array_elements(entry->'review') i
                       where jsonb_typeof(i) <> 'number' or i::text !~ '^[0-9]{1,4}$'))
            then return false; end if;
    end loop;
    for slug, entry in select key, value from jsonb_each(p_snapshot->'reading') loop
        if slug not in ('bookshelf','lost-glove','seed-cup','rainy-game','shadow','magnet',
            'water-drops','seeds-travel','library-sign','rain-preparation','plant-care','crosswalk')
            or jsonb_typeof(entry) <> 'object'
            or entry - array['source','version','contentId','stage','page','active','answers','completed'] <> '{}'::jsonb
            or not (entry ?& array['source','version','contentId','stage','page','active','answers','completed'])
            or entry->>'source' is distinct from 'original-reading' or entry->'version' <> '1'::jsonb
            or jsonb_typeof(entry->'contentId') <> 'string' or jsonb_typeof(entry->'stage') <> 'string'
            or (entry->>'contentId') !~ '^[0-9a-f]{8}$' or entry->>'stage' not in ('reading','questions')
            or (entry->'page')::text !~ '^[0-9]{1,2}$' or (entry->'active')::text !~ '^[0-9]{1,2}$'
            or jsonb_typeof(entry->'answers') <> 'array' or jsonb_typeof(entry->'completed') <> 'array'
            then return false; end if;
        if jsonb_array_length(entry->'answers') > 20 or jsonb_array_length(entry->'completed') > 20
            or exists (select 1 from jsonb_array_elements(entry->'answers') i where i::text !~ '^(null|[0-9]{1,2})$')
            or exists (select 1 from jsonb_array_elements(entry->'completed') i where i::text !~ '^[0-9]{1,2}$')
            then return false; end if;
    end loop;
    return true;
end;
$$;
revoke all on function public.hub_valid_snapshot_v1(jsonb) from public, anon, authenticated;

-- Read never provisions an account. Pass true only after explicit opt-in.
create function public.hub_family_children_v1(p_provision boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    caller uuid := auth.uid();
    family uuid;
begin
    if caller is null or auth.jwt()->>'is_anonymous' = 'true' then
        raise exception 'authentication_required' using errcode = '42501';
    end if;
    if p_provision then
        insert into public.families (owner_id) values (caller) on conflict (owner_id) do nothing;
    end if;
    select id into family from public.families where owner_id = caller;
    if p_provision then
        insert into public.family_children (family_id) values (family) on conflict (family_id) where is_primary do nothing;
    end if;
    return jsonb_build_object('familyId', family, 'children', coalesce((
        select jsonb_agg(jsonb_build_object('id', child.id, 'primary', child.is_primary)
            order by child.is_primary desc, child.id)
        from public.family_children child where child.family_id = family
    ), '[]'::jsonb));
end;
$$;

-- A deliberately unnamed additional child keeps the existing primary child and its data.
create function public.hub_add_child_v1(p_family_id uuid, p_new_child_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
    if auth.uid() is null or auth.jwt()->>'is_anonymous' = 'true' or not exists (
        select 1 from public.families where id=p_family_id and owner_id=auth.uid()
    ) then raise exception 'child_access_required' using errcode = '42501'; end if;
    if p_new_child_id is null then raise exception 'child_identifier_required' using errcode = '22023'; end if;
    insert into public.family_children (id,family_id,is_primary) values (p_new_child_id,p_family_id,false)
      on conflict (id) do nothing;
    if not exists (
        select 1 from public.family_children where id=p_new_child_id and family_id=p_family_id and not is_primary
    ) then raise exception 'invalid_child_identifier' using errcode = '22023'; end if;
    return p_new_child_id;
end;
$$;

create function public.hub_read_child_v1(p_family_id uuid, p_child_id uuid) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
    saved public.hub_family_learning_v1;
begin
    if auth.uid() is null or auth.jwt()->>'is_anonymous' = 'true' or not exists (
        select 1 from public.family_children child join public.families family on family.id = child.family_id
        where child.family_id = p_family_id and child.id = p_child_id and family.owner_id = auth.uid()
    ) then raise exception 'child_access_required' using errcode = '42501'; end if;
    select * into saved from public.hub_family_learning_v1
      where family_id = p_family_id and child_id = p_child_id;
    return jsonb_build_object('familyId', p_family_id, 'childId', p_child_id,
        'revision', coalesce(saved.revision, 0), 'snapshot', saved.snapshot);
end;
$$;

create function public.hub_save_child_v1(
    p_family_id uuid, p_child_id uuid, p_expected_revision bigint, p_mutation_id uuid, p_snapshot jsonb
) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
    saved public.hub_family_learning_v1;
    revision_before bigint;
begin
    if auth.uid() is null or auth.jwt()->>'is_anonymous' = 'true' then
        raise exception 'authentication_required' using errcode = '42501';
    end if;
    perform 1 from public.family_children child join public.families family on family.id = child.family_id
      where child.family_id = p_family_id and child.id = p_child_id and family.owner_id = auth.uid()
      for update of child;
    if not found then raise exception 'child_access_required' using errcode = '42501'; end if;
    if p_expected_revision is null or p_expected_revision not between 0 and 9007199254740990
        or p_mutation_id is null or not public.hub_valid_snapshot_v1(p_snapshot) then
        raise exception 'invalid_hub_learning' using errcode = '22023';
    end if;
    select * into saved from public.hub_family_learning_v1
      where family_id = p_family_id and child_id = p_child_id;
    revision_before := coalesce(saved.revision, 0);
    if saved.mutation_id = p_mutation_id and saved.snapshot = p_snapshot
        and revision_before = p_expected_revision + 1 then return revision_before; end if;
    if revision_before <> p_expected_revision then
        raise exception 'hub_revision_conflict' using errcode = 'PT409';
    end if;
    insert into public.hub_family_learning_v1 (family_id, child_id, revision, mutation_id, snapshot)
      values (p_family_id, p_child_id, revision_before + 1, p_mutation_id, p_snapshot)
      on conflict (family_id, child_id) do update set revision = excluded.revision,
        mutation_id = excluded.mutation_id, snapshot = excluded.snapshot;
    return revision_before + 1;
end;
$$;

revoke all on function public.hub_add_child_v1(uuid, uuid) from public, anon, authenticated;
grant execute on function public.hub_add_child_v1(uuid, uuid) to authenticated;
revoke all on function public.hub_family_children_v1(boolean), public.hub_read_child_v1(uuid, uuid),
    public.hub_save_child_v1(uuid, uuid, bigint, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.hub_family_children_v1(boolean), public.hub_read_child_v1(uuid, uuid),
    public.hub_save_child_v1(uuid, uuid, bigint, uuid, jsonb) to authenticated;
commit;
