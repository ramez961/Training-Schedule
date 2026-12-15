-- Import the original FORM program as an unassigned template.
-- Assign a version separately to each member; existing assignments and workout history are preserved.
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

commit;
