-- One-time dashboard test. Replace PASTE_TEST_MEMBER_UID with the activated member's UID.
-- Run from the FORM project SQL Editor. This file is outside the migration folder.
begin;

do $demo$
declare
  member_input constant text := 'PASTE_TEST_MEMBER_UID';
  member_uuid uuid;
  exercise_uuid uuid;
  program_uuid uuid;
  first_day date := (statement_timestamp() at time zone 'Asia/Beirut')::date;
begin
  if member_input = 'PASTE_TEST_MEMBER_UID' then
    raise exception 'Replace PASTE_TEST_MEMBER_UID with your activated test member UID';
  end if;
  member_uuid := btrim(member_input)::uuid;

  perform 1 from public.profiles where id = member_uuid for update;
  if not found then
    raise exception 'This UID does not match a FORM profile';
  end if;

  if exists (select 1 from public.user_roles where user_id = member_uuid) then
    raise exception 'Choose the test member account rather than a staff account';
  end if;

  if not form_private.has_active_membership(member_uuid) then
    raise exception 'The test member needs an active membership';
  end if;

  if exists (
    select 1 from public.program_assignments
    where member_id = member_uuid and (ends_before is null or ends_before > first_day)
  ) then
    raise exception 'This member already has a current or future assignment. Nothing was changed.';
  end if;

  select id into exercise_uuid
  from public.exercises
  where lower(btrim(name)) = 'test bodyweight squat' and archived_at is null;

  if exercise_uuid is null then
    insert into public.exercises (name) values ('Test Bodyweight Squat')
    returning id into exercise_uuid;
  end if;

  insert into public.programs (title, notes)
  values ('Test Strength Program', 'Demo program for verifying the member dashboard.')
  returning id into program_uuid;

  insert into public.program_exercises (
    program_id, exercise_id, workout_number, position, workout_title,
    sets, reps_min, reps_max, rest_seconds
  ) values (program_uuid, exercise_uuid, 1, 1, 'Workout A', 3, 8, 10, 60);

  -- The publishing trigger requires the workout exercise to exist first.
  update public.programs set published_at = statement_timestamp() where id = program_uuid;

  insert into public.program_assignments (program_id, member_id, starts_on, training_time_zone)
  values (program_uuid, member_uuid, first_day, 'Asia/Beirut');
end;
$demo$;

commit;
