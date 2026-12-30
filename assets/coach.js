(() => {
  'use strict';
  const backend = window.FormBackend.coach;
  const { h, formatShortDate } = window.FormUI;
  const coaching = window.FormCoaching;
  const status = document.getElementById('coach-status');
  const roster = document.getElementById('coach-members');
  const signOut = document.getElementById('coach-sign-out');
  let abort = new AbortController();

  async function load() {
    abort.abort();
    abort = new AbortController();
    const { signal } = abort;
    roster.replaceChildren();
    try {
      if (!await backend.isCoach()) {
        location.replace('./');
        return;
      }
      document.getElementById('coach-menu').hidden = signOut.hidden = false;
      document.getElementById('create-program').hidden = false;
      const members = await backend.listMembers();
      if (signal.aborted) return;
      status.textContent = members.length ? '' : 'No members are assigned to you yet.';
      for (const member of members) {
        const name = [member.first_name, member.last_name].filter(Boolean).join(' ') || 'Unnamed member';
        const card = h('section', { class: 'panel panel-wide' }, h('h2', {}, name),
          h('p', {}, member.program_title || 'No program assigned'));
        if (member.program_start) card.append(h('p', {}, 'Program start · ' + formatShortDate(member.program_start + 'T12:00:00')));
        const history = h('div');
        const details = h('details', {}, h('summary', {}, 'Training progress'), history);
        details.addEventListener('toggle', () => {
          if (details.open) void coaching.renderTrainingProgress(history, backend, member.id, signal);
        });
        card.append(details);
        if (member.can_assign_program) {
          const form = h('div');
          const assignment = h('details', {}, h('summary', {}, 'Assign a program'), form);
          assignment.addEventListener('toggle', () => {
            if (assignment.open) void coaching.programForm(form, backend, {
              memberId: member.id, currentDays: member.training_days,
              today: member.training_day, signal, onSaved: load
            });
          });
          card.append(assignment);
        }
        if (member.can_view_photos) {
          const gallery = h('div');
          const photoPanel = h('details', {}, h('summary', {}, 'Progress photos'), gallery);
          photoPanel.addEventListener('toggle', () => {
            if (photoPanel.open && !gallery.childElementCount) {
              window.FormProgressPhotos.mount(gallery, backend.photos(member.id), { signal });
            }
          });
          card.append(photoPanel);
        }
        roster.append(card);
      }
    } catch {
      if (!signal.aborted) status.textContent = 'Could not load assigned members. Reload to try again.';
    }
  }

  signOut.addEventListener('click', async () => {
    try {
      await backend.signOut();
      abort.abort();
      roster.replaceChildren();
      location.replace('./');
    } catch {
      status.textContent = 'Could not sign out. Try again.';
    }
  });
  void load();
})();
