(() => {
  'use strict';
  const backend = window.FormBackend.coach;
  const { h, formatShortDate, toast } = window.FormUI;
  const coaching = window.FormCoaching;
  const $ = id => document.getElementById(id);
  const status = $('coach-status');
  const list = $('coach-members');
  const search = $('coach-search');
  const signOut = $('coach-sign-out');
  const openMember = new URLSearchParams(location.search).get('member');
  let members = [];
  let abort = new AbortController();

  const fullName = member => [member.first_name, member.last_name].filter(Boolean).join(' ') || 'Unnamed member';
  const programLine = member => !member.program_title ? 'No program assigned' :
    member.program_title + (member.program_start ? ' · started ' + formatShortDate(member.program_start + 'T12:00:00') : '');

  function renderList() {
    const query = search.value.trim().toLowerCase();
    const shown = members.filter(member => fullName(member).toLowerCase().includes(query))
      .sort((a, b) => fullName(a).localeCompare(fullName(b)));
    $('coach-search-field').hidden = members.length < 7;
    status.textContent = !members.length ? 'No members are assigned to you yet.' : shown.length ? '' : 'No members match your search.';
    list.replaceChildren(...shown.map(member => h('li', {},
      h('a', { class: 'member-card', href: 'coach.html?member=' + encodeURIComponent(member.id) },
        h('strong', {}, fullName(member)),
        h('span', { class: 'cell-sub' }, programLine(member))))));
  }

  function renderMember(member) {
    abort.abort();
    abort = new AbortController();
    const { signal } = abort;
    const section = (title, body) => h('section', { class: 'panel-section' }, h('h2', {}, title), body);
    const lifts = h('div', {}, 'Loading…');
    const records = h('div', {}, 'Loading…');
    const form = h('div');
    const gallery = h('div');
    // A tab only shows when the owner has given this coach that access.
    const tabs = [
      { key: 'progress', label: 'Progress', content: [section('Lift progress', lifts), section('Personal records', records)],
        load: () => {
          void coaching.renderTrainingProgress(lifts, backend, member.id, signal);
          void coaching.renderPersonalRecords(records, backend, member.id, signal);
        } },
      member.can_assign_program && { key: 'program', label: 'Program', content: [section(member.program_title ? 'Change program' : 'Assign a program', form)],
        load: () => void coaching.programForm(form, backend, {
          memberId: member.id, currentDays: member.training_days, today: member.training_day, signal,
          onSaved: async message => { await load(); toast(message); }
        }) },
      member.can_view_photos && { key: 'photos', label: 'Photos', content: [section('Progress photos', gallery)],
        load: () => window.FormProgressPhotos.mount(gallery, backend.photos(member.id), { signal }) }
    ].filter(Boolean).map(tab => ({
      ...tab, link: h('a', { href: '#' + tab.key }, tab.label), panel: h('div', { class: 'member-tab-content' }, tab.content)
    }));
    $('member-panel').replaceChildren(
      h('header', { class: 'panel-head' }, h('div', {}, h('p', { class: 'eyebrow' }, 'Member'),
        h('h1', { id: 'member-title' }, fullName(member)), h('p', { class: 'panel-meta' }, programLine(member)))),
      ...(tabs.length > 1 ? [h('nav', { class: 'member-tabs', 'aria-label': 'Member details' }, tabs.map(tab => tab.link))] : []),
      ...tabs.map(tab => tab.panel));

    function showTab() {
      const active = tabs.find(tab => tab.link.hash === location.hash) || tabs[0];
      for (const tab of tabs) {
        tab.panel.hidden = tab !== active;
        if (tab === active) tab.link.setAttribute('aria-current', 'location');
        else tab.link.removeAttribute('aria-current');
      }
      active.load?.();
      active.load = undefined;
    }
    window.addEventListener('hashchange', showTab, { signal });
    showTab();
    status.textContent = '';
    $('coach-member-page').hidden = false;
    document.title = fullName(member) + ' | FORM Athletic Club';
  }

  async function load() {
    try {
      if (!await backend.isCoach()) {
        location.replace('./');
        return;
      }
      $('coach-menu').hidden = signOut.hidden = false;
      members = await backend.listMembers();
      if (openMember === null) {
        $('coach-list-page').hidden = false;
        renderList();
        return;
      }
      const member = members.find(row => row.id === openMember);
      if (member) renderMember(member);
      else {
        $('member-panel').replaceChildren(h('p', {}, 'This member is not assigned to you, or their membership has ended.'));
        $('coach-member-page').hidden = false;
        status.textContent = '';
      }
    } catch {
      status.textContent = 'Could not load your members. Reload to try again.';
    }
  }

  search.addEventListener('input', renderList);
  signOut.addEventListener('click', async () => {
    try {
      await backend.signOut();
      abort.abort();
      $('coach-list-page').hidden = $('coach-member-page').hidden = true;
      location.replace('./');
    } catch {
      toast('Could not sign out. Try again.', 'bad');
    }
  });
  void load();
})();
