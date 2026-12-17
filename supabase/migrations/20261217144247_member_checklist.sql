-- Seed the published index.html workout program for standard member accounts.
-- Preserve existing program versions and workout history.
begin;

do $import$
declare
  template_title constant text := 'FORM Original Five-Day Program';
  template_notes constant text := $form_notes$Effort: Leave 1–2 reps in reserve on most sets.
Rest: 2–3 minutes for compound lifts; 60–120 seconds for isolation work.
Progression: Reach the top of the rep range on every set with clean technique, then increase weight slightly.
Shoulder: Use comfortable ranges. Stop movements that reproduce pain; have persistent symptoms assessed by a physiotherapist.$form_notes$;
  catalog constant jsonb := $form_data$[
  {
    "workout_number": 1,
    "position": 1,
    "workout_title": "Upper A",
    "name": "Incline dumbbell press, neutral grip",
    "sets": 3,
    "reps_min": 6,
    "reps_max": 10,
    "notes": "",
    "warmup": "Chest and back\nLight cardio, 3 minutes.\nCable external rotation, 2 × 15 / arm; light rope face pull, 1 × 15.\nPain-free arm circles, 10 each direction.\nIncline dumbbell press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/incline-press.gif"
  },
  {
    "workout_number": 1,
    "position": 2,
    "workout_title": "Upper A",
    "name": "Seated chest press machine",
    "sets": 2,
    "reps_min": 8,
    "reps_max": 12,
    "notes": "",
    "warmup": "Chest and back\nLight cardio, 3 minutes.\nCable external rotation, 2 × 15 / arm; light rope face pull, 1 × 15.\nPain-free arm circles, 10 each direction.\nIncline dumbbell press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/chest-machine.gif"
  },
  {
    "workout_number": 1,
    "position": 3,
    "workout_title": "Upper A",
    "name": "Lat pulldown",
    "sets": 3,
    "reps_min": 8,
    "reps_max": 12,
    "notes": "",
    "warmup": "Chest and back\nLight cardio, 3 minutes.\nCable external rotation, 2 × 15 / arm; light rope face pull, 1 × 15.\nPain-free arm circles, 10 each direction.\nIncline dumbbell press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/lat-pulldown.gif"
  },
  {
    "workout_number": 1,
    "position": 4,
    "workout_title": "Upper A",
    "name": "Chest-supported row",
    "sets": 3,
    "reps_min": 8,
    "reps_max": 12,
    "notes": "",
    "warmup": "Chest and back\nLight cardio, 3 minutes.\nCable external rotation, 2 × 15 / arm; light rope face pull, 1 × 15.\nPain-free arm circles, 10 each direction.\nIncline dumbbell press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/chest-supported-row.gif"
  },
  {
    "workout_number": 1,
    "position": 5,
    "workout_title": "Upper A",
    "name": "Cable lateral raise",
    "sets": 3,
    "reps_min": 12,
    "reps_max": 20,
    "notes": "",
    "warmup": "Chest and back\nLight cardio, 3 minutes.\nCable external rotation, 2 × 15 / arm; light rope face pull, 1 × 15.\nPain-free arm circles, 10 each direction.\nIncline dumbbell press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/cable-lateral-raise.gif"
  },
  {
    "workout_number": 1,
    "position": 6,
    "workout_title": "Upper A",
    "name": "Reverse cable fly",
    "sets": 2,
    "reps_min": 12,
    "reps_max": 20,
    "notes": "",
    "warmup": "Chest and back\nLight cardio, 3 minutes.\nCable external rotation, 2 × 15 / arm; light rope face pull, 1 × 15.\nPain-free arm circles, 10 each direction.\nIncline dumbbell press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/reverse-cable-fly.gif"
  },
  {
    "workout_number": 1,
    "position": 7,
    "workout_title": "Upper A",
    "name": "Rope triceps pushdown",
    "sets": 2,
    "reps_min": 10,
    "reps_max": 15,
    "notes": "",
    "warmup": "Chest and back\nLight cardio, 3 minutes.\nCable external rotation, 2 × 15 / arm; light rope face pull, 1 × 15.\nPain-free arm circles, 10 each direction.\nIncline dumbbell press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/rope-pushdown.gif"
  },
  {
    "workout_number": 1,
    "position": 8,
    "workout_title": "Upper A",
    "name": "Dumbbell spider curl",
    "sets": 2,
    "reps_min": 10,
    "reps_max": 15,
    "notes": "",
    "warmup": "Chest and back\nLight cardio, 3 minutes.\nCable external rotation, 2 × 15 / arm; light rope face pull, 1 × 15.\nPain-free arm circles, 10 each direction.\nIncline dumbbell press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/spider-curl.gif"
  },
  {
    "workout_number": 2,
    "position": 1,
    "workout_title": "Lower A",
    "name": "45° leg press",
    "sets": 3,
    "reps_min": 8,
    "reps_max": 12,
    "notes": "",
    "warmup": "Quads\nLight cardio, 3 minutes.\nLeg swings, 10 each direction / leg; bodyweight squats, 1 × 15.\nBodyweight reverse lunges, 1 × 8 / leg.\nLeg press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/leg-press.gif"
  },
  {
    "workout_number": 2,
    "position": 2,
    "workout_title": "Lower A",
    "name": "Leg extension",
    "sets": 3,
    "reps_min": 10,
    "reps_max": 15,
    "notes": "",
    "warmup": "Quads\nLight cardio, 3 minutes.\nLeg swings, 10 each direction / leg; bodyweight squats, 1 × 15.\nBodyweight reverse lunges, 1 × 8 / leg.\nLeg press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/leg-extension.gif"
  },
  {
    "workout_number": 2,
    "position": 3,
    "workout_title": "Lower A",
    "name": "Dumbbell Romanian deadlift",
    "sets": 3,
    "reps_min": 8,
    "reps_max": 10,
    "notes": "",
    "warmup": "Quads\nLight cardio, 3 minutes.\nLeg swings, 10 each direction / leg; bodyweight squats, 1 × 15.\nBodyweight reverse lunges, 1 × 8 / leg.\nLeg press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/dumbbell-rdl.gif"
  },
  {
    "workout_number": 2,
    "position": 4,
    "workout_title": "Lower A",
    "name": "Seated leg curl",
    "sets": 2,
    "reps_min": 10,
    "reps_max": 15,
    "notes": "",
    "warmup": "Quads\nLight cardio, 3 minutes.\nLeg swings, 10 each direction / leg; bodyweight squats, 1 × 15.\nBodyweight reverse lunges, 1 × 8 / leg.\nLeg press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/seated-leg-curl.gif"
  },
  {
    "workout_number": 2,
    "position": 5,
    "workout_title": "Lower A",
    "name": "Dumbbell reverse lunge",
    "sets": 2,
    "reps_min": 8,
    "reps_max": 12,
    "notes": "Per leg.",
    "warmup": "Quads\nLight cardio, 3 minutes.\nLeg swings, 10 each direction / leg; bodyweight squats, 1 × 15.\nBodyweight reverse lunges, 1 × 8 / leg.\nLeg press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/reverse-lunge.gif"
  },
  {
    "workout_number": 2,
    "position": 6,
    "workout_title": "Lower A",
    "name": "Calf raise on leg press",
    "sets": 3,
    "reps_min": 10,
    "reps_max": 15,
    "notes": "",
    "warmup": "Quads\nLight cardio, 3 minutes.\nLeg swings, 10 each direction / leg; bodyweight squats, 1 × 15.\nBodyweight reverse lunges, 1 × 8 / leg.\nLeg press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/leg-press-calf.gif"
  },
  {
    "workout_number": 2,
    "position": 7,
    "workout_title": "Lower A",
    "name": "Hanging knee raise",
    "sets": 2,
    "reps_min": 10,
    "reps_max": 15,
    "notes": "",
    "warmup": "Quads\nLight cardio, 3 minutes.\nLeg swings, 10 each direction / leg; bodyweight squats, 1 × 15.\nBodyweight reverse lunges, 1 × 8 / leg.\nLeg press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/hanging-knee-raise.gif"
  },
  {
    "workout_number": 3,
    "position": 1,
    "workout_title": "Upper B",
    "name": "Flat dumbbell press, neutral grip",
    "sets": 3,
    "reps_min": 6,
    "reps_max": 10,
    "notes": "",
    "warmup": "Back and chest\nLight cardio, 3 minutes.\nCable external rotation, 2 × 15 / arm.\nLight reverse cable fly and low-to-high cable fly, 1 × 15 each.\nFlat dumbbell press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/flat-press.gif"
  },
  {
    "workout_number": 3,
    "position": 2,
    "workout_title": "Upper B",
    "name": "Single-arm dumbbell row",
    "sets": 3,
    "reps_min": 8,
    "reps_max": 12,
    "notes": "Per arm.",
    "warmup": "Back and chest\nLight cardio, 3 minutes.\nCable external rotation, 2 × 15 / arm.\nLight reverse cable fly and low-to-high cable fly, 1 × 15 each.\nFlat dumbbell press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/one-arm-row.gif"
  },
  {
    "workout_number": 3,
    "position": 3,
    "workout_title": "Upper B",
    "name": "Lat pulldown, comfortable grip",
    "sets": 2,
    "reps_min": 10,
    "reps_max": 12,
    "notes": "",
    "warmup": "Back and chest\nLight cardio, 3 minutes.\nCable external rotation, 2 × 15 / arm.\nLight reverse cable fly and low-to-high cable fly, 1 × 15 each.\nFlat dumbbell press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/neutral-pulldown.gif"
  },
  {
    "workout_number": 3,
    "position": 4,
    "workout_title": "Upper B",
    "name": "Low-to-high cable fly",
    "sets": 2,
    "reps_min": 12,
    "reps_max": 15,
    "notes": "",
    "warmup": "Back and chest\nLight cardio, 3 minutes.\nCable external rotation, 2 × 15 / arm.\nLight reverse cable fly and low-to-high cable fly, 1 × 15 each.\nFlat dumbbell press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/low-cable-fly.gif"
  },
  {
    "workout_number": 3,
    "position": 5,
    "workout_title": "Upper B",
    "name": "Cable lateral raise",
    "sets": 2,
    "reps_min": 12,
    "reps_max": 20,
    "notes": "",
    "warmup": "Back and chest\nLight cardio, 3 minutes.\nCable external rotation, 2 × 15 / arm.\nLight reverse cable fly and low-to-high cable fly, 1 × 15 each.\nFlat dumbbell press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/cable-lateral-raise.gif"
  },
  {
    "workout_number": 3,
    "position": 6,
    "workout_title": "Upper B",
    "name": "Reverse cable fly",
    "sets": 2,
    "reps_min": 12,
    "reps_max": 20,
    "notes": "",
    "warmup": "Back and chest\nLight cardio, 3 minutes.\nCable external rotation, 2 × 15 / arm.\nLight reverse cable fly and low-to-high cable fly, 1 × 15 each.\nFlat dumbbell press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/reverse-cable-fly.gif"
  },
  {
    "workout_number": 3,
    "position": 7,
    "workout_title": "Upper B",
    "name": "Dumbbell hammer curl",
    "sets": 2,
    "reps_min": 10,
    "reps_max": 15,
    "notes": "",
    "warmup": "Back and chest\nLight cardio, 3 minutes.\nCable external rotation, 2 × 15 / arm.\nLight reverse cable fly and low-to-high cable fly, 1 × 15 each.\nFlat dumbbell press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/hammer-curl.gif"
  },
  {
    "workout_number": 3,
    "position": 8,
    "workout_title": "Upper B",
    "name": "Reverse-grip cable pushdown",
    "sets": 2,
    "reps_min": 10,
    "reps_max": 15,
    "notes": "",
    "warmup": "Back and chest\nLight cardio, 3 minutes.\nCable external rotation, 2 × 15 / arm.\nLight reverse cable fly and low-to-high cable fly, 1 × 15 each.\nFlat dumbbell press: 1 × 10 at ~40% working weight, then 1 × 5 at ~70%.",
    "demo_reference": "assets/exercises/reverse-pushdown.gif"
  },
  {
    "workout_number": 4,
    "position": 1,
    "workout_title": "Lower B",
    "name": "Barbell Romanian deadlift",
    "sets": 3,
    "reps_min": 6,
    "reps_max": 10,
    "notes": "",
    "warmup": "Hamstrings and glutes\nLight cardio, 3 minutes.\nGlute bridges, 1 × 15; bodyweight hip hinges, 1 × 10.\nLight hip abduction, 1 × 15.\nBarbell Romanian deadlift: 1 × 10 with an appropriately light load, then 1 × 5 at ~60% working weight.",
    "demo_reference": "assets/exercises/barbell-rdl.gif"
  },
  {
    "workout_number": 4,
    "position": 2,
    "workout_title": "Lower B",
    "name": "Bulgarian split squat",
    "sets": 3,
    "reps_min": 8,
    "reps_max": 12,
    "notes": "Per leg.",
    "warmup": "Hamstrings and glutes\nLight cardio, 3 minutes.\nGlute bridges, 1 × 15; bodyweight hip hinges, 1 × 10.\nLight hip abduction, 1 × 15.\nBarbell Romanian deadlift: 1 × 10 with an appropriately light load, then 1 × 5 at ~60% working weight.",
    "demo_reference": "assets/exercises/bulgarian-split-squat.gif"
  },
  {
    "workout_number": 4,
    "position": 3,
    "workout_title": "Lower B",
    "name": "Barbell hip thrust",
    "sets": 3,
    "reps_min": 8,
    "reps_max": 12,
    "notes": "",
    "warmup": "Hamstrings and glutes\nLight cardio, 3 minutes.\nGlute bridges, 1 × 15; bodyweight hip hinges, 1 × 10.\nLight hip abduction, 1 × 15.\nBarbell Romanian deadlift: 1 × 10 with an appropriately light load, then 1 × 5 at ~60% working weight.",
    "demo_reference": "assets/exercises/hip-thrust.gif"
  },
  {
    "workout_number": 4,
    "position": 4,
    "workout_title": "Lower B",
    "name": "Seated leg curl",
    "sets": 3,
    "reps_min": 10,
    "reps_max": 15,
    "notes": "",
    "warmup": "Hamstrings and glutes\nLight cardio, 3 minutes.\nGlute bridges, 1 × 15; bodyweight hip hinges, 1 × 10.\nLight hip abduction, 1 × 15.\nBarbell Romanian deadlift: 1 × 10 with an appropriately light load, then 1 × 5 at ~60% working weight.",
    "demo_reference": "assets/exercises/seated-leg-curl.gif"
  },
  {
    "workout_number": 4,
    "position": 5,
    "workout_title": "Lower B",
    "name": "Leg extension",
    "sets": 2,
    "reps_min": 12,
    "reps_max": 15,
    "notes": "",
    "warmup": "Hamstrings and glutes\nLight cardio, 3 minutes.\nGlute bridges, 1 × 15; bodyweight hip hinges, 1 × 10.\nLight hip abduction, 1 × 15.\nBarbell Romanian deadlift: 1 × 10 with an appropriately light load, then 1 × 5 at ~60% working weight.",
    "demo_reference": "assets/exercises/leg-extension.gif"
  },
  {
    "workout_number": 4,
    "position": 6,
    "workout_title": "Lower B",
    "name": "Seated calf raise",
    "sets": 3,
    "reps_min": 10,
    "reps_max": 15,
    "notes": "",
    "warmup": "Hamstrings and glutes\nLight cardio, 3 minutes.\nGlute bridges, 1 × 15; bodyweight hip hinges, 1 × 10.\nLight hip abduction, 1 × 15.\nBarbell Romanian deadlift: 1 × 10 with an appropriately light load, then 1 × 5 at ~60% working weight.",
    "demo_reference": "assets/exercises/seated-calf-raise.gif"
  },
  {
    "workout_number": 4,
    "position": 7,
    "workout_title": "Lower B",
    "name": "Cable woodchop",
    "sets": 2,
    "reps_min": 10,
    "reps_max": 15,
    "notes": "Per side.",
    "warmup": "Hamstrings and glutes\nLight cardio, 3 minutes.\nGlute bridges, 1 × 15; bodyweight hip hinges, 1 × 10.\nLight hip abduction, 1 × 15.\nBarbell Romanian deadlift: 1 × 10 with an appropriately light load, then 1 × 5 at ~60% working weight.",
    "demo_reference": "assets/exercises/cable-woodchop.gif"
  },
  {
    "workout_number": 5,
    "position": 1,
    "workout_title": "Specialization",
    "name": "Dumbbell lateral raise",
    "sets": 3,
    "reps_min": 12,
    "reps_max": 20,
    "notes": "",
    "warmup": "Arms, delts and traps\nLight cardio, 3 minutes.\nCable external rotation, 1 × 15 / arm; light rope face pull, 1 × 15.\nLight cable curl and rope pushdown, 1 × 20 each.",
    "demo_reference": "assets/exercises/dumbbell-lateral-raise.gif"
  },
  {
    "workout_number": 5,
    "position": 2,
    "workout_title": "Specialization",
    "name": "Seated dumbbell curl",
    "sets": 3,
    "reps_min": 10,
    "reps_max": 15,
    "notes": "",
    "warmup": "Arms, delts and traps\nLight cardio, 3 minutes.\nCable external rotation, 1 × 15 / arm; light rope face pull, 1 × 15.\nLight cable curl and rope pushdown, 1 × 20 each.",
    "demo_reference": "assets/exercises/seated-curl.gif"
  },
  {
    "workout_number": 5,
    "position": 3,
    "workout_title": "Specialization",
    "name": "Rope pushdown",
    "sets": 3,
    "reps_min": 10,
    "reps_max": 15,
    "notes": "",
    "warmup": "Arms, delts and traps\nLight cardio, 3 minutes.\nCable external rotation, 1 × 15 / arm; light rope face pull, 1 × 15.\nLight cable curl and rope pushdown, 1 × 20 each.",
    "demo_reference": "assets/exercises/rope-pushdown.gif"
  },
  {
    "workout_number": 5,
    "position": 4,
    "workout_title": "Specialization",
    "name": "Rope hammer curl",
    "sets": 2,
    "reps_min": 10,
    "reps_max": 15,
    "notes": "",
    "warmup": "Arms, delts and traps\nLight cardio, 3 minutes.\nCable external rotation, 1 × 15 / arm; light rope face pull, 1 × 15.\nLight cable curl and rope pushdown, 1 × 20 each.",
    "demo_reference": "assets/exercises/rope-hammer-curl.gif"
  },
  {
    "workout_number": 5,
    "position": 5,
    "workout_title": "Specialization",
    "name": "Reverse-grip pushdown",
    "sets": 2,
    "reps_min": 10,
    "reps_max": 15,
    "notes": "",
    "warmup": "Arms, delts and traps\nLight cardio, 3 minutes.\nCable external rotation, 1 × 15 / arm; light rope face pull, 1 × 15.\nLight cable curl and rope pushdown, 1 × 20 each.",
    "demo_reference": "assets/exercises/reverse-pushdown.gif"
  },
  {
    "workout_number": 5,
    "position": 6,
    "workout_title": "Specialization",
    "name": "Dumbbell shrug",
    "sets": 2,
    "reps_min": 10,
    "reps_max": 15,
    "notes": "",
    "warmup": "Arms, delts and traps\nLight cardio, 3 minutes.\nCable external rotation, 1 × 15 / arm; light rope face pull, 1 × 15.\nLight cable curl and rope pushdown, 1 × 20 each.",
    "demo_reference": "assets/exercises/dumbbell-shrug.gif"
  }
]$form_data$::jsonb;
  program_uuid uuid;
