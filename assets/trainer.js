(() => {
  'use strict';

  const B = window.FormBackend.trainer;
  const { h, toast } = window.FormUI;
  const $ = id => document.getElementById(id);
  const dialog = $('trainer-member-dialog');
  const panel = $('trainer-member-panel');
  const dashboard = $('trainer-dashboard');
  let members = [];
  let loading = false;
  let openMember;
  let request;

  function name(member) {
    return [member.first_name, member.last_name].filter(Boolean).join(' ') || 'Unnamed member';
  }

  function renderMembers() {
    const query = $('trainer-search').value.trim().toLowerCase();
    const rows = members.filter(member => name(member).toLowerCase().includes(query));
    $('trainer-members').replaceChildren(...(rows.length ? rows.map(member => h('tr', {},
      h('th', { scope: 'row' }, h('button', {
        type: 'button', class: 'name-link', onclick: () => showMember(member)
      }, name(member))),
      h('td', {}, member.program_title || 'No program assigned')
    )) : [h('tr', {}, h('td', { colspan: 2, class: 'empty' }, members.length ?
      'No members match the search.' : 'No members have been assigned to you.'))]));
  }

  function closeMember() {
    request?.abort();
    openMember = null;
    panel.replaceChildren();
  }

  function showMember(member) {
    request?.abort();
    request = new AbortController();
    openMember = member.id;
    const { signal } = request;
    const personalRecords = h('div', {}, h('p', { role: 'status' }, 'Loading personal records…'));
    const lifts = h('div', {}, h('p', { role: 'status' }, 'Loading lift progress…'));
    const photos = h('div', { class: 'progress-photo-gallery' });
    const program = h('div');
    panel.replaceChildren(
      h('header', { class: 'panel-head' },
        h('div', {}, h('h2', { id: 'trainer-member-title' }, name(member)),
          h('p', { class: 'panel-meta' }, member.program_title || 'No program assigned')),
        h('button', { type: 'button', class: 'icon-button', 'aria-label': 'Close member details', onclick: () => dialog.close() }, '×')),
      h('section', { class: 'panel-section', 'aria-labelledby': 'trainer-lifts-title' },
        h('h3', { id: 'trainer-lifts-title' }, 'Lift progress'), lifts),
      h('section', { class: 'panel-section', 'aria-labelledby': 'trainer-records-title' },
        h('h3', { id: 'trainer-records-title' }, 'Personal records'), personalRecords),
      member.can_view_photos ? h('section', { class: 'panel-section', 'aria-labelledby': 'trainer-photos-title' },
        h('h3', { id: 'trainer-photos-title' }, 'Progress photos'), photos) : null,
      member.can_assign_program ? h('section', { class: 'panel-section', 'aria-labelledby': 'trainer-program-title' },
        h('h3', { id: 'trainer-program-title' }, 'Assign a program'), program) : null
    );
    if (!dialog.open) dialog.showModal();
    void window.FormCoaching.renderTrainingProgress(lifts, B, member.id, signal);
    void window.FormCoaching.renderPersonalRecords(personalRecords, B, member.id, signal);
    if (member.can_view_photos) window.FormProgressPhotos.mount(photos, B.photos(member.id), { signal });
    if (member.can_assign_program) void window.FormCoaching.programForm(program, B, {
      memberId: member.id, currentDays: member.training_days, today: member.training_day, signal,
      onSaved: async message => {
        await load();
        const updated = members.find(row => row.id === member.id);
        if (dialog.open && updated && member.id === openMember) showMember(updated);
        toast(message);
      }
    });
  }

  async function load() {
    if (loading) return;
    loading = true;
    $('trainer-error').hidden = true;
    $('trainer-refresh').disabled = true;
    document.body.setAttribute('aria-busy', 'true');
    try {
      if (!(await B.requireTrainer())) {
        dashboard.hidden = true;
        dialog.close();
        location.replace('signin.html');
        return;
      }
      $('trainer-sign-out').hidden = false;
      members = await B.listMembers();
      if (openMember && !members.some(member => member.id === openMember)) dialog.close();
      dashboard.hidden = false;
      renderMembers();
    } catch (error) {
      dashboard.hidden = true;
      dialog.close();
      $('trainer-error-text').textContent = window.FormCoaching.errorMessage(error);
      $('trainer-error').hidden = false;
    } finally {
      loading = false;
      $('trainer-loading').hidden = true;
      $('trainer-refresh').disabled = false;
      document.body.removeAttribute('aria-busy');
    }
  }

  dialog.addEventListener('close', closeMember);
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  $('trainer-search').addEventListener('input', renderMembers);
  $('trainer-refresh').addEventListener('click', async () => {
    await load();
    const member = members.find(row => row.id === openMember);
    if (member && dialog.open) showMember(member);
  });
  $('trainer-retry').addEventListener('click', () => void load());
  $('trainer-sign-out').addEventListener('click', async event => {
    event.target.disabled = true;
    try {
      await B.signOut();
      closeMember();
      dashboard.hidden = true;
      location.replace('signin.html');
    } catch {
      toast('Could not sign out. Try again.', 'bad');
      event.target.disabled = false;
    }
  });
  void load();
})();
