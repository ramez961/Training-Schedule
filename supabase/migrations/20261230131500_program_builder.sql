begin;

-- Publish a complete reusable program in one transaction. Member assignment
-- is a separate operation with the existing per-member permission checks.
create function form_private.publish_program(program_title text, program_notes text, workouts jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  new_program uuid;
  workout jsonb;
  workout_no integer;
  exercise jsonb;
  exercise_no integer;
  selected_exercise uuid;
  set_count integer;
  min_reps integer;
  max_reps integer;
begin
  if not form_private.is_training_staff() then
    raise exception 'Owner or coach access required' using errcode = '42501';
  end if;

  if coalesce(length(btrim(program_title)), 0) not between 1 and 160
    or length(coalesce(program_notes, '')) > 4000 then
    raise exception 'Enter a program name and keep notes within 4,000 characters';
  end if;
  if jsonb_typeof(workouts) is distinct from 'array' then
    raise exception 'Add at least one workout';
  end if;
  if jsonb_array_length(workouts) not between 1 and 14 then
    raise exception 'Add between 1 and 14 workouts';
  end if;

  insert into public.programs(title, notes)
  values (btrim(program_title), btrim(coalesce(program_notes, '')))
  returning id into new_program;

  for workout, workout_no in
    select value, ordinality::integer from jsonb_array_elements(workouts) with ordinality
  loop
    if coalesce(length(btrim(workout->>'title')), 0) not between 1 and 160
      or length(coalesce(workout->>'warmup', '')) > 2000 then
      raise exception 'Enter a name and valid warmup for workout %', workout_no;
    end if;
    if jsonb_typeof(workout->'exercises') is distinct from 'array' then
      raise exception 'Add exercises to workout %', workout_no;
    end if;
    if jsonb_array_length(workout->'exercises') not between 1 and 30 then
      raise exception 'Add between 1 and 30 exercises to workout %', workout_no;
    end if;

    for exercise, exercise_no in
      select value, ordinality::integer from jsonb_array_elements(workout->'exercises') with ordinality
    loop
      selected_exercise := (exercise->>'exercise_id')::uuid;
      set_count := (exercise->>'sets')::integer;
      min_reps := (exercise->>'reps_min')::integer;
      max_reps := (exercise->>'reps_max')::integer;
      if coalesce(set_count, 0) not between 1 and 30
        or coalesce(min_reps, 0) not between 1 and 999
        or coalesce(max_reps, 0) not between min_reps and 999
        or length(coalesce(exercise->>'notes', '')) > 1000 then
        raise exception 'Check sets, reps and notes in workout %, exercise %', workout_no, exercise_no;
      end if;
      perform 1 from public.exercises where id = selected_exercise and archived_at is null for share;
      if not found then
        raise exception 'Choose an exercise from the library for workout %, exercise %', workout_no, exercise_no;
      end if;

      insert into public.program_exercises (
        program_id, workout_number, position, exercise_id, workout_title, warmup, sets, reps_min, reps_max, notes
      ) values (
        new_program, workout_no, exercise_no, selected_exercise,
        btrim(workout->>'title'), btrim(coalesce(workout->>'warmup', '')),
        set_count, min_reps, max_reps, btrim(coalesce(exercise->>'notes', ''))
      );
    end loop;
  end loop;

  update public.programs set published_at = statement_timestamp() where id = new_program;
  return new_program;
end;
$$;

create function public.form_publish_program(program_title text, program_notes text, workouts jsonb)
returns uuid language sql security invoker set search_path = '' as $$
  select form_private.publish_program(program_title, program_notes, workouts);
$$;

revoke all on function form_private.publish_program(text,text,jsonb),
  public.form_publish_program(text,text,jsonb) from public, anon, authenticated;
grant execute on function form_private.publish_program(text,text,jsonb),
  public.form_publish_program(text,text,jsonb) to authenticated;

commit;
