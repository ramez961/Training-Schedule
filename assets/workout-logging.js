(() => {
  'use strict';

  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const sessionFields = 'id, scheduled_on, state, notes, prescription_snapshot, sets:workout_sets(prescription_id, set_number, reps, load, load_unit, notes)';

  function element(tag, text, attributes = {}) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text) node.textContent = text;
    return node;
  }

  window.mountFormWorkout = async ({ root, client, assignment, memberId, today, signal }) => {
    const todayWeekday = new Date(today + 'T12:00:00Z').getUTCDay() || 7;
    let days = new Set(assignment.days.map(day => day.iso_weekday));
    let latest;
    let busy = false;
    let controls;
    const status = element('p', '', { role: 'status', class: 'workout-status' });

    async function loadLatest() {
      const { data, error } = await client.from('workout_sessions')
        .select(sessionFields)
        .eq('member_id', memberId)
        .lte('scheduled_on', today)
        .neq('state', 'voided')
        .order('scheduled_on', { ascending: false })
        .limit(1)
        .abortSignal(signal);
      if (error) throw error;
      latest = data[0];
    }

    async function save(action, success, failure) {
      if (busy || signal.aborted) return;
      busy = true;
      controls.disabled = true;
      status.textContent = '';
      try {
        await action();
        if (!signal.aborted) status.textContent = success;
      } catch {
        if (!signal.aborted) status.textContent = failure;
      } finally {
        busy = false;
        controls.disabled = false;
        controls.querySelector('[data-complete]')?.dispatchEvent(new Event('form:update-completion'));
      }
    }

    async function rpc(name, args) {
      const { error } = await client.rpc(name, args);
      if (error) throw error;
    }

    function heading(title) {
      return element('h2', title, { class: 'workout-heading' });
    }

    function preferences() {
      const form = element('form');
      const options = element('div', '', { class: 'workout-weekdays' });
      weekdays.forEach((name, index) => {
        const label = element('label');
        const input = element('input', '', { type: 'checkbox', value: String(index + 1) });
        input.checked = days.has(index + 1);
        label.append(input, document.createTextNode(name));
        options.append(label);
      });
      form.append(heading('Training days'), options,
        element('button', 'Save training days', { type: 'submit', class: 'secondary' }));
      form.addEventListener('submit', event => {
        event.preventDefault();
        const picked = [...options.querySelectorAll('input:checked')].map(input => Number(input.value));
        if (!picked.length) {
          status.textContent = 'Select at least one training day.';
          return;
        }
        void save(async () => {
          await rpc('form_set_training_days', { assignment: assignment.id, weekdays: picked });
          days = new Set(picked);
          if (!signal.aborted) refreshStart();
        }, 'Training days saved.', 'Could not save your training days. Try again.');
      });
      return form;
    }

    function refreshStart() {
      const start = controls.querySelector('[data-start]');
      if (!start) return;
      start.disabled = !days.has(todayWeekday);
      const hint = controls.querySelector('[data-start-hint]');
      hint.hidden = days.has(todayWeekday);
    }

    function startPanel() {
      const panel = element('section', '', { class: 'workout-panel' });
      const available = new Map();
      for (const prescription of assignment.program.workouts) {
        available.set(prescription.workout_number, prescription.workout_title);
      }
      const workouts = [...available.entries()].sort((a, b) => a[0] - b[0]);
      if (!workouts.length) return panel;
      const picker = element('select', '', { 'aria-label': 'Workout' });
      for (const [value, title] of workouts) picker.append(element('option', title, { value: String(value) }));
      const start = element('button', 'Start ' + workouts[0][1], {
        type: 'button', class: 'primary', 'data-start': ''
      });
      const hint = element('p', 'To start today, select and save today as a training day.', { 'data-start-hint': '' });
      picker.addEventListener('change', () => {
        start.textContent = 'Start ' + available.get(Number(picker.value));
      });
      start.addEventListener('click', () => void save(async () => {
        try {
          await rpc('form_schedule_workout', {
            assignment: assignment.id, workout: Number(picker.value), workout_date: today
          });
        } catch (error) {
          // A retry or another tab may already have created today's session.
          await loadLatest();
          if (latest?.scheduled_on !== today) throw error;
        }
        await loadLatest();
        if (latest?.scheduled_on !== today) throw new Error('Workout has not loaded');
        if (!signal.aborted) render();
      }, 'Workout ready.', 'Could not open today’s workout. Check your training days and try again.'));
      panel.append(heading('Today’s workout'));
      if (workouts.length > 1) panel.append(picker);
      panel.append(start, hint);
      return panel;
    }

    function savedSetText(set) {
      return set.load == null ? `${set.reps} reps` : `${set.reps} reps · ${set.load} ${set.load_unit}`;
    }

    function sessionPanel(session, editable) {
      const snapshot = session.prescription_snapshot;
      const completed = session.state === 'completed';
      const panel = element('section', '', { class: 'workout-panel' });
      panel.append(heading(snapshot.workout_title),
        element('p', completed ? `Completed · ${session.scheduled_on}` : `In progress · ${session.scheduled_on}`));
      const rows = [];
      const complete = element('button', 'Mark complete', {
        type: 'button', class: 'primary', 'data-complete': ''
      });
      function updateCompletion() {
        complete.disabled = busy || !rows.some(row => row.saved) || rows.some(row => row.dirty);
      }
      complete.addEventListener('form:update-completion', updateCompletion);
      for (const exercise of snapshot.exercises) {
        const group = element('div', '', { class: 'set-group' });
        group.append(element('h3', exercise.name));
        const existing = session.sets.filter(set => set.prescription_id === exercise.prescription_id);
        if (!editable) {
          const list = element('ul');
          for (const set of existing.sort((a, b) => a.set_number - b.set_number)) {
            list.append(element('li', `Set ${set.set_number} · ${savedSetText(set)}`));
          }
          if (existing.length) group.append(list);
          panel.append(group);
          continue;
        }
        for (let number = 1; number <= exercise.sets; number++) {
          const saved = existing.find(set => set.set_number === number);
          const row = { saved, dirty: false };
          rows.push(row);
          const form = element('form', '', { class: 'workout-set' });
          const reps = element('input', '', { type: 'number', min: '1', max: '32767', step: '1', required: '' });
          const load = element('input', '', { type: 'number', min: '0', max: '9999999.999', step: '0.001' });
          const unit = element('select');
          unit.append(element('option', 'kg', { value: 'kg' }), element('option', 'lb', { value: 'lb' }));
          const repsLabel = element('label', 'Reps');
          repsLabel.append(reps);
          const loadLabel = element('label', 'Weight');
          loadLabel.append(load);
          const unitLabel = element('label', 'Unit');
          unitLabel.append(unit);
          const button = element('button', saved ? 'Update set' : 'Save set', { type: 'submit', class: 'secondary' });
          if (saved) {
            reps.value = saved.reps;
            load.value = saved.load ?? '';
            unit.value = saved.load_unit || 'kg';
          }
          form.addEventListener('input', () => {
            row.dirty = true;
            updateCompletion();
          });
          form.addEventListener('submit', event => {
            event.preventDefault();
            const weight = load.value === '' ? null : Number(load.value);
            const logged = {
              session: session.id,
              prescription: exercise.prescription_id,
              requested_set_number: number,
              actual_reps: Number(reps.value),
              actual_load: weight,
              unit: weight === null ? null : unit.value,
              set_notes: saved?.notes || ''
            };
            void save(async () => {
              await rpc('form_save_workout_set', logged);
              row.saved = true;
              row.dirty = false;
              button.textContent = 'Update set';
            }, `Set ${number} saved.`, 'Could not save this set. Try again.');
          });
          form.append(element('strong', `Set ${number}`), repsLabel, loadLabel, unitLabel, button);
          group.append(form);
        }
        panel.append(group);
      }
      if (editable) {
        panel.append(element('p', 'Save at least one set and any changes before marking the workout complete.'), complete);
        complete.addEventListener('click', () => {
          if (complete.disabled) return;
          void save(async () => {
            await rpc('form_update_workout_session', {
              session: session.id, new_state: 'completed', workout_date: session.scheduled_on,
              actual_completion: null, session_notes: session.notes || ''
            });
            await loadLatest();
            if (!signal.aborted) render();
          }, 'Workout completed and saved.', 'Could not confirm completion. Click Check again to verify.');
        });
        updateCompletion();
      }
      return panel;
    }

    function render() {
      controls = element('fieldset', '', { class: 'workout-controls' });
      controls.append(preferences());
      if (latest?.scheduled_on === today) {
        controls.append(sessionPanel(latest, latest.state !== 'completed'));
      } else {
        controls.append(startPanel());
        if (latest) {
          const history = element('details', '', { class: 'program-workout' });
          history.append(element('summary', 'Most recent saved workout'), sessionPanel(latest, false));
          controls.append(history);
        }
      }
      root.replaceChildren(controls, status);
      refreshStart();
    }

    root.replaceChildren(element('p', 'Loading workout log…'));
    try {
      await loadLatest();
      if (!signal.aborted) render();
    } catch {
      if (!signal.aborted) root.replaceChildren(element('p', 'Could not load your workout log. Click Check again to retry.'));
    }
  };
})();
