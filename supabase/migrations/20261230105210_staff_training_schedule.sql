begin;

create function form_private.is_training_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select form_private.is_owner() or exists (
    select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'coach'
  );
$$;

create function form_private.can_manage_training_for(target_member uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select form_private.can_manage_own_data(target_member)
    or coalesce(target_member = auth.uid() and form_private.is_training_staff(), false);
$$;

create or replace function form_private.can_read_catalog()
returns boolean language sql stable security definer set search_path = '' as $$
  select form_private.is_training_staff() or form_private.has_active_membership(auth.uid());
$$;

CREATE OR REPLACE FUNCTION form_private.can_access_member(target_member uuid, permission text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select form_private.is_owner()
    or coalesce(target_member = auth.uid() and form_private.has_active_membership(target_member), false)
    or (permission in ('training', 'workout_edit') and target_member = auth.uid()
      and form_private.is_training_staff())
    or form_private.has_coach_access(target_member, permission);
$function$;

CREATE OR REPLACE FUNCTION public.form_save_checklist_weight(assignment uuid, prescription uuid, weight_value text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  target public.program_assignments%rowtype;
begin
  select a.* into target from public.program_assignments a
  where a.id = assignment and form_private.can_manage_training_for(a.member_id)
    and daterange(a.starts_on, a.ends_before, '[)') @> (statement_timestamp() at time zone a.training_time_zone)::date;
  if not found or not exists (
    select 1 from public.program_exercises p where p.id = prescription and p.program_id = target.program_id
  ) then raise exception 'Workout unavailable' using errcode = '42501'; end if;

  insert into public.workout_checklist_weights(member_id, program_id, prescription_id, weight_text)
  values (target.member_id, target.program_id, prescription, btrim(coalesce(weight_value, '')))
  on conflict (member_id, prescription_id) do update set weight_text = excluded.weight_text;
end;
$function$;

CREATE OR REPLACE FUNCTION public.form_schedule_workout(assignment uuid, workout smallint, workout_date date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  target public.program_assignments%rowtype;
  snapshot jsonb;
  new_session uuid;
  override_number jsonb;
begin
  select * into target from public.program_assignments where id = assignment
    and form_private.can_manage_training_for(member_id) for update;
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
$function$;

CREATE OR REPLACE FUNCTION public.form_set_training_days(assignment uuid, weekdays smallint[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  target public.program_assignments%rowtype;
begin
  select * into target from public.program_assignments where id = assignment for update;
  if not found or not form_private.can_manage_training_for(target.member_id) then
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
$function$;

CREATE OR REPLACE FUNCTION public.form_skip_workout_today(assignment uuid, plan jsonb, restored_on date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  target public.program_assignments%rowtype;
  today date;
  planned_count integer;
begin
  select * into target from public.program_assignments a where a.id = assignment
    and form_private.can_manage_training_for(a.member_id) for update;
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
$function$;

CREATE OR REPLACE FUNCTION public.form_undo_workout_skip(assignment uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  target public.program_assignments%rowtype;
  today date;
  skipped public.workout_calendar_skips%rowtype;
begin
  select * into target from public.program_assignments a where a.id = assignment
    and form_private.can_manage_training_for(a.member_id) for update;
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
$function$;

CREATE OR REPLACE FUNCTION public.form_update_checklist_checks(assignment uuid, workout smallint, workout_date date, prescription uuid DEFAULT NULL::uuid, set_number smallint DEFAULT NULL::smallint, is_checked boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  target public.program_assignments%rowtype;
  workout_session public.workout_sessions%rowtype;
  training_day date;
  exercise jsonb;
  weight_parts text[];
  saved_load numeric;
  saved_unit text;
  workout_complete boolean;
begin
  select a.* into target from public.program_assignments a
  where a.id = assignment and form_private.can_manage_training_for(a.member_id) for update;
  if not found then raise exception 'Assignment unavailable' using errcode = '42501'; end if;

  training_day := (statement_timestamp() at time zone target.training_time_zone)::date;
  if workout_date is distinct from training_day then raise exception 'The training day changed'; end if;
  perform form_private.check_scheduling_date(target, training_day);
  select s.* into workout_session from public.workout_sessions s
  where s.member_id = target.member_id and s.scheduled_on = training_day and s.state <> 'voided'
  for update;
  if workout_session.id is null then
    if is_checked is distinct from true then return; end if;
    perform public.form_schedule_workout(assignment, workout, training_day);
    select s.* into workout_session from public.workout_sessions s
    where s.member_id = target.member_id and s.scheduled_on = training_day and s.state <> 'voided';
  end if;

  if workout_session.assignment_id <> assignment or workout_session.workout_number <> workout then
    raise exception 'The scheduled workout has changed';
  end if;

  perform set_config('form.workout_reason', 'Checklist', true);
  if prescription is null and set_number is null and is_checked = false then
    update public.workout_sets w set checked = false where w.session_id = workout_session.id and w.checked;
  else
    select entry into exercise from jsonb_array_elements(workout_session.prescription_snapshot->'exercises') entry
      where entry->>'prescription_id' = prescription::text;
    if exercise is null or set_number is null or set_number < 1 or set_number > (exercise->>'sets')::integer
      or is_checked is null then raise exception 'Invalid exercise or set'; end if;

    if is_checked then
      select regexp_match(w.weight_text, '^([0-9]{1,7}(?:[.,][0-9]{1,3})?)\s*(kg|lb|lbs)?$', 'i')
        into weight_parts from public.workout_checklist_weights w
        where w.member_id = target.member_id and w.prescription_id = prescription;
      if weight_parts is not null then
        saved_load := replace(weight_parts[1], ',', '.')::numeric;
        saved_unit := case when lower(weight_parts[2]) in ('lb', 'lbs') then 'lb' else 'kg' end;
      end if;
      insert into public.workout_sets(session_id, prescription_id, set_number, reps, load, load_unit, checked)
      values (workout_session.id, prescription, set_number, 0, saved_load, saved_unit, true)
      on conflict on constraint workout_sets_session_id_prescription_id_set_number_key do update set checked = true
      where not workout_sets.checked;
    else
      update public.workout_sets w set checked = false
        where w.session_id = workout_session.id and w.prescription_id = prescription
          and w.set_number = form_update_checklist_checks.set_number and w.checked;
    end if;
  end if;

  select not exists (
    select 1 from jsonb_array_elements(workout_session.prescription_snapshot->'exercises') e
    cross join lateral generate_series(1, (e->>'sets')::integer) needed
    where not exists (
      select 1 from public.workout_sets w where w.session_id = workout_session.id
        and w.prescription_id = (e->>'prescription_id')::uuid and w.set_number = needed and w.checked
    )
  ) into workout_complete;

  if workout_complete and workout_session.state = 'scheduled' then
    update public.workout_sessions set state = 'completed', completed_at = statement_timestamp()
    where id = workout_session.id;
  elsif not workout_complete and workout_session.state = 'completed' then
    update public.workout_sessions set state = 'scheduled', completed_at = null
    where id = workout_session.id;
  end if;
end;
$function$;

CREATE OR REPLACE FUNCTION public.form_save_my_training_days(weekdays smallint[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  member uuid := auth.uid();
  target uuid;
begin
  if member is null then raise exception 'Sign in to save training days' using errcode = '42501'; end if;
  perform 1 from public.profiles p where p.id = member for update;
  if not found then
    raise exception 'Member access required' using errcode = '42501';
  end if;
  if weekdays is null or array_ndims(weekdays) is distinct from 1
    or cardinality(weekdays) not between 1 and 7
    or exists (select 1 from unnest(weekdays) as d where d is null or d not between 1 and 7)
    or cardinality(weekdays) <> (select count(distinct d) from unnest(weekdays) as d)
  then raise exception 'Choose at least one training day'; end if;

  insert into public.member_training_preferences(member_id, weekdays)
  values (member, array(select d from unnest(weekdays) d order by d))
  on conflict (member_id) do update set weekdays = excluded.weekdays;

  if form_private.can_manage_training_for(member) then
    select a.id into target from public.program_assignments a
    where a.member_id = member
      and (a.ends_before is null or a.ends_before > (statement_timestamp() at time zone a.training_time_zone)::date)
    order by a.starts_on asc limit 1;
    if target is not null then perform public.form_set_training_days(target, weekdays); end if;
  end if;
end;
$function$;

CREATE OR REPLACE FUNCTION public.form_save_personal_record(assignment uuid, prescription uuid, exercise uuid, recorded_load numeric, recorded_unit text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  target public.program_assignments%rowtype;
  today date;
  rounded_load numeric(10,3);
begin
  select a.* into target from public.program_assignments a
  where a.id = assignment and a.member_id = auth.uid() and form_private.can_manage_training_for(a.member_id);
  if not found then raise exception 'Current member program required' using errcode = '42501'; end if;
  today := (statement_timestamp() at time zone target.training_time_zone)::date;
  if not (daterange(target.starts_on, target.ends_before, '[)') @> today)
    or not exists (
      select 1 from public.program_exercises p where p.id = prescription and p.program_id = target.program_id
        and (p.exercise_id = exercise or p.alternative_exercise_id = exercise)
    ) then raise exception 'Choose an exercise in your current program'; end if;
  if recorded_load is null or recorded_load < 0.001 or recorded_load > 9999999.999
    or recorded_load = 'NaN'::numeric or recorded_unit is null or recorded_unit not in ('kg', 'lb')
  then raise exception 'Enter a positive weight in kg or lb'; end if;

  rounded_load := round(recorded_load, 3);
  insert into public.workout_personal_records(member_id, exercise_id, load, load_unit, recorded_on)
  values (target.member_id, exercise, rounded_load, recorded_unit, today)
  on conflict (member_id, exercise_id) do update
  set load = excluded.load, load_unit = excluded.load_unit, recorded_on = excluded.recorded_on
  where excluded.load * case when excluded.load_unit = 'lb' then 0.45359237 else 1 end
    > workout_personal_records.load * case when workout_personal_records.load_unit = 'lb' then 0.45359237 else 1 end;
  return found;
end;
$function$;

alter policy form_checklist_weight_read on public.workout_checklist_weights
using (form_private.can_manage_training_for(member_id));

create function public.form_ensure_staff_schedule()
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  member uuid := auth.uid();
  club_day date := (statement_timestamp() at time zone 'Asia/Beirut')::date;
  current_assignment uuid;
  standard_program uuid;
  days smallint[];
begin
  if member is null or not form_private.is_training_staff() then
    raise exception 'Owner or Coach access required' using errcode = '42501';
  end if;
  perform 1 from public.profiles p where p.id = member for update;
  if not found or not form_private.is_training_staff() then
    raise exception 'Staff profile unavailable' using errcode = '42501';
  end if;

  select a.id into current_assignment from public.program_assignments a
  where a.member_id = member and (a.ends_before is null or
    a.ends_before > (statement_timestamp() at time zone a.training_time_zone)::date)
  order by a.starts_on limit 1;
  if current_assignment is not null then return current_assignment; end if;

  select p.id into strict standard_program from public.programs p
  where p.title = 'FORM Original Five-Day Program' and p.published_at is not null;
  select pref.weekdays into days from public.member_training_preferences pref where pref.member_id = member;
  days := coalesce(days, array[1,2,4,5,6]::smallint[]);
  insert into public.program_assignments (program_id, member_id, starts_on, training_time_zone, is_standard_fallback)
  values (standard_program, member, club_day, 'Asia/Beirut', true)
  returning id into current_assignment;
  insert into public.training_days (assignment_id, iso_weekday)
  select current_assignment, day from unnest(days) day;
  return current_assignment;
end;
$$;

revoke all on function form_private.is_training_staff(),
  form_private.can_manage_training_for(uuid), public.form_ensure_staff_schedule()
  from public, anon, authenticated;
grant execute on function form_private.can_manage_training_for(uuid),
  public.form_ensure_staff_schedule() to authenticated;

commit;
