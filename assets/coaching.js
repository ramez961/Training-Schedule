(() => {
  'use strict';

  const { h, formatNumber, localDay, formatShortDate } = window.FormUI;
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  function dateOffset(date, offset) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
  }

  async function renderTrainingProgress(root, backend, memberId, signal) {
    try {
      const sessions = await backend.listTrainingProgress(memberId, localDay(dateOffset(new Date(), -190)));
      if (signal.aborted) return;
      const best = new Map();
      for (const session of sessions) {
        const exercises = new Map((session.prescription_snapshot?.exercises || [])
          .map(exercise => [exercise.prescription_id, exercise]));
        for (const set of session.sets || []) {
          const exercise = exercises.get(set.prescription_id);
          const load = Number(set.load);
          if (!set.checked || !exercise?.name || load <= 0 || !['kg', 'lb'].includes(set.load_unit)) continue;
          const kg = set.load_unit === 'lb' ? load * 0.45359237 : load;
          const key = exercise.exercise_id || exercise.name;
          if (kg > (best.get(key)?.kg ?? 0)) best.set(key, {
            name: exercise.name, load, kg, unit: set.load_unit, date: session.scheduled_on
          });
        }
      }
      if (!best.size) {
        root.textContent = 'No weights recorded in checked sets in the last 190 days.';
        return;
      }
      const rows = [...best.values()].sort((a, b) => a.name.localeCompare(b.name));
      root.replaceChildren(h('table', { class: 'mini-table' },
        h('thead', {}, h('tr', {}, ['Exercise', 'Heaviest weight', 'Date'].map(label => h('th', { scope: 'col' }, label)))),
        h('tbody', {}, rows.map(row => h('tr', {},
          h('td', {}, row.name), h('td', {}, formatNumber(row.load) + ' ' + row.unit),
          h('td', {}, formatShortDate(row.date + 'T12:00:00')))))
      ));
    } catch {
      if (!signal.aborted) root.textContent = 'Could not load weights. Open the member details again to retry.';
    }
  }

  async function renderPersonalRecords(root, backend, memberId, signal) {
    try {
      const records = await backend.listPersonalRecords(memberId);
      if (signal.aborted) return;
      if (!records.length) {
        root.textContent = 'No personal records entered yet.';
        return;
      }
      root.replaceChildren(h('table', { class: 'mini-table' },
        h('thead', {}, h('tr', {}, ['Exercise', 'PR', 'Date'].map(label => h('th', { scope: 'col' }, label)))),
        h('tbody', {}, records.map(record => h('tr', {},
          h('td', {}, record.exercise?.name || 'Exercise'),
          h('td', {}, formatNumber(record.load) + ' ' + record.load_unit),
          h('td', {}, formatShortDate(record.recorded_on + 'T12:00:00')))))));
    } catch {
      if (!signal.aborted) root.textContent = 'Personal records could not load.';
    }
  }

  function errorMessage(error) {
    if (error?.code === 'PGRST202') return 'Coaching tools are waiting for the database update.';
    return error?.message || 'The program could not be saved. Try again.';
  }

  async function programForm(root, backend, { memberId, currentDays, today, signal, onSaved, buttonLabel = 'Assign program' }) {
    const status = h('p', { role: 'status', class: 'form-note' }, 'Loading published programs…');
    root.replaceChildren(status);
    try {
      const programs = await backend.listPrograms(memberId);
      if (signal.aborted) return;
      if (!programs.length) {
        status.textContent = 'No published programs are available for this member.';
        return;
      }

      const choice = h('select', { id: 'coach-program', required: true },
        h('option', { value: '' }, 'Choose a program'),
        programs.map(program => h('option', { value: program.id }, program.title + ' · ' + program.workouts + ' workouts')));
      const starts = h('input', { id: 'coach-program-start', type: 'date', value: today, min: today, required: true });
      const inputs = days.map((day, index) => h('input', {
        type: 'checkbox', value: String(index + 1),
        checked: (currentDays?.length ? currentDays : [1, 2, 4, 5, 6]).includes(index + 1)
      }));
      const button = h('button', { type: 'submit', class: 'primary' }, buttonLabel);
      const form = h('form', { class: 'panel-form' },
        h('label', { for: choice.id }, 'Published program'), choice,
        h('label', { for: starts.id }, 'First training day'), starts,
        h('fieldset', { class: 'coaching-weekdays' }, h('legend', {}, 'Training days'),
          inputs.map((input, i) => h('label', {}, input, days[i]))),
        h('p', { class: 'form-note' }, 'The new program starts on this date. Earlier workout history is kept.'),
        button, status);
      status.textContent = '';
      form.addEventListener('submit', async event => {
        event.preventDefault();
        const weekdays = inputs.filter(input => input.checked).map(input => Number(input.value));
        if (!weekdays.length) {
          status.textContent = 'Choose at least one training day.';
          inputs[0].focus();
          return;
        }
        button.disabled = true;
        status.textContent = 'Saving program…';
        try {
          await backend.assignProgram({ memberId, programId: choice.value, startDay: starts.value, weekdays });
          if (signal.aborted) return;
          const message = 'Program assigned from ' + formatShortDate(starts.value + 'T12:00:00') + '.';
          status.textContent = message;
          form.reset();
          await onSaved(message);
        } catch (error) {
          if (!signal.aborted) status.textContent = errorMessage(error);
        } finally {
          button.disabled = false;
        }
      });
      root.replaceChildren(form);
    } catch (error) {
      if (!signal.aborted) status.textContent = errorMessage(error);
    }
  }

  window.FormCoaching = { renderTrainingProgress, renderPersonalRecords, programForm, errorMessage };
})();
