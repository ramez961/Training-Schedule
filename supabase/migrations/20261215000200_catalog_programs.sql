begin;

set local search_path = pg_catalog, public, extensions;

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 160),
  muscle_groups text[] not null default '{}',
  instructions text not null default '',
  demo_reference text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index form_exercise_name on public.exercises(lower(btrim(name))) where archived_at is null;

create table public.equipment (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 160),
  total_quantity integer not null check (total_quantity >= 0),
  available_quantity integer not null check (available_quantity between 0 and total_quantity),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index form_equipment_name on public.equipment(lower(btrim(name)));

create table public.exercise_equipment (
  id uuid primary key default gen_random_uuid(),
  exercise_id uuid not null references public.exercises(id),
  equipment_id uuid not null references public.equipment(id),
  required_quantity integer not null default 1 check (required_quantity > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (exercise_id, equipment_id)
);
create index form_exercise_equipment_equipment on public.exercise_equipment(equipment_id);

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  previous_version_id uuid unique references public.programs(id),
  title text not null check (length(btrim(title)) between 1 and 160),
  notes text not null default '',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (previous_version_id is distinct from id)
);

create table public.program_exercises (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs(id),
  workout_number smallint not null check (workout_number > 0),
  position smallint not null check (position > 0),
  exercise_id uuid not null references public.exercises(id),
  alternative_exercise_id uuid references public.exercises(id),
  workout_title text not null check (length(btrim(workout_title)) between 1 and 160),
  warmup text not null default '',
  sets smallint not null check (sets > 0),
  reps_min smallint not null check (reps_min > 0),
  reps_max smallint not null check (reps_max >= reps_min),
  rest_seconds integer not null default 0 check (rest_seconds >= 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (program_id, workout_number, position),
  check (alternative_exercise_id is distinct from exercise_id)
);
create index form_program_exercises_exercise on public.program_exercises(exercise_id);
create index form_program_exercises_alternative on public.program_exercises(alternative_exercise_id);

create table public.program_assignments (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs(id),
  member_id uuid not null references public.profiles(id),
  starts_on date not null,
  ends_before date,
  training_time_zone text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, member_id, program_id),
  check (isfinite(starts_on) and (ends_before is null or (isfinite(ends_before) and starts_on < ends_before))),
  exclude using gist (member_id with =, daterange(starts_on, ends_before, '[)') with &&)
);
create index form_program_assignments_program_member on public.program_assignments(program_id, member_id);
create index form_program_assignments_member_start on public.program_assignments(member_id, starts_on);

create table public.training_days (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.program_assignments(id),
  iso_weekday smallint not null check (iso_weekday between 1 and 7),
  created_at timestamptz not null default now(),
  unique (assignment_id, iso_weekday)
);

create function form_private.exercise_is_available(target_exercise uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.exercises where id = target_exercise and archived_at is null)
    and not exists (
      select 1 from public.exercise_equipment ee
      join public.equipment e on e.id = ee.equipment_id
      where ee.exercise_id = target_exercise and e.available_quantity < ee.required_quantity
    );
$$;

create function form_private.can_read_program(target_program uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select form_private.is_owner() or exists (
    select 1 from public.program_assignments
    where program_id = target_program and form_private.can_access_member(member_id, 'training')
  );
$$;

create function form_private.can_read_training_days(target_assignment uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.program_assignments
    where id = target_assignment and form_private.can_access_member(member_id, 'training')
  );
$$;

create function form_private.guard_program_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if old.published_at is not null then raise exception 'Create a new version of this published program'; end if;
    if new.previous_version_id is distinct from old.previous_version_id then
      raise exception 'Program version lineage cannot be changed';
    end if;
  end if;

  if new.previous_version_id is not null and not exists (
    select 1 from public.programs where id = new.previous_version_id and published_at is not null
  ) then raise exception 'The preceding version must already be published'; end if;

  if new.published_at is not null then
    if not exists (select 1 from public.program_exercises where program_id = new.id) then
      raise exception 'Add workout exercises before publishing';
    end if;
    if exists (
      select 1 from public.program_exercises where program_id = new.id
      group by workout_number
      having count(distinct workout_title) > 1 or count(distinct warmup) > 1
    ) then raise exception 'Use one title and warmup per workout number'; end if;
    new.published_at := statement_timestamp();
  end if;
  return new;
end;
$$;

create function form_private.guard_program_exercise_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  target_program uuid;
  publication timestamptz;
begin
  if tg_op = 'UPDATE' and old.program_id <> new.program_id then
    raise exception 'Move exercise prescriptions by creating rows in the new draft';
  end if;
  if tg_op = 'DELETE' then target_program := old.program_id;
  else target_program := new.program_id;
  end if;
  select published_at into publication from public.programs where id = target_program for update;
  if not found or publication is not null then raise exception 'Exercise prescriptions require an unpublished program'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create function form_private.guard_program_assignment_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.training_time_zone) then
    raise exception 'Use a recognized training time zone';
  end if;
  if tg_op = 'UPDATE' then
    if row(new.id, new.member_id, new.program_id, new.starts_on, new.training_time_zone)
       is distinct from row(old.id, old.member_id, old.program_id, old.starts_on, old.training_time_zone) then
      raise exception 'End this assignment and create a new assignment for changes to its program or start';
    end if;
  else
    if not exists (select 1 from public.programs where id = new.program_id and published_at is not null) then
      raise exception 'Assign a published program version';
    end if;
    if exists (
      select 1 from public.program_exercises p where p.program_id = new.program_id
        and not form_private.exercise_is_available(p.exercise_id)
        and not form_private.exercise_is_available(p.alternative_exercise_id)
    ) then raise exception 'An exercise needs available equipment or an available approved alternative'; end if;
  end if;
  return new;
