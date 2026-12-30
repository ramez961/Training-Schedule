(() => {
  'use strict';

  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const standardTitle = 'FORM Original Five-Day Program';
  const html = value => String(value ?? '').replace(/[&<>"']/g, char =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const conciseDate = { day: 'numeric', month: 'short' };

  window.mountFormWorkout = async ({ root, client, assignment, memberId, today, signal }) => {
    const byId = id => root.querySelector('#' + id);
    const tabs = root.querySelector('.days');
    const panel = byId('session');
    const skipDialog = byId('skipDialog');
    const resetDialog = byId('resetDialog');
    const demoDialog = byId('demoDialog');
    const recordDialog = byId('personalRecordDialog');
    let recordExercise;
    const standard = assignment.program.title === standardTitle;
    if (!standard) {
      root.querySelector('.intro').textContent = assignment.program.title;
      const notes = root.querySelector('.notes details');
      notes.replaceChildren(notes.querySelector('summary'), ...(assignment.program.notes || '').split('\n').filter(Boolean).map(text => {
        const p = document.createElement('p');
        p.textContent = text;
        return p;
      }));
    }

    const byNumber = new Map();
    const exerciseDemos = new Map();
    for (const exercise of assignment.program.workouts) {
      for (const entry of [exercise.exercise, exercise.alternative]) {
        if (entry?.demo_reference) exerciseDemos.set(entry.id, entry.demo_reference);
      }
      const entries = byNumber.get(exercise.workout_number) || [];
      entries.push(exercise);
      byNumber.set(exercise.workout_number, entries);
    }
    const workouts = [...byNumber.entries()].sort(([a], [b]) => a - b);
    const numbers = workouts.map(([number]) => number);
    const days = assignment.days.map(day => day.iso_weekday).sort((a, b) => a - b);
    const template = labels.map((_, index) => {
      const slot = days.indexOf(index + 1);
      return slot === -1 ? null : slot % workouts.length;
    });
    const groups = workouts.map(([, exercises]) => /lower|leg/i.test(exercises[0].workout_title) ? 'lower' : 'upper');
    const planner = window.formBuildSkipPlanner(template, groups);
    const { add, weekday, normal, fromKey } = planner;
    const brief = date => fromKey(date).toLocaleDateString('en', conciseDate);
    const long = date => fromKey(date).toLocaleDateString('en', { ...conciseDate, weekday: 'long' });
    const weekOf = date => add(date, -weekday(date));
    const title = number => byNumber.get(number)?.[0].workout_title;
    const tabTitle = number => standard && number === 5 ? 'Arms' : title(number);
    let selected = today();
    let sessions = [];
    let skips = [];
    let weights = new Map();
    let saving = false;
    let loadingWeek = false;
    let pendingSkip;
    let renderedWorkout;
    let weightWrites = Promise.resolve();

    function setStatus(message) {
      const status = byId('checklist-status');
      status.textContent = message;
      status.hidden = !message;
    }

    async function result(request) {
      const { data, error } = await request.abortSignal(signal);
      if (error) throw error;
      return data;
    }

    const rpc = (name, args) => result(client.rpc(name, args));
    const sessionOn = date => sessions.find(session => session.scheduled_on === date);
    const skippedOn = date => skips.some(skip => skip.skipped_on === date);
    function planned(date) {
      if (date < assignment.starts_on || (assignment.ends_before && date >= assignment.ends_before)) return null;
      const latest = skips.find(skip => skip.skipped_on <= date);
      if (latest && Object.hasOwn(latest.plan, date)) return latest.plan[date];
      return numbers[normal(date)] ?? null;
    }

    async function loadSessions(date) {
      return result(client.from('workout_sessions')
        .select('scheduled_on, workout_number, prescription_snapshot, sets:workout_sets(prescription_id, set_number, checked, load, load_unit)')
        .eq('member_id', memberId)
        .gte('scheduled_on', weekOf(date))
        .lte('scheduled_on', add(weekOf(date), 6))
        .neq('state', 'voided'));
    }

    async function loadSkips() {
      skips = await result(client.from('workout_calendar_skips')
        .select('skipped_on, restored_on, plan')
        .eq('assignment_id', assignment.id).is('undone_at', null)
        .order('skipped_on', { ascending: false }));
    }

    async function loadWeights() {
      const rows = await result(client.from('workout_checklist_weights')
        .select('prescription_id, weight_text')
        .eq('member_id', memberId).eq('program_id', assignment.program_id));
      weights = new Map(rows.map(row => [row.prescription_id, row.weight_text]));
    }

    function renderCalendar() {
      const first = weekOf(selected);
      const currentToday = today();
      byId('weekRange').textContent = `${brief(first)} – ${brief(add(first, 6))}`;
      tabs.innerHTML = labels.map((label, i) => {
        const date = add(first, i);
        const number = sessionOn(date)?.workout_number ?? planned(date);
        const shortTitle = sessionOn(date)?.prescription_snapshot.workout_title;
        const name = number === null ? (skippedOn(date) ? 'Skipped' : 'Rest') :
          tabTitle(number) || shortTitle;
        return `<button type="button" class="day" role="tab" id="tab-${i}" aria-controls="session" aria-selected="${date === selected}" tabindex="${date === selected ? 0 : -1}" data-day="${i}" data-rest="${number === null}" data-today="${date === currentToday}"><b>${label}</b><span class="day-date">${brief(date).replace(/^\D+/, '<span class="day-month">$&</span>')}</span><span class="day-name">${html(name)}</span></button>`;
      }).join('');
      panel.setAttribute('aria-labelledby', 'tab-' + weekday(selected));
      byId('goToday').hidden = selected === currentToday;
      updateSkipButton();
      const restored = skips[0]?.restored_on;
      const adjusted = restored && restored > currentToday;
      byId('scheduleStatus').hidden = !adjusted;
      byId('scheduleMessage').textContent = adjusted ? `Adjusted schedule. Usual weekly pattern resumes ${long(restored)}.` : '';
      byId('undoSkip').hidden = !skippedOn(currentToday);
      byId('undoSkip').disabled = saving;
    }

    function nextWorkout(date) {
      let next = add(date, 1);
      for (let i = 0; i < 65 && planned(next) === null; i++) next = add(next, 1);
      return planned(next) === null ? '' : `Your next workout is ${tabTitle(planned(next))} on ${long(next)}.`;
    }

    function restView(date) {
      const skipped = skippedOn(date);
      const sunday = weekday(date) === 6 && !skipped;
      let note = weekday(date) === 2 ? 'Walking or light mobility.' : sunday ? 'Full recovery.' : 'Recovery day.';
      if (skipped) {
        note = nextWorkout(date) || 'Your workout has been postponed.';
      }
      const activity = sunday ? ['Take a full recovery day.', 'Keep to comfortable everyday movement; extra exercise is optional.'] :
        ['Take an easy walk at a comfortable pace, if you feel like it.', 'Optional light mobility within a comfortable, pain-free range.'];
      return `<div class="rest-card"><div class="meta">${long(date)}</div><h2>${skipped ? 'Workout postponed' : 'Rest day'}</h2><p>${html(note)}${skipped ? '' : ' No scheduled workout.'}</p><div class="rest-activities"><h3>${sunday ? 'Recovery activity' : 'Optional activity'}</h3><ul>${activity.map(text => `<li>${text}</li>`).join('')}</ul><p class="rest-reminder">Prioritize sleep and recovery.</p></div></div>`;
    }

    function workoutOn(date) {
      const session = sessionOn(date);
      const number = session?.workout_number ?? planned(date);
      if (number === null) return null;
      const entries = byNumber.get(number)?.slice().sort((a, b) => a.position - b.position);
      const exercises = session?.prescription_snapshot.exercises || entries?.map(entry => ({
        ...entry, prescription_id: entry.id, exercise_id: entry.exercise?.id,
        name: entry.exercise?.name, demo_reference: entry.exercise?.demo_reference
      }));
      const [focus, ...warmup] = (session?.prescription_snapshot.warmup || entries?.[0].warmup || '').split('\n');
      return {
        title: session?.prescription_snapshot.workout_title || title(number),
        exercises, focus: standard ? focus : '',
        warmup: (standard ? warmup : [focus, ...warmup]).filter(Boolean),
        number,
        editable: date === today() && planned(date) !== null,
        sets: session?.sets || []
      };
    }

    function updateChecks() {
      const workout = renderedWorkout;
      panel.classList.toggle('session-locked', !workout.editable);
      let total = 0;
      let complete = 0;
      workout.exercises.forEach((exercise, index) => {
        let count = 0;
        for (let i = 1; i <= exercise.sets; i++) {
          const checked = workout.sets.some(set =>
            set.prescription_id === exercise.prescription_id && set.set_number === i && set.checked);
          const button = panel.querySelector(`[data-ex="${index}"][data-set="${i}"]`);
          button.setAttribute('aria-pressed', String(checked));
          button.disabled = saving || !workout.editable;
          if (checked) count++;
        }
        byId('exercise-' + index).classList.toggle('complete', count === exercise.sets);
        complete += count;
        total += exercise.sets;
      });
      panel.querySelector('.fill').style.width = `${total ? complete / total * 100 : 0}%`;
      panel.querySelector('.track').setAttribute('aria-valuenow', complete);
      byId('workoutDone').hidden = complete !== total;
      byId('progressText').textContent = complete === total ? 'Workout complete. Well done.' : `${complete} of ${total} sets complete`;
      byId('reset').disabled = saving || !workout.editable || complete === 0;
    }

    function exerciseCard(exercise, index) {
      const name = html(exercise.name || 'Exercise unavailable');
      const reps = exercise.reps_min === exercise.reps_max ? exercise.reps_min : `${exercise.reps_min}–${exercise.reps_max}`;
      const per = /^Per (arm|leg|side)\.$/i.exec(exercise.notes || '');
      return `<article class="exercise" id="exercise-${index}"><div class="exercise-info"><div class="exercise-head"><span class="num">${String(index + 1).padStart(2, '0')}</span><h3>${name}</h3></div><p class="prescription">${exercise.sets} × ${reps}${per ? ' / ' + per[1] : ''}</p>${exercise.notes && !per ? `<p>${html(exercise.notes)}</p>` : ''}<label class="weight-field" for="weight-${index}">Weight<input id="weight-${index}" type="text" maxlength="40" placeholder="e.g. 20 kg" autocomplete="off" spellcheck="false" aria-label="${name} weight" data-weight="${index}"></label><div class="sets" role="group" aria-label="${name} sets">${Array.from({ length: exercise.sets }, (_, i) => `<button type="button" class="set" aria-label="${name}, set ${i + 1}" aria-pressed="false" data-ex="${index}" data-set="${i + 1}">Set ${i + 1}</button>`).join('')}</div>${exercise.exercise_id && byNumber.get(renderedWorkout.number)?.some(entry => entry.id === exercise.prescription_id) ? `<button type="button" class="reset personal-record-button" data-pr="${index}" aria-label="Record a PR for ${name}">Record PR</button>` : ''}</div></article>`;
    }

    function render() {
      renderCalendar();
      renderedWorkout = workoutOn(selected);
      const workout = renderedWorkout;
      root.querySelector('.bottom').hidden = root.querySelector('.notes').hidden = !workout;
      root.querySelector('.learn-note').textContent = workout ?
        'Open an exercise demo or form cues. Start light and ask the club owner to check your setup.' :
        'Recovery days are part of your program. Keep activity easy and optional.';
      if (!workout) {
        panel.innerHTML = restView(selected);
        return;
      }
      const total = workout.exercises.reduce((sum, exercise) => sum + exercise.sets, 0);
      panel.innerHTML = `<div class="meta">${long(selected)}</div><div class="sessiontop"><div><h2>${html(workout.title)}</h2>${workout.focus ? `<p>${html(workout.focus)}</p>` : ''}</div><div class="total">${total} sets · ${workout.exercises.length} exercises</div></div><div class="track" role="progressbar" aria-label="Sets completed" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="0"><div class="fill"></div></div><div id="progressText" class="progress-label" aria-live="polite"></div>${workout.warmup.length ? `<details><summary>Warmup · ${workout.warmup.length} ${workout.warmup.length === 1 ? 'step' : 'steps'}</summary><ol>${workout.warmup.map(text => `<li>${html(text)}</li>`).join('')}</ol></details>` : ''}${workout.exercises.map(exerciseCard).join('')}<div class="workout-done" id="workoutDone" hidden><h3>Workout complete</h3><p>All ${total} sets done.${selected === today() ? ' ' + html(nextWorkout(selected)) : ''}</p></div>`;
      workout.exercises.forEach((exercise, index) => {
        const existing = workout.sets.find(set => set.prescription_id === exercise.prescription_id && set.load !== null);
        const weight = byId('weight-' + index);
        weight.value = weights.get(exercise.prescription_id) ?? (existing ? `${existing.load} ${existing.load_unit}` : '');
        weight.readOnly = !byNumber.get(workout.number)?.some(entry => entry.id === exercise.prescription_id);
        const preview = window.formExercisePreview({
          ...exercise, demo_reference: exercise.demo_reference || exerciseDemos.get(exercise.exercise_id)
        }, demoDialog);
        if (preview) byId('exercise-' + index).append(preview);
      });
      updateChecks();
    }

    async function chooseDate(date) {
      if (saving || loadingWeek || signal.aborted) return;
      loadingWeek = true;
      updateSkipButton();
      try {
        await weightWrites;
        if (weekOf(date) !== weekOf(selected)) sessions = await loadSessions(date);
        if (signal.aborted) return;
        selected = date;
        render();
        byId('tab-' + weekday(selected)).focus();
      } catch {
        if (!signal.aborted) setStatus('Could not load that week. Try again.');
      } finally {
        loadingWeek = false;
        if (!signal.aborted) updateSkipButton();
      }
    }

    async function save(action, failure) {
      if (saving || loadingWeek || signal.aborted) return false;
      saving = true;
      updateSkipButton();
      setStatus('');
      if (renderedWorkout) updateChecks();
      try {
        await weightWrites;
        await action();
        return !signal.aborted;
      } catch {
        if (!signal.aborted) setStatus(failure);
        return false;
      } finally {
        saving = false;
        skipOption = null;
        if (!signal.aborted) {
          renderCalendar();
          if (renderedWorkout) updateChecks();
        }
      }
    }

    tabs.addEventListener('click', event => {
      const button = event.target.closest('[data-day]');
      if (button) void chooseDate(add(weekOf(selected), Number(button.dataset.day)));
    });
    tabs.addEventListener('keydown', event => {
      const index = weekday(selected);
      const day = { ArrowLeft: (index + 6) % 7, ArrowRight: (index + 1) % 7, Home: 0, End: 6 }[event.key];
      if (day === undefined) return;
      event.preventDefault();
      void chooseDate(add(weekOf(selected), day));
    });
    byId('prevWeek').addEventListener('click', () => void chooseDate(add(selected, -7)));
    byId('nextWeek').addEventListener('click', () => void chooseDate(add(selected, 7)));
    byId('goToday').addEventListener('click', () => void chooseDate(today()));

    panel.addEventListener('change', event => {
      const input = event.target;
      if (input.dataset.weight === undefined || input.readOnly) return;
      const exercise = renderedWorkout.exercises[Number(input.dataset.weight)];
      const value = input.value.trim();
      weightWrites = weightWrites.then(async () => {
        if (signal.aborted) return;
        try {
          await rpc('form_save_checklist_weight', {
            assignment: assignment.id, prescription: exercise.prescription_id, weight_value: value
          });
          weights.set(exercise.prescription_id, value);
          setStatus('');
        } catch {
          if (signal.aborted) return;
          input.value = input.defaultValue = weights.get(exercise.prescription_id) ?? '';
          setStatus('Could not save this weight. Enter it again to retry.');
        }
      });
    });

    panel.addEventListener('click', async event => {
      const button = event.target.closest('[data-set]');
      if (!button || !renderedWorkout.editable || selected !== today()) return;
      const workout = renderedWorkout;
      const exercise = workout.exercises[Number(button.dataset.ex)];
      const setNumber = Number(button.dataset.set);
      const checked = button.getAttribute('aria-pressed') !== 'true';
      const wasDone = !byId('workoutDone').hidden;
      await save(async () => {
        await rpc('form_update_checklist_checks', {
          assignment: assignment.id, workout: workout.number, workout_date: selected,
          prescription: exercise.prescription_id, set_number: setNumber, is_checked: checked
        });
        sessions = await loadSessions(selected);
        workout.sets = sessionOn(selected)?.sets || [];
      }, 'Could not save this set. Try again.');
      if (!button.isConnected) return;
      button.focus({ preventScroll: true });
      if (!wasDone && !byId('workoutDone').hidden) byId('workoutDone').scrollIntoView({ block: 'center' });
    });

    byId('reset').addEventListener('click', () => {
      byId('resetText').textContent = `Clear all checks for ${renderedWorkout.title}? Your saved weights and other workouts will stay.`;
      resetDialog.showModal();
    });
    byId('cancelReset').addEventListener('click', () => resetDialog.close());
    byId('confirmReset').addEventListener('click', async () => {
      if (selected !== today()) return;
      const success = await save(async () => {
        await rpc('form_update_checklist_checks', { assignment: assignment.id, workout: renderedWorkout.number, workout_date: selected });
        sessions = await loadSessions(selected);
        renderedWorkout.sets = sessionOn(selected)?.sets || [];
      }, 'Could not reset this workout. Try again.');
      resetDialog.close();
      if (success) byId('tab-' + weekday(selected)).focus();
    });

    let skipOption;
    let skipCheck = 0;

    function updateSkipButton() {
      const check = ++skipCheck;
      const date = today();
      const button = byId('skipToday');
      const explain = message => {
        button.disabled = Boolean(message);
        byId('skipReason').textContent = message;
      };
      if (saving || loadingWeek) return explain('Updating schedule…');
      if (skippedOn(date)) return explain('Already skipped today.');
      if (planned(date) === null) return explain('Today is a rest day.');
      if (selected !== date) return explain('Select Today to skip today’s workout.');
      if (sessionOn(date)) return explain('Today already has a saved workout session.');

      if (skipOption?.date !== date) skipOption = checkSkip(date);
      explain('Checking schedule…');
      skipOption.result.then(option => {
        if (check !== skipCheck || signal.aborted) return;
        skipOption.plan = option.plan;
        explain(option.reason || '');
      });
    }

    function checkSkip(date) {
      return { date, result: prepareSkip(date).catch(() => ({
        reason: 'Could not check the schedule. Reload to try again.'
      })) };
    }

    async function prepareSkip(date) {
      const number = planned(date);
      let plan;
      try {
        plan = planner.plan(date, numbers.indexOf(number), day => {
          const next = planned(day);
          return next === null ? null : numbers.indexOf(next);
        }, [date]);
      } catch {
        return { reason: 'No recovery-safe rearrangement is available.' };
      }
      if (assignment.ends_before && plan.restored > assignment.ends_before) {
        return { reason: 'The rearranged schedule would extend past your program.' };
      }
      const changes = Object.fromEntries(Object.entries(plan.changes).map(([day, index]) =>
        [day, index === null ? null : numbers[index]]));
      const next = Object.keys(changes).find(day => changes[day] === number);
      if (!next) return { reason: 'No later training day is available.' };

      // Match form_skip_workout_today across the whole plan, beyond the visible week.
      const conflicts = await result(client.from('workout_sessions').select('scheduled_on')
        .eq('member_id', memberId).gte('scheduled_on', date).lt('scheduled_on', plan.restored)
        .neq('state', 'voided').order('scheduled_on').limit(1));
      if (conflicts.length) return { reason: `A saved session on ${long(conflicts[0].scheduled_on)} prevents rearranging.` };
      return { plan: { date, changes, restored: plan.restored, number, next } };
    }

    byId('skipToday').addEventListener('click', () => {
      const plan = skipOption?.plan;
      if (!plan || plan.date !== today() || selected !== plan.date || saving || loadingWeek) return;
      const { date, changes, number, next } = plan;
      pendingSkip = plan;
      byId('skipError').textContent = '';
      byId('applySkip').disabled = false;
      byId('skipSummary').textContent = `Move ${tabTitle(number)} to ${long(next)}. The remaining workouts stay in order, with recovery days between them. Your usual weekly pattern resumes ${long(plan.restored)}.`;
      byId('skipPreview').innerHTML = Array.from({ length: 14 }, (_, offset) => {
        const day = add(date, offset);
        const item = Object.hasOwn(changes, day) ? changes[day] : planned(day);
        return `<li><span>${long(day)}</span><strong>${html(day === date ? 'Skipped' : item === null ? 'Rest' : tabTitle(item))}</strong></li>`;
      }).join('');
      skipDialog.showModal();
    });
    byId('cancelSkip').addEventListener('click', () => skipDialog.close());
    skipDialog.addEventListener('close', () => { pendingSkip = null; });
    byId('applySkip').addEventListener('click', async event => {
      const plan = pendingSkip;
      if (!plan || saving) return;
      if (plan.date !== today()) {
        byId('skipError').textContent = 'The training day changed. Reopen the preview for today.';
        return;
      }
      event.target.disabled = true;
      const success = await save(async () => {
        await rpc('form_skip_workout_today', { assignment: assignment.id, plan: plan.changes, restored_on: plan.restored });
        await loadSkips();
      }, '');
      if (!signal.aborted && success) {
        skipDialog.close();
        render();
        byId('tab-' + weekday(selected)).focus();
      } else if (!signal.aborted) {
        byId('skipError').textContent = 'Could not save the skip. A workout in this period may have been started.';
        event.target.disabled = false;
      }
    });
    byId('undoSkip').addEventListener('click', async () => {
      if (!skippedOn(today())) return;
      const success = await save(async () => {
        await rpc('form_undo_workout_skip', { assignment: assignment.id });
        await loadSkips();
      }, 'Could not undo the skip. A workout in this period may have been started.');
      if (!signal.aborted && success) {
        if (selected === today()) {
          render();
          byId('skipToday').focus();
        } else await chooseDate(today());
      }
    });

    panel.addEventListener('click', event => {
      const button = event.target.closest('[data-pr]');
      if (!button) return;
      recordExercise = renderedWorkout.exercises[Number(button.dataset.pr)];
      const entered = byId('weight-' + button.dataset.pr).value.trim().match(/^(\d+(?:[.,]\d+)?)\s*(kg|lbs?)?$/i);
      byId('personalRecordTitle').textContent = 'Record a PR · ' + recordExercise.name;
      byId('personalRecordLoad').value = entered ? entered[1].replace(',', '.') : '';
      byId('personalRecordUnit').value = entered?.[2]?.toLowerCase().startsWith('lb') ? 'lb' : 'kg';
      byId('personalRecordStatus').textContent = '';
      recordDialog.showModal();
    });
    byId('cancelPersonalRecord').addEventListener('click', () => recordDialog.close());
    byId('personalRecordForm').addEventListener('submit', async event => {
      event.preventDefault();
      const button = event.currentTarget.querySelector('button[type=submit]');
      if (button.disabled || !recordExercise) return;
      button.disabled = true;
      const status = byId('personalRecordStatus');
      try {
        const saved = await window.formRecordBackend(client).save({
          assignment: assignment.id, prescription: recordExercise.prescription_id, exercise: recordExercise.exercise_id,
          load: Number(byId('personalRecordLoad').value), unit: byId('personalRecordUnit').value
        });
        if (signal.aborted) return;
        if (!saved) {
          status.textContent = 'Your current personal record is at least this weight.';
          return;
        }
        recordDialog.close();
        setStatus('Personal record saved for ' + recordExercise.name + '.');
      } catch (error) {
        if (!signal.aborted) status.textContent = error?.code === 'PGRST202' ?
          'Personal records are waiting for the database update.' : error?.message || 'Could not save the record.';
      } finally {
        button.disabled = false;
      }
    });

    byId('closeDemo').addEventListener('click', () => demoDialog.close());
    demoDialog.addEventListener('close', () => byId('demoImage').removeAttribute('src'));
    demoDialog.addEventListener('click', event => {
      if (event.target !== demoDialog) return;
      const bounds = demoDialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) demoDialog.close();
    });

    await Promise.all([loadSkips(), loadWeights(), loadSessions(selected).then(data => { sessions = data; })]);
    if (!signal.aborted) render();
  };
})();
