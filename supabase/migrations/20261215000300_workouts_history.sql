begin;

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null,
  member_id uuid not null,
  program_id uuid not null,
  workout_number smallint not null check (workout_number > 0),
  scheduled_on date not null check (isfinite(scheduled_on)),
  state text not null default 'scheduled' check (state in ('scheduled', 'completed', 'voided')),
  completed_at timestamptz,
  prescription_snapshot jsonb not null check (
    jsonb_typeof(prescription_snapshot) = 'object' and prescription_snapshot ? 'exercises'
  ),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (assignment_id, member_id, program_id) references public.program_assignments(id, member_id, program_id),
  check (state <> 'completed' or completed_at is not null),
  check (completed_at is null or isfinite(completed_at))
);
create unique index form_one_session_per_day
  on public.workout_sessions(member_id, scheduled_on) where state <> 'voided';
create index form_workout_sessions_member_date on public.workout_sessions(member_id, scheduled_on desc);
create index form_workout_sessions_assignment on public.workout_sessions(assignment_id);

create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.workout_sessions(id),
  prescription_id uuid not null references public.program_exercises(id),
  set_number smallint not null check (set_number > 0),
  reps smallint not null check (reps >= 0),
  load numeric(10,3),
  load_unit text check (load_unit in ('kg', 'lb')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, prescription_id, set_number),
  check (load is null or (load >= 0 and load <> 'NaN'::numeric)),
  check ((load is null) = (load_unit is null))
);
create index form_workout_sets_prescription on public.workout_sets(prescription_id);

create table public.workout_change_logs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.workout_sessions(id),
  actor_id uuid references public.profiles(id),
  record_type text not null check (record_type in ('workout_sessions', 'workout_sets')),
  record_id uuid not null,
  operation text not null check (operation in ('INSERT', 'UPDATE', 'DELETE')),
  previous_values jsonb,
  new_values jsonb,
  reason text,
  created_at timestamptz not null default now(),
  check ((previous_values is not null) = (operation <> 'INSERT')),
  check ((new_values is not null) = (operation <> 'DELETE'))
);
create index form_workout_logs_session_time on public.workout_change_logs(session_id, created_at desc);
create index form_workout_logs_actor on public.workout_change_logs(actor_id);

alter table public.workout_sessions enable row level security;
alter table public.workout_sets enable row level security;
alter table public.workout_change_logs enable row level security;
revoke all on public.workout_sessions, public.workout_sets, public.workout_change_logs from public, anon, authenticated;

create function form_private.audit_workout_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  old_row jsonb;
  new_row jsonb;
  change_id uuid;
  parent_id uuid;
begin
  if tg_op <> 'INSERT' then old_row := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then new_row := to_jsonb(new); end if;
  change_id := coalesce(new_row->>'id', old_row->>'id')::uuid;
  parent_id := case when tg_table_name = 'workout_sessions' then change_id
    else coalesce(new_row->>'session_id', old_row->>'session_id')::uuid end;

  insert into public.workout_change_logs (
    session_id, actor_id, record_type, record_id, operation, previous_values, new_values, reason
  ) values (
    parent_id, auth.uid(), tg_table_name, change_id,
    tg_op, old_row, new_row, nullif(current_setting('form.workout_reason', true), '')
  );
  return null;
end;
$$;

create function form_private.guard_session_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then raise exception 'Void a workout session to preserve its history'; end if;
  if row(new.id, new.assignment_id, new.member_id, new.program_id, new.workout_number, new.prescription_snapshot)
     is distinct from row(old.id, old.assignment_id, old.member_id, old.program_id, old.workout_number, old.prescription_snapshot)
  then raise exception 'The original workout prescription cannot be changed'; end if;
  return new;
end;
$$;

create function form_private.can_read_session(target_session uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workout_sessions where id = target_session
      and form_private.can_access_member(member_id, 'training')
  );
$$;

create function form_private.check_scheduling_date(target public.program_assignments, workout_date date)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if workout_date is null or not isfinite(workout_date) or workout_date < target.starts_on
    or (target.ends_before is not null and workout_date >= target.ends_before)
    or workout_date < (statement_timestamp() at time zone target.training_time_zone)::date
  then raise exception 'Choose a current or future date within the assignment'; end if;
end;
$$;

create function public.form_schedule_workout(assignment uuid, workout smallint, workout_date date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  target public.program_assignments%rowtype;
  snapshot jsonb;
  new_session uuid;
begin
  select * into target from public.program_assignments where id = assignment
    and form_private.can_manage_own_data(member_id) for update;
  if not found then raise exception 'Assignment unavailable' using errcode = '42501'; end if;
  perform form_private.check_scheduling_date(target, workout_date);

  if not exists (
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

create function public.form_update_workout_session(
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

create function public.form_save_workout_set(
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
  set reps = excluded.reps, load = excluded.load, load_unit = excluded.load_unit, notes = excluded.notes
  returning id into saved_set;
  return saved_set;
end;
$$;

create function public.form_remove_workout_set(set_id uuid, reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.workout_sessions s join public.workout_sets w on s.id = w.session_id
  where w.id = set_id and s.state <> 'voided'
    and form_private.can_access_member(s.member_id, 'workout_edit') for update of s;
  if not found then raise exception 'Set unavailable' using errcode = '42501'; end if;
  perform set_config('form.workout_reason', coalesce(reason, ''), true);
  delete from public.workout_sets where id = set_id;
end;
$$;

create trigger form_guard_session before update or delete on public.workout_sessions
for each row execute function form_private.guard_session_change();
create trigger form_workout_sessions_touch before update on public.workout_sessions
for each row execute function form_private.touch_updated_at();
create trigger form_workout_sets_touch before update on public.workout_sets
for each row execute function form_private.touch_updated_at();
create trigger form_workout_sessions_audit after insert or update on public.workout_sessions
for each row execute function form_private.audit_workout_change();
create trigger form_workout_sets_audit after insert or update or delete on public.workout_sets
for each row execute function form_private.audit_workout_change();

create policy form_sessions_read on public.workout_sessions for select to authenticated
using (form_private.can_access_member(member_id, 'training'));
create policy form_sets_read on public.workout_sets for select to authenticated
using (form_private.can_read_session(session_id));
create policy form_workout_audit_owner_read on public.workout_change_logs for select to authenticated
using ((select form_private.is_owner()));

grant select on public.workout_sessions, public.workout_sets, public.workout_change_logs to authenticated;
revoke all on function form_private.audit_workout_change(), form_private.guard_session_change(),
  form_private.can_read_session(uuid), form_private.check_scheduling_date(public.program_assignments,date)
  from public, anon, authenticated;
grant execute on function form_private.can_read_session(uuid) to authenticated;
revoke all on function public.form_schedule_workout(uuid,smallint,date),
  public.form_update_workout_session(uuid,text,date,timestamptz,text,text),
  public.form_save_workout_set(uuid,uuid,smallint,smallint,numeric,text,text,text),
  public.form_remove_workout_set(uuid,text) from public, anon, authenticated;
grant execute on function public.form_schedule_workout(uuid,smallint,date),
  public.form_update_workout_session(uuid,text,date,timestamptz,text,text),
  public.form_save_workout_set(uuid,uuid,smallint,smallint,numeric,text,text,text),
  public.form_remove_workout_set(uuid,text) to authenticated;

commit;