begin
  lock table public.programs in share row exclusive mode;
  if exists (select 1 from public.programs where title = template_title) then
    raise notice 'The original FORM template already exists. No records changed.';
    return;
  end if;

  insert into public.exercises (name, demo_reference)
  select distinct row_data.name, row_data.demo_reference
  from jsonb_to_recordset(catalog) as row_data(name text, demo_reference text)
  on conflict (lower(btrim(name))) where archived_at is null do nothing;

  insert into public.programs (title, notes) values (template_title, template_notes)
  returning id into program_uuid;

  insert into public.program_exercises (program_id, exercise_id, workout_number, position,
    workout_title, warmup, sets, reps_min, reps_max, notes)
  select program_uuid, e.id, d.workout_number, d.position, d.workout_title, d.warmup,
    d.sets, d.reps_min, d.reps_max, d.notes
  from jsonb_to_recordset(catalog) as d(name text, workout_number smallint, position smallint,
    workout_title text, warmup text, sets smallint, reps_min smallint, reps_max smallint, notes text)
  join public.exercises e on lower(btrim(e.name)) = lower(btrim(d.name)) and e.archived_at is null;

  update public.programs set published_at = statement_timestamp() where id = program_uuid;
end;
$import$;


alter table public.program_assignments add column is_standard_fallback boolean not null default false;

