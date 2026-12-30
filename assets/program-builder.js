(() => {
  'use strict';

  const { h } = window.FormUI;

  function field(label, control) {
    return h('label', { class: 'builder-field' }, h('span', {}, label), control);
  }

  function numberField(max, value) {
    return h('input', { type: 'number', min: 1, max, value, required: true });
  }

  function exercisePreview(exercise, open = false) {
    const guide = window.formExerciseGuide(exercise);
    if (!guide) return null;
    return h('details', { class: 'builder-demo', open },
      h('summary', {}, guide.image ? (guide.cues.length ? 'GIF and form cues' : 'Exercise GIF') : 'Form cues'),
      guide.image && h('img', { src: guide.image, alt: guide.exerciseName, loading: 'lazy', width: 110, height: 110 }),
      guide.provider && h('a', { href: guide.url, target: '_blank', rel: 'noopener noreferrer' }, '© ' + guide.provider),
      guide.cues.length > 0 && h('ul', {}, guide.cues.map(cue => h('li', {}, cue))),
      guide.externalDemo && h('a', { href: guide.externalDemo, target: '_blank', rel: 'noopener noreferrer' }, 'Watch exercise demonstration ↗'));
  }

  function workoutEditor(library, container) {
    const title = h('input', { required: true, maxlength: 160 });
    const warmup = h('textarea', { rows: 2, maxlength: 2000 });
    const search = h('input', { type: 'search', placeholder: 'Search exercises', autocomplete: 'off' });
    const choice = h('select');
    const selectedPreview = h('div');
    const add = h('button', { class: 'secondary', type: 'button' }, 'Add exercise');
    const list = h('ol', { class: 'builder-exercises' });
    const error = h('p', { class: 'form-note', role: 'status' });
    const rows = new Map();
    const workout = h('fieldset', { class: 'builder-workout' },
      h('legend', {}, 'Workout'), field('Workout name', title), field('Warmup (optional)', warmup),
      field('Find an exercise', search), field('Exercise library', choice), selectedPreview, add, error, list,
      h('button', { class: 'secondary', type: 'button', onclick: () => {
        workout.remove();
        container.querySelector('input')?.focus();
      } }, 'Remove workout'));

    function showPreview() {
      const exercise = library.find(item => item.id === choice.value);
      const preview = exercise && exercisePreview(exercise, true);
      selectedPreview.replaceChildren(...(preview ? [preview] : []));
    }

    function showOptions() {
      const term = search.value.trim().toLowerCase();
      const selected = choice.value;
      const options = library.filter(exercise => exercise.name.toLowerCase().includes(term));
      choice.replaceChildren(h('option', { value: '' }, options.length ? 'Select exercise' : 'No matching exercises'),
        ...options.map(exercise => h('option', { value: exercise.id }, exercise.name)));
      if (options.some(exercise => exercise.id === selected)) choice.value = selected;
      choice.disabled = !options.length;
      add.disabled = !options.length || rows.size >= 30;
      showPreview();
    }

    choice.addEventListener('change', showPreview);
    search.addEventListener('input', showOptions);
    add.addEventListener('click', () => {
      const exercise = library.find(item => item.id === choice.value);
      if (!exercise || rows.size >= 30) {
        error.textContent = 'Select an exercise to add.';
        choice.focus();
        return;
      }
      error.textContent = '';
      const sets = numberField(30, 3);
      const min = numberField(999, 8);
      const max = numberField(999, 12);
      const notes = h('textarea', { rows: 1, maxlength: 1000 });
      function validateReps() {
        max.setCustomValidity(max.valueAsNumber < min.valueAsNumber ? 'Enter at least the minimum reps.' : '');
      }
      min.addEventListener('input', validateReps);
      max.addEventListener('input', validateReps);
      const preview = exercisePreview(exercise);
      const row = h('li', {},
        h('div', { class: 'builder-row-heading' }, h('strong', {}, exercise.name),
          h('button', { type: 'button', class: 'secondary', 'aria-label': 'Remove ' + exercise.name, onclick: () => {
            rows.delete(row);
            row.remove();
            showOptions();
            search.focus();
          } }, 'Remove')),
        preview,
        h('div', { class: 'builder-reps' }, field('Sets', sets), field('Min reps', min), field('Max reps', max)),
        field('Exercise notes (optional)', notes));
      rows.set(row, () => ({ exercise_id: exercise.id, sets: sets.valueAsNumber,
        reps_min: min.valueAsNumber, reps_max: max.valueAsNumber, notes: notes.value }));
      list.append(row);
      sets.focus();
      search.value = '';
      choice.value = '';
      showOptions();
    });
    showOptions();
    container.append(workout);

    return () => ({
      title: title.value.trim(),
      warmup: warmup.value,
      exercises: Array.from(rows.values(), read => read())
    });
  }

  async function render(root, backend, dialog) {
    const status = h('p', { role: 'status' }, 'Loading exercises…');
    root.replaceChildren(status);
    let exercises;
    try {
      exercises = await backend.listExercises();
    } catch {
      if (status.parentNode !== root) return;
      status.textContent = 'Could not load the exercise library. Close and reopen to try again.';
      return;
    }
    if (status.parentNode !== root) return;
    if (!exercises.length) {
      status.textContent = 'The exercise library is empty.';
      return;
    }

    const title = h('input', { required: true, maxlength: 160 });
    const notes = h('textarea', { rows: 2, maxlength: 4000 });
    const workouts = h('div', { class: 'builder-workouts' });
    const editors = new WeakMap();
    const add = h('button', { type: 'button', class: 'secondary', onclick: () => addWorkout(true) }, 'Add workout');
    const save = h('button', { type: 'submit', class: 'primary' }, 'Publish program');
    const controls = h('fieldset', { class: 'builder-controls' },
      field('Program name', title), field('Program notes (optional)', notes), workouts,
      h('div', { class: 'actions' }, add, save));
    const form = h('form', {}, controls, status);
    status.textContent = 'Published programs are reusable by staff. Assign them from a member’s profile.';
    function addWorkout(focus) {
      if (workouts.childElementCount >= 14) {
        status.textContent = 'A program can have up to 14 workouts.';
        return;
      }
      const read = workoutEditor(exercises, workouts);
      const workout = workouts.lastElementChild;
      editors.set(workout, read);
      if (focus) workout.querySelector('input').focus();
    }
    addWorkout(false);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (controls.disabled) return;
      const plan = Array.from(workouts.children, workout => editors.get(workout)());
      if (!title.value.trim() || !plan.length || plan.some(workout => !workout.title || !workout.exercises.length)) {
        status.textContent = 'Name the program and each workout, and add an exercise to every workout.';
        return;
      }
      controls.disabled = true;
      dialog.dataset.saving = 'true';
      status.textContent = 'Publishing program…';
      try {
        await backend.publishProgram({ title: title.value.trim(), notes: notes.value, workouts: plan });
        root.replaceChildren(h('p', { role: 'status', tabindex: -1 },
          'Program published. It is now available in Assign a program.'));
        root.firstElementChild.focus();
      } catch (error) {
        status.textContent = error.code === 'PGRST202'
          ? 'Program publishing is waiting for the Supabase update.'
          : error.message || 'Could not publish the program. Try again.';
      } finally {
        controls.disabled = false;
        delete dialog.dataset.saving;
      }
    });
    root.replaceChildren(form);
  }

  const trigger = document.getElementById('create-program');
  const backend = document.body.hasAttribute('data-coach-dashboard') ? window.FormBackend.coach : window.FormBackend.owner;
  const root = h('div');
  const dialog = h('dialog', { class: 'app-dialog program-builder', 'aria-labelledby': 'builder-title' },
    h('header', { class: 'builder-row-heading' }, h('h2', { id: 'builder-title' }, 'Create program'),
      h('button', { class: 'secondary', type: 'button', autofocus: true, onclick: () => {
        if (!dialog.dataset.saving) dialog.close();
      } }, 'Close')), root);
  dialog.addEventListener('cancel', event => {
    if (dialog.dataset.saving) event.preventDefault();
  });
  dialog.addEventListener('close', () => {
    root.replaceChildren();
    trigger.closest('details').querySelector('summary').focus();
  });
  document.body.append(dialog);
  trigger.addEventListener('click', () => {
    trigger.closest('details').open = false;
    dialog.showModal();
    void render(root, backend, dialog);
  });
})();
