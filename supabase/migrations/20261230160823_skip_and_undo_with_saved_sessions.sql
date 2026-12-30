-- Calendar changes leave all saved sessions and their history in place.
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
  -- A one-day skip is valid even when no later workout fits.
  if planned_count > 1 and not exists (select 1 from jsonb_each(plan) d where d.value <> 'null'::jsonb)
  then raise exception 'No workout was rescheduled'; end if;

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
  update public.workout_calendar_skips set undone_at = statement_timestamp() where id = skipped.id;
end;
$function$;