-- Keep the existing owner assignment flow usable after a member receives the default.
create function form_private.end_standard_fallback() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  prior public.program_assignments%rowtype;
begin
  if new.is_standard_fallback then return new; end if;
  perform 1 from public.profiles p where p.id = new.member_id for update;
  select a.* into prior from public.program_assignments a
  where a.member_id = new.member_id and a.is_standard_fallback
    and daterange(a.starts_on, a.ends_before, '[)') @> new.starts_on
  for update;
  if not found then return new; end if;
  if exists (select 1 from public.workout_sessions s
       where s.assignment_id = prior.id and s.scheduled_on >= new.starts_on)
    or exists (select 1 from public.workout_calendar_skips s
       where s.assignment_id = prior.id and s.restored_on > new.starts_on)
  then raise exception 'The standard routine has workout history or an adjustment in this period' using errcode = '23P01'; end if;

  if prior.starts_on = new.starts_on then
    -- A placeholder assignment with no sessions or skip history can be replaced on its first day.
    delete from public.training_days d where d.assignment_id = prior.id;
    delete from public.program_assignments a where a.id = prior.id;
  else
    update public.program_assignments a set ends_before = new.starts_on where a.id = prior.id;
  end if;
  return new;
end;
$$;

create trigger form_end_standard_fallback before insert on public.program_assignments
for each row execute function form_private.end_standard_fallback();
revoke all on function form_private.end_standard_fallback() from public, anon, authenticated;

