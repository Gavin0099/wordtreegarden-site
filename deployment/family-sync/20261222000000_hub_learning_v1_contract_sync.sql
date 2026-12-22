-- Extend the existing Family Snapshot v1 validators without rewriting stored snapshots.
begin;

create or replace function public.hub_valid_recipe_v1(p_subject text, p_recipe jsonb) returns boolean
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
                or jsonb_typeof(row_data->'word') <> 'string' or char_length(row_data->>'word') not between 1 and 100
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

create or replace function public.hub_valid_snapshot_v1(p_snapshot jsonb) returns boolean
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
    if (select count(*) from jsonb_object_keys(p_snapshot->'reading')) > 300 then return false; end if;
    for slug, entry in select key, value from jsonb_each(p_snapshot->'reading') loop
        if char_length(slug) > 80 or slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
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

commit;

/*
Production preflight (owner approval required):
1. Confirm the target and that 20261212000000_hub_learning_v1.sql is already applied.
   Record both live validator definitions and grants, and confirm the database recovery point.
2. Run the Node contract tests and rehearse apply and rollback on isolated PostgreSQL
   with synthetic snapshots. Check legacy snapshots, long English items, reading slug
   boundaries, and validator EXECUTE restrictions before approving the migration hash.
3. After apply, verify the two definitions and grants and check an approved synthetic
   Family save/read before broadening access.

Rollback SQL (run separately only after owner approval):
Restores the original validators and grants. Stored snapshots are kept; a snapshot
accepted only under the expanded rules can fail subsequent saves after rollback.
Review and preserve affected snapshots before reverting. If later migrations have
replaced these validators, reconcile their definitions before using this rollback.

begin;

create or replace function public.hub_valid_recipe_v1(p_subject text, p_recipe jsonb) returns boolean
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

create or replace function public.hub_valid_snapshot_v1(p_snapshot jsonb) returns boolean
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

commit;
*/
