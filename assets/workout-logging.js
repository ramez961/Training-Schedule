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
    const isoWeekday = date => new Date(date + 'T12:00:00Z').getUTCDay() || 7;
    const shiftDate = (date, offset) => {
      const value = new Date(date + 'T12:00:00Z');
      value.setUTCDate(value.getUTCDate() + offset);
      return value.toISOString().slice(0, 10);
    };
    let selected = today;
    let days = new Set(assignment.days.map(day => day.iso_weekday));
    let weekSessions = [];
    let skips = [];
    let controlsAvailable = false;
    const available = new Map();
    for (const prescription of assignment.program.workouts) {
      const entries = available.get(prescription.workout_number) || [];
      entries.push(prescription);
      available.set(prescription.workout_number, entries);
    }
    const workouts = [...available.entries()].sort((a, b) => a[0] - b[0]);
    function workoutForDay(weekday) {
      const ordered = [...days].sort((a, b) => a - b);
      const index = ordered.indexOf(weekday);
      return index < 0 || workouts.length === 0 ? null : workouts[index % workouts.length];
    }

    function warmupCard(text) {
      const warmup = element('details');
      const list = element('ol', '', { class: 'program-warmup-list' });
      for (const step of text.split(/\r?\n/).filter(Boolean)) list.append(element('li', step));
      warmup.open = true;
      warmup.append(element('summary', 'Warmup'), list);
      return warmup;
    }
    let busy = false;
    let controls;
    const status = element('p', '', { role: 'status', class: 'workout-status' });

    async function loadWeek() {
      const monday = shiftDate(selected, 1 - isoWeekday(selected));
      const { data, error } = await client.from('workout_sessions')
        .select(controlsAvailable ? sessionFields.replace('load_unit, notes)', 'load_unit, notes, checked)') : sessionFields)
        .eq('member_id', memberId)
        .gte('scheduled_on', monday)
        .lte('scheduled_on', shiftDate(monday, 6))
        .neq('state', 'voided')
        .order('scheduled_on', { ascending: false })
        .abortSignal(signal);
      if (error) throw error;
      weekSessions = data;
    }


    async function loadSkips() {
      const {data,error} = await client.from('workout_calendar_skips')
        .select('skipped_on, restored_on, plan')
        .eq('assignment_id', assignment.id).is('undone_at',null)
        .gte('skipped_on',shiftDate(today,-64)).order('skipped_on',{ascending:false})
        .abortSignal(signal);
      if (error?.code === 'PGRST205' || error?.code === '42P01') return;
      if (error) throw error;
      controlsAvailable = true;
      skips = data;
    }

    function overrideFor(date) {
      const latest = skips.find(skip => skip.skipped_on <= date);
      return latest?.plan[date];
    }

    function plannedFor(date) {
      if (date < assignment.starts_on || (assignment.ends_before && date >= assignment.ends_before)) return null;
      const adjusted = overrideFor(date);
      if (adjusted === null) return null;
      if (adjusted === undefined) return workoutForDay(isoWeekday(date));
      const entries = available.get(adjusted);
      return entries ? [adjusted, entries] : null;
    }

    function showSkipPreview() {
      const index = number => workouts.findIndex(([id]) => id === number);
      const groupNames = workouts.map(([,entries]) => /lower|leg/i.test(entries[0].workout_title) ? 'lower' : 'upper');
      const template = weekdays.map((_,i) => {
        const planned = workoutForDay(i+1);
        return planned ? index(planned[0]) : null;
      });
      const planner = window.formBuildSkipPlanner(template,groupNames);
      const planned = plannedFor(today);
      let preview;
      try {
        preview = planner.plan(today, index(planned[0]), date => {
          const entry = plannedFor(date);
          return entry ? index(entry[0]) : null;
        }, [today]);
        if (assignment.ends_before && preview.restored > assignment.ends_before) throw new Error();
      } catch {
        status.textContent = 'No recovery-safe rearrangement fits this assignment. Your calendar is unchanged.';
        return;
      }
      const plan = Object.fromEntries(Object.entries(preview.changes).map(([date,n]) =>
        [date,n === null ? null : workouts[n][0]]));
      const dialog = element('dialog', '', { class:'form-member-demo', 'aria-label':'Skip today preview' });
      dialog.append(heading('Skip today?'), element('p','Review the next 14 days before confirming.'));
      const list = element('ol');
      for(let offset=0;offset<14;offset++){
        const day=shiftDate(today,offset);
        const entry=Object.hasOwn(plan,day) ? available.get(plan[day]) : plannedFor(day)?.[1];
        list.append(element('li',day+' · '+(offset===0?'Skipped':entry?.[0].workout_title||'Rest')));
      }
      const cancel = element('button','Cancel',{type:'button',class:'secondary',autofocus:''});
      const apply = element('button','Skip and rearrange',{type:'button',class:'primary'});
      const buttons = element('div','',{class:'actions'});
      buttons.append(cancel,apply);
      dialog.append(list,buttons);
      cancel.addEventListener('click',()=>dialog.close());
      dialog.addEventListener('close',()=>dialog.remove(),{once:true});
      apply.addEventListener('click',()=>{
        dialog.close();
        void save(async()=>{
          await rpc('form_skip_workout_today',{assignment:assignment.id,plan,restored_on:preview.restored});
          await loadSkips();
          if(!signal.aborted) render();
        },'Workout skipped. Your upcoming calendar was rearranged.','Could not skip today. Check that no workout has already started in this period.');
      });
      document.body.append(dialog);
      dialog.showModal();
    }

    function skipControls() {
      const panel=element('div','',{class:'actions'});
      if (!controlsAvailable || selected !== today) return panel;
      if (skips.some(skip=>skip.skipped_on===today)) {
        const undo=element('button','Undo last skip',{type:'button',class:'secondary'});
        undo.addEventListener('click',()=>void save(async()=>{
          await rpc('form_undo_workout_skip',{assignment:assignment.id});
          await loadSkips();
          if(!signal.aborted) render();
        },'Skip undone.','Could not undo this skip. A workout may already have started.'));
        panel.append(undo);
      } else if (plannedFor(today) && !weekSessions.some(session=>session.scheduled_on===today)) {
        const skip=element('button','Skip today',{type:'button',class:'secondary'});
        skip.addEventListener('click',showSkipPreview);
        panel.append(skip);
      }
      return panel;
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
      form.append(options,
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
          if (!signal.aborted) render();
        }, 'Training days saved.', 'Could not save your training days. Try again.');
      });
      return form;
    }

    function calendarPanel() {
      const panel = element('section', '', { class: 'member-calendar', 'aria-label': 'Training calendar' });
      const startDate = shiftDate(selected, 1 - isoWeekday(selected));
      const endDate = shiftDate(startDate, 6);
      const formatter = new Intl.DateTimeFormat('en-GB', { month: 'short', day: 'numeric', timeZone: 'UTC' });
      const dateLabel = date => formatter.format(new Date(date + 'T12:00:00Z'));
      const navigation = element('div', '', { class: 'member-week-controls' });
      const previous = element('button', '‹', { type: 'button', 'aria-label': 'Previous week' });
      const next = element('button', '›', { type: 'button', 'aria-label': 'Next week' });
      const current = element('button', 'Today', { type: 'button', 'aria-label': 'Today' });
      previous.addEventListener('click', () => void chooseDate(shiftDate(selected, -7), 'Previous week'));
      next.addEventListener('click', () => void chooseDate(shiftDate(selected, 7), 'Next week'));
      current.addEventListener('click', () => void chooseDate(today, 'Today'));
      navigation.append(previous, element('strong', dateLabel(startDate) + ' – ' + dateLabel(endDate)), current, next);
      const week = element('div', '', { class: 'member-days', role: 'group', 'aria-label': 'Days of the week' });
      weekdays.forEach((name, index) => {
        const date = shiftDate(startDate, index);
        const saved = weekSessions.find(session => session.scheduled_on === date);
        const label = saved ? (saved.state === 'completed' ? 'Completed' : 'In progress')
          : overrideFor(date) === null ? 'Skipped' : plannedFor(date)?.[1][0].workout_title || 'Rest';
        const day = element('button', '', {
          type: 'button', 'aria-pressed': String(date === selected), 'data-member-date': date
        });
        if (date === today) day.setAttribute('aria-current', 'date');
        day.append(element('strong', name), element('span', dateLabel(date)), element('span', label));
        day.addEventListener('click', () => void chooseDate(date));
        week.append(day);
      });
      panel.append(navigation, week);
      return panel;
    }

    async function chooseDate(date, navLabel) {
      if (signal.aborted || busy || date === selected) return;
      const previous = selected;
      const oldWeek = weekSessions;
      selected = date;
      await save(async () => {
        try {
          await loadWeek();
        } catch (error) {
          selected = previous;
          weekSessions = oldWeek;
          throw error;
        }
        if (!signal.aborted) render();
      }, '', 'Could not load that week. Try again.');
      if (!signal.aborted && selected === date) {
        const focus = navLabel ? controls.querySelector(`button[aria-label="${navLabel}"]`)
          : controls.querySelector(`[data-member-date="${date}"]`);
        focus?.focus();
      }
    }

    function exercisePreview(entries) {
      const list = element('div');
      for (const entry of entries) {
        const card = element('article', '', { class: 'member-exercise' });
        const info = element('div', '', { class: 'member-exercise-info' });
        const reps = entry.reps_min === entry.reps_max ? entry.reps_min : `${entry.reps_min}–${entry.reps_max}`;
        const rest = entry.rest_seconds ? ` · ${entry.rest_seconds} seconds rest` : '';
        const per = /^Per (arm|leg|side)\.$/i.exec(entry.notes || '');
        info.append(element('h3', entry.exercise?.name || 'Exercise unavailable'),
          element('p', `${entry.sets} sets × ${reps} reps${per ? ' / ' + per[1] : ''}${rest}`, { class: 'program-prescription' }));
        if (entry.notes && !per) info.append(element('p', entry.notes));
        card.append(info);
        const demo = window.formExercisePreview(entry.exercise);
        if (demo) card.append(demo);
        list.append(card);
      }
      return list;
    }

    function startPanel() {
      const panel = element('section', '', { class: 'workout-panel' });
      if (!workouts.length) return panel;
      const planned = plannedFor(selected);
      if (!planned) {
        panel.append(heading(overrideFor(selected) === null ? 'Workout skipped' : 'Rest day'), element('p', 'No workout scheduled.'));
        if (!days.size) panel.append(element('p', 'Set your training days to plan your week.'));
        return panel;
      }
      const picker = element('select', '', { 'aria-label': 'Workout' });
      for (const [number, entries] of workouts) {
        picker.append(element('option', entries[0].workout_title, { value: String(number) }));
      }
      picker.value = String(planned[0]);
      const start = element('button', '', { type: 'button', class: 'primary' });
      const preview = element('div');
      function selectWorkout() {
        const entries = [...available.get(Number(picker.value))].sort((a, b) => a.position - b.position);
        start.textContent = 'Start ' + entries[0].workout_title;
        const children = [heading(entries[0].workout_title)];
        if (entries[0].warmup) children.push(warmupCard(entries[0].warmup));
        children.push(exercisePreview(entries));
        preview.replaceChildren(...children);
      }
      picker.addEventListener('change', selectWorkout);
      start.addEventListener('click', () => void save(async () => {
        let alreadyScheduled;
        try {
          await rpc('form_schedule_workout', {
            assignment: assignment.id, workout: Number(picker.value), workout_date: today
          });
        } catch (error) { alreadyScheduled = error; }
        await loadWeek();
        if (!weekSessions.some(session => session.scheduled_on === today)) {
          throw alreadyScheduled || new Error('Workout has not loaded');
        }
        if (!signal.aborted) render();
      }, 'Workout ready.', 'Could not open today’s workout. Try again.'));
      if (workouts.length > 1 && overrideFor(selected) === undefined) panel.append(picker);
      panel.append(preview);
      if (selected === today) panel.append(start);
      else if (selected > today) panel.append(element('p', 'You can start this workout on its training day.'));
      selectWorkout();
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
      if (snapshot.warmup) panel.append(warmupCard(snapshot.warmup));
      const rows = [];
      let meter;
      const complete = element('button', 'Mark complete', {
        type: 'button', class: 'primary', 'data-complete': ''
      });
      function updateCompletion() {
        if (meter) meter.value = rows.filter(row => row.saved).length;
        complete.disabled = busy || !rows.some(row => row.saved) || rows.some(row => row.dirty);
      }
      complete.addEventListener('form:update-completion', updateCompletion);
      for (const exercise of snapshot.exercises) {
        const card = element('article', '', { class: 'member-exercise' });
        const group = element('div', '', { class: 'member-exercise-info' });
        card.append(group);
        const demo = window.formExercisePreview(exercise);
        if (demo) card.append(demo);
        group.append(element('h3', exercise.name));
        const reps = exercise.reps_min === exercise.reps_max ? exercise.reps_min : `${exercise.reps_min}–${exercise.reps_max}`;
        const qualifier = /^Per (arm|leg|side)\.$/i.exec(exercise.notes || '');
        group.append(element('p', `${exercise.sets} sets × ${reps} reps${qualifier ? ' / ' + qualifier[1] : ''}`, { class: 'program-prescription' }));
        if (exercise.notes && !qualifier) group.append(element('p', exercise.notes));
        const existing = session.sets.filter(set => set.prescription_id === exercise.prescription_id);
        if (!editable) {
          const list = element('ul');
          for (const set of existing.sort((a, b) => a.set_number - b.set_number)) {
            list.append(element('li', `Set ${set.set_number} · ${savedSetText(set)}`));
          }
          if (existing.length) group.append(list);
          panel.append(card);
          continue;
        }
        for (let number = 1; number <= exercise.sets; number++) {
          const saved = existing.find(set => set.set_number === number);
          const row = { saved: Boolean(saved && saved.checked !== false), dirty: false };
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
          const button = element('button', row.saved ? 'Update set' : 'Save set', { type: 'submit', class: 'secondary' });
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
        panel.append(card);
      }
      if (editable) {
        if (controlsAvailable) {
          const reset = element('button', 'Reset this workout', {type:'button',class:'secondary'});
          reset.addEventListener('click', () => {
            if (!window.confirm('Clear the saved set checks for this workout? Your weights and reps stay saved.')) return;
            void save(async()=>{
              await rpc('form_reset_workout_checks',{session:session.id});
              await loadWeek();
              if(!signal.aborted) render();
            },'Set checks cleared. Weights and reps are still saved.','Could not reset this workout.');
          });
          panel.append(reset);
        }
        meter = element('progress', '', { 'aria-label': 'Saved sets', max: String(rows.length || 1) });
        meter.value = rows.filter(row => row.saved).length;
        panel.prepend(meter);
        panel.append(element('p', 'Save at least one set and any changes before marking the workout complete.'), complete);
        complete.addEventListener('click', () => {
          if (complete.disabled) return;
          void save(async () => {
            await rpc('form_update_workout_session', {
              session: session.id, new_state: 'completed', workout_date: session.scheduled_on,
              actual_completion: null, session_notes: session.notes || ''
            });
            await loadWeek();
            if (!signal.aborted) render();
          }, 'Workout completed and saved.', 'Could not confirm completion. Click Check again to verify.');
        });
        updateCompletion();
      }
      return panel;
    }

    function render() {
      controls = element('fieldset', '', { class: 'workout-controls' });
      controls.append(calendarPanel(), skipControls());
      const settings = element('details', '', { class: 'member-training-settings' });
      settings.open = days.size === 0;
      settings.append(element('summary', 'Training days'), preferences());
      controls.append(settings);
      const saved = weekSessions.find(session => session.scheduled_on === selected);
      controls.append(saved ? sessionPanel(saved, saved.state !== 'completed') : startPanel());
      root.replaceChildren(controls, status);
    }

    root.replaceChildren(element('p', 'Loading workout log…'));
    try {
      await loadSkips();
      await loadWeek();
      if (!signal.aborted) render();
    } catch {
      if (!signal.aborted) root.replaceChildren(element('p', 'Could not load your workout log. Click Check again to retry.'));
    }
  };
})();
