begin;

alter table public.workout_sets add column checked boolean not null default true;

create table public.workout_calendar_skips (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null,
  member_id uuid not null,
  program_id uuid not null,
  skipped_on date not null,
  restored_on date not null,
  plan jsonb not null check (jsonb_typeof(plan) = 'object'),
  undone_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (assignment_id, member_id, program_id)
    references public.program_assignments(id, member_id, program_id),
  check (restored_on > skipped_on and restored_on <= skipped_on + 64)
);
create unique index form_one_active_skip_per_day on public.workout_calendar_skips (assignment_id, skipped_on)
  where undone_at is null;
create index form_calendar_skips_member on public.workout_calendar_skips(member_id);
alter table public.workout_calendar_skips enable row level security;
revoke all on public.workout_calendar_skips from public, anon, authenticated;
grant select on public.workout_calendar_skips to authenticated;
create policy form_read_calendar_skips on public.workout_calendar_skips for select to authenticated
using (form_private.can_access_member(member_id, 'training'));

create function public.form_skip_workout_today(assignment uuid, plan jsonb, restored_on date)
returns void language plpgsql security definer set search_path = '' as $$
declare
  target public.program_assignments%rowtype;
  today date;
  planned_count integer;
begin
  select * into target from public.program_assignments a where a.id = assignment
    and form_private.can_manage_own_data(a.member_id) for update;
  if not found then raise exception 'Assignment unavailable' using errcode = '42501'; end if;
  today := (statement_timestamp() at time zone target.training_time_zone)::date;
  if today < target.starts_on or restored_on is null or restored_on <= today
    or restored_on > today + 64
    or (target.ends_before is not null and restored_on > target.ends_before)
  then raise exception 'This schedule exceeds the assignment dates'; end if;
  if plan is null or jsonb_typeof(plan) <> 'object'
    or (plan -> today::text) is distinct from 'null'::jsonb then
    raise exception 'The plan must mark today as a rest day';
  end if;
  if exists (select 1 from jsonb_each(plan) d
    where d.key !~ '^\d{4}-\d{2}-\d{2}$'
      or (d.value <> 'null'::jsonb and (d.value #>> '{}') !~ '^[1-9][0-9]{0,4}$'))
  then raise exception 'Invalid date or workout number'; end if;
  select count(*) into planned_count from jsonb_each(plan) d;
  if planned_count <> restored_on - today or exists (
    select 1 from jsonb_each(plan) d where d.key::date < today or d.key::date >= restored_on
      or (d.value <> 'null'::jsonb and (jsonb_typeof(d.value) <> 'number' or not exists (
        select 1 from public.program_exercises p where p.program_id = target.program_id
          and p.workout_number = (d.value #>> '{}')::integer
      ))))
  then raise exception 'Invalid workout plan'; end if;
  if not exists (select 1 from jsonb_each(plan) d where d.value <> 'null'::jsonb)
  then raise exception 'No workout was rescheduled'; end if;
  if exists (
    select 1 from public.workout_sessions s where s.member_id = target.member_id
      and s.scheduled_on >= today and s.scheduled_on < restored_on and s.state <> 'voided'
  ) then raise exception 'A workout in this range has already been started or scheduled'; end if;

  insert into public.workout_calendar_skips(assignment_id, member_id, program_id, skipped_on, restored_on, plan)
  values (target.id, target.member_id, target.program_id, today, restored_on, plan);
end;
$$;

create function public.form_undo_workout_skip(assignment uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  target public.program_assignments%rowtype;
  today date;
  skipped public.workout_calendar_skips%rowtype;
begin
  select * into target from public.program_assignments a where a.id = assignment
    and form_private.can_manage_own_data(a.member_id) for update;
  if not found then raise exception 'Assignment unavailable' using errcode = '42501'; end if;
  today := (statement_timestamp() at time zone target.training_time_zone)::date;
  select * into skipped from public.workout_calendar_skips s
    where s.assignment_id = target.id and s.skipped_on = today and s.undone_at is null;
  if not found then raise exception 'No skip to undo today'; end if;
  if exists (select 1 from public.workout_sessions s where s.member_id = target.member_id
    and s.scheduled_on >= today and s.scheduled_on < skipped.restored_on and s.state <> 'voided')
  then raise exception 'A workout in this range has already been started or scheduled'; end if;
  update public.workout_calendar_skips set undone_at = statement_timestamp() where id = skipped.id;
end;
$$;

create function public.form_reset_workout_checks(session uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.workout_sessions s where s.id = session and s.state = 'scheduled'
    and form_private.can_access_member(s.member_id, 'workout_edit') for update;
  if not found then raise exception 'Only an unfinished workout can be reset' using errcode = '42501'; end if;
  perform set_config('form.workout_reason', 'Reset set checks', true);
  update public.workout_sets w set checked = false where w.session_id = session and w.checked;
end;
$$;

revoke all on function public.form_skip_workout_today(uuid,jsonb,date), public.form_undo_workout_skip(uuid),
  public.form_reset_workout_checks(uuid) from public, anon, authenticated;
grant execute on function public.form_skip_workout_today(uuid,jsonb,date), public.form_undo_workout_skip(uuid),
  public.form_reset_workout_checks(uuid) to authenticated;

create or replace function public.form_schedule_workout(assignment uuid, workout smallint, workout_date date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  target public.program_assignments%rowtype;
  snapshot jsonb;
  new_session uuid;
  override_number jsonb;
begin
  select * into target from public.program_assignments where id = assignment
    and form_private.can_manage_own_data(member_id) for update;
  if not found then raise exception 'Assignment unavailable' using errcode = '42501'; end if;
  perform form_private.check_scheduling_date(target, workout_date);

  select s.plan -> workout_date::text into override_number
  from public.workout_calendar_skips s
  where s.assignment_id = assignment and s.undone_at is null and s.skipped_on <= workout_date
  order by s.skipped_on desc limit 1;
  if override_number is not null then
    if override_number = 'null'::jsonb or override_number <> to_jsonb(workout) then
      raise exception 'Choose the workout shown on the adjusted calendar';
    end if;
  elsif not exists (
    select 1 from public.training_days
    where assignment_id = assignment and iso_weekday = extract(isodow from workout_date)
  ) then raise exception 'Choose one of the selected training days'; end if;

  select jsonb_build_object(
    'program_title', p.title,
    'workout_title', min(pe.workout_title),
    'warmup', min(pe.warmup),
    'exercises', jsonb_agg(jsonb_build_object(
      'prescription_id', pe.id, 'exercise_id', e.id, 'name', e.name,
      'instructions', e.instructions, 'sets', pe.sets, 'reps_min', pe.reps_min,
      'reps_max', pe.reps_max, 'rest_seconds', pe.rest_seconds, 'notes', pe.notes,
      'substituted_for', case when e.id <> pe.exercise_id then pe.exercise_id end
    ) order by pe.position)
  ) into snapshot
  from public.programs p join public.program_exercises pe on pe.program_id = p.id
  left join public.exercises e on e.id = case
    when form_private.exercise_is_available(pe.exercise_id) then pe.exercise_id
    when form_private.exercise_is_available(pe.alternative_exercise_id) then pe.alternative_exercise_id
  end
  where p.id = target.program_id and pe.workout_number = workout
  group by p.title
  having bool_and(e.id is not null);
  if snapshot is null then
    raise exception 'Workout unavailable or an exercise needs available equipment';
  end if;

  perform set_config('form.workout_reason', '', true);
  insert into public.workout_sessions (
    assignment_id, member_id, program_id, workout_number, scheduled_on, prescription_snapshot
  ) values (target.id, target.member_id, target.program_id, workout, workout_date, snapshot)
  returning id into new_session;
  return new_session;
end;
$$;

create or replace function public.form_save_workout_set(
  session uuid, prescription uuid, requested_set_number smallint, actual_reps smallint,
  actual_load numeric, unit text, set_notes text, reason text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  target public.workout_sessions%rowtype;
  saved_set uuid;
begin
  select * into target from public.workout_sessions where id = session
    and state <> 'voided' and form_private.can_access_member(member_id, 'workout_edit') for update;
  if not found then raise exception 'Workout unavailable' using errcode = '42501'; end if;
  if not exists (
    select 1 from jsonb_array_elements(target.prescription_snapshot->'exercises') e
    where e->>'prescription_id' = prescription::text
  ) then raise exception 'The exercise is outside this workout prescription'; end if;

  perform set_config('form.workout_reason', coalesce(reason, ''), true);
  insert into public.workout_sets (session_id, prescription_id, set_number, reps, load, load_unit, notes)
  values (session, prescription, requested_set_number, actual_reps, actual_load, unit, coalesce(set_notes, ''))
  on conflict (session_id, prescription_id, set_number) do update
  set reps = excluded.reps, load = excluded.load, load_unit = excluded.load_unit, notes = excluded.notes, checked = true
  returning id into saved_set;
  return saved_set;
end;
$$;

create or replace function public.form_update_workout_session(
  session uuid, new_state text, workout_date date, actual_completion timestamptz,
  session_notes text, reason text default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  target public.workout_sessions%rowtype;
  assignment public.program_assignments%rowtype;
  actual_time timestamptz;
begin
  select * into target from public.workout_sessions where id = session
    and form_private.can_access_member(member_id, 'workout_edit') for update;
  if not found then raise exception 'Workout unavailable' using errcode = '42501'; end if;
  if new_state is null or new_state not in ('scheduled', 'completed', 'voided')
    or workout_date is null then raise exception 'Choose a valid status and workout date'; end if;
  if target.state = 'voided' then raise exception 'This workout has been voided'; end if;
  if new_state = 'completed' and target.state <> 'completed'
    and workout_date is distinct from target.scheduled_on
  then raise exception 'Reschedule before marking this workout completed'; end if;
  if target.state = 'completed' and (workout_date is distinct from target.scheduled_on or new_state = 'scheduled') then
    raise exception 'Correct the completion time or void the completed workout';
  end if;

  if workout_date is distinct from target.scheduled_on then
    if new_state <> 'scheduled' then raise exception 'Only scheduled workouts can be moved'; end if;
    select * into assignment from public.program_assignments where id = target.assignment_id for update;
    perform form_private.check_scheduling_date(assignment, workout_date);
    -- A deliberate reschedule may use a different weekday from the recurring preferences.
  end if;

  if new_state = 'completed' and target.state <> 'completed' and not exists (
    select 1 from public.workout_sets s where s.session_id = session and s.checked
  ) then raise exception 'Save at least one set before completing the workout'; end if;
  if new_state = 'completed' then
    actual_time := coalesce(actual_completion, target.completed_at, statement_timestamp());
    if not isfinite(actual_time) or actual_time > statement_timestamp() then
      raise exception 'Choose a completion time that is not in the future';
    end if;
  elsif new_state = 'voided' then
    actual_time := target.completed_at;
  end if;
  perform set_config('form.workout_reason', coalesce(reason, ''), true);
  update public.workout_sessions
  set state = new_state, scheduled_on = workout_date, completed_at = actual_time, notes = coalesce(session_notes, '')
  where id = session;
end;
$$;

commit;
