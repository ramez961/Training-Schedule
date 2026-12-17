begin;

create table public.workout_personal_records (
  member_id uuid not null references public.profiles(id),
  exercise_id uuid not null references public.exercises(id),
  load numeric(10,3) not null check (load > 0 and load <> 'NaN'::numeric),
  load_unit text not null check (load_unit in ('kg', 'lb')),
  recorded_on date not null check (isfinite(recorded_on)),
  primary key (member_id, exercise_id)
);
alter table public.workout_personal_records enable row level security;
revoke all on public.workout_personal_records from public, anon, authenticated;
grant select on public.workout_personal_records to authenticated;
create policy form_read_personal_records on public.workout_personal_records for select to authenticated
using (form_private.can_access_member(member_id, 'training'));

create function public.form_save_personal_record(
  assignment uuid, prescription uuid, exercise uuid, recorded_load numeric, recorded_unit text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  target public.program_assignments%rowtype;
  today date;
  rounded_load numeric(10,3);
begin
  select a.* into target from public.program_assignments a
  where a.id = assignment and a.member_id = auth.uid() and form_private.has_active_membership(a.member_id);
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
$$;

create function public.form_remove_personal_record(exercise uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not form_private.has_active_membership(auth.uid()) then
    raise exception 'Active member access required' using errcode = '42501';
  end if;
  delete from public.workout_personal_records where member_id = auth.uid() and exercise_id = exercise;
end;
$$;

-- Members may review their own current injury note. This does not enable assessment submissions
-- or change the rule requiring an approved notice before collecting new health information.
create function public.form_my_latest_injury_note()
returns table (current_injuries text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.current_injuries, a.created_at
  from public.health_assessments a
  where a.member_id = auth.uid() and form_private.has_active_membership(a.member_id)
  order by a.created_at desc, a.id desc limit 1;
$$;

revoke all on function public.form_save_personal_record(uuid,uuid,uuid,numeric,text),
  public.form_remove_personal_record(uuid), public.form_my_latest_injury_note() from public, anon, authenticated;
grant execute on function public.form_save_personal_record(uuid,uuid,uuid,numeric,text),
  public.form_remove_personal_record(uuid), public.form_my_latest_injury_note() to authenticated;

commit;