end;
$$;

create function public.form_set_training_days(assignment uuid, weekdays smallint[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  target public.program_assignments%rowtype;
begin
  select * into target from public.program_assignments where id = assignment for update;
  if not found or not form_private.can_manage_own_data(target.member_id) then
    raise exception 'Assignment unavailable' using errcode = '42501';
  end if;
  if target.ends_before is not null and target.ends_before <= (statement_timestamp() at time zone target.training_time_zone)::date then
    raise exception 'This assignment has ended';
  end if;
  if weekdays is null or coalesce(array_ndims(weekdays), 0) <> 1
    or cardinality(weekdays) not between 1 and 7
    or exists (select 1 from unnest(weekdays) d where d is null or d not between 1 and 7)
    or cardinality(weekdays) <> (select count(distinct d) from unnest(weekdays) d) then
    raise exception 'Choose between one and seven distinct weekdays (Monday = 1)';
  end if;
  -- Existing sessions keep their dates. Calendar reconciliation is an explicit action.
  delete from public.training_days where assignment_id = assignment and iso_weekday <> all(weekdays);
  insert into public.training_days (assignment_id, iso_weekday)
  select assignment, d from unnest(weekdays) d
  on conflict (assignment_id, iso_weekday) do nothing;
end;
$$;

create trigger form_guard_program before insert or update on public.programs
for each row execute function form_private.guard_program_write();
create trigger form_guard_program_exercise before insert or update or delete on public.program_exercises
for each row execute function form_private.guard_program_exercise_write();
create trigger form_guard_program_assignment before insert or update on public.program_assignments
for each row execute function form_private.guard_program_assignment_write();

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'exercises', 'equipment', 'exercise_equipment', 'programs', 'program_exercises',
    'program_assignments', 'training_days'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select on public.%I to authenticated', table_name);
    if table_name <> 'training_days' then
      execute format(
        'create trigger form_touch before update on public.%I for each row execute function form_private.touch_updated_at()',
        table_name
      );
    end if;
  end loop;

  foreach table_name in array array['exercises', 'equipment', 'exercise_equipment'] loop
    execute format(
      'create policy form_catalog_read on public.%I for select to authenticated using ((select form_private.can_read_catalog()))',
      table_name
    );
    execute format(
      'create policy form_catalog_owner_write on public.%I for all to authenticated using ((select form_private.is_owner())) with check ((select form_private.is_owner()))',
      table_name
    );
  end loop;

  foreach table_name in array array['programs', 'program_exercises', 'program_assignments'] loop
    execute format(
      'create policy form_program_owner_write on public.%I for all to authenticated using ((select form_private.is_owner())) with check ((select form_private.is_owner()))',
      table_name
    );
  end loop;
end;
$$;

create policy form_program_read on public.programs for select to authenticated
using (form_private.can_read_program(id));
create policy form_program_exercises_read on public.program_exercises for select to authenticated
using (form_private.can_read_program(program_id));
create policy form_program_assignments_read on public.program_assignments for select to authenticated
using (form_private.can_access_member(member_id, 'training'));
create policy form_training_days_read on public.training_days for select to authenticated
using (form_private.can_read_training_days(assignment_id));

grant insert (name, muscle_groups, instructions, demo_reference, archived_at),
  update (name, muscle_groups, instructions, demo_reference, archived_at) on public.exercises to authenticated;
grant insert (name, total_quantity, available_quantity),
  update (name, total_quantity, available_quantity) on public.equipment to authenticated;
grant insert (exercise_id, equipment_id, required_quantity), update (required_quantity),
  delete on public.exercise_equipment to authenticated;
grant insert (previous_version_id, title, notes), update (title, notes, published_at)
  on public.programs to authenticated;
grant insert (program_id, workout_number, position, exercise_id, alternative_exercise_id,
  workout_title, warmup, sets, reps_min, reps_max, rest_seconds, notes),
  update (workout_number, position, exercise_id, alternative_exercise_id, workout_title, warmup,
  sets, reps_min, reps_max, rest_seconds, notes), delete on public.program_exercises to authenticated;
grant insert (program_id, member_id, starts_on, ends_before, training_time_zone),
  update (ends_before) on public.program_assignments to authenticated;

revoke all on function form_private.exercise_is_available(uuid), form_private.can_read_program(uuid),
  form_private.can_read_training_days(uuid), form_private.guard_program_write(),
  form_private.guard_program_exercise_write(), form_private.guard_program_assignment_write()
  from public, anon, authenticated;
grant execute on function form_private.can_read_program(uuid),
  form_private.can_read_training_days(uuid) to authenticated;
revoke all on function public.form_set_training_days(uuid,smallint[]) from public, anon, authenticated;
grant execute on function public.form_set_training_days(uuid,smallint[]) to authenticated;

commit;