create table public.workout_checklist_weights (
  member_id uuid not null references public.profiles(id),
  program_id uuid not null references public.programs(id),
  prescription_id uuid not null references public.program_exercises(id),
  weight_text text not null check (char_length(weight_text) <= 40),
  primary key (member_id, prescription_id)
);

alter table public.workout_checklist_weights enable row level security;
revoke all on public.workout_checklist_weights from public, anon, authenticated;
grant select on public.workout_checklist_weights to authenticated;
create policy form_checklist_weight_read on public.workout_checklist_weights
for select to authenticated using (form_private.can_manage_own_data(member_id));

create function public.form_ensure_standard_assignment()
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  member uuid := auth.uid();
  club_zone constant text := 'Asia/Beirut';
  club_day date := (statement_timestamp() at time zone club_zone)::date;
  target public.program_assignments%rowtype;
  standard_program uuid;
  first_day date;
  next_start date;
  week_days constant smallint[] := array[1, 2, 4, 5, 6]::smallint[];
begin
  if public.form_access_state() <> 'active' then
    raise exception 'Active member access required' using errcode = '42501';
  end if;

  -- Serialize automatic assignments for the same member.
  perform 1 from public.profiles p where p.id = member for update;
  select a.* into target
  from public.program_assignments a
  where a.member_id = member
    and daterange(a.starts_on, a.ends_before, '[)') @> (statement_timestamp() at time zone a.training_time_zone)::date
  order by a.starts_on desc limit 1 for update;

  select p.id into standard_program from public.programs p
  where p.title = 'FORM Original Five-Day Program' and p.published_at is not null
  order by p.published_at, p.id limit 1;

  if target.id is null then
    if standard_program is null then raise exception 'Standard workout program unavailable'; end if;
    select greatest(club_day - (extract(isodow from club_day)::integer - 1), max(a.ends_before))
      into first_day from public.program_assignments a
      where a.member_id = member and a.ends_before <= club_day;
    select min(a.starts_on) into next_start from public.program_assignments a
      where a.member_id = member and a.starts_on > club_day;

    insert into public.program_assignments(program_id, member_id, starts_on, ends_before, training_time_zone, is_standard_fallback)
    values (standard_program, member, first_day, next_start, club_zone, true)
    returning * into target;
  end if;

  if exists (select 1 from public.programs p where p.id = target.program_id
       and p.title = 'FORM Original Five-Day Program') then
    delete from public.training_days d where d.assignment_id = target.id and d.iso_weekday <> all(week_days);
    insert into public.training_days(assignment_id, iso_weekday)
    select target.id, day from unnest(week_days) as day
    on conflict (assignment_id, iso_weekday) do nothing;
  end if;
  return target.id;
end;
$$;

create function public.form_save_checklist_weight(assignment uuid, prescription uuid, weight_value text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  target public.program_assignments%rowtype;
begin
  select a.* into target from public.program_assignments a
  where a.id = assignment and form_private.can_manage_own_data(a.member_id)
    and daterange(a.starts_on, a.ends_before, '[)') @> (statement_timestamp() at time zone a.training_time_zone)::date;
  if not found or not exists (
    select 1 from public.program_exercises p where p.id = prescription and p.program_id = target.program_id
  ) then raise exception 'Workout unavailable' using errcode = '42501'; end if;

  insert into public.workout_checklist_weights(member_id, program_id, prescription_id, weight_text)
  values (target.member_id, target.program_id, prescription, btrim(coalesce(weight_value, '')))
  on conflict (member_id, prescription_id) do update set weight_text = excluded.weight_text;
end;
$$;

create function public.form_update_checklist_checks(
  assignment uuid, workout smallint, workout_date date, prescription uuid default null,
  set_number smallint default null, is_checked boolean default false
)
returns void language plpgsql security definer set search_path = '' as $$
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
  where a.id = assignment and form_private.can_manage_own_data(a.member_id) for update;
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
$$;

revoke all on function public.form_ensure_standard_assignment(),
  public.form_save_checklist_weight(uuid,uuid,text),
  public.form_update_checklist_checks(uuid,smallint,date,uuid,smallint,boolean)
  from public, anon, authenticated;
grant execute on function public.form_ensure_standard_assignment(),
  public.form_save_checklist_weight(uuid,uuid,text),
  public.form_update_checklist_checks(uuid,smallint,date,uuid,smallint,boolean)
  to authenticated;

commit;
