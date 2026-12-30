// Live owner dashboard. Data access and membership changes go through FormBackend.owner.
(() => {
  'use strict';

  const B = window.FormBackend.owner;
  const {
    DAY, h, formatDate, formatShortDate, formatMonth, formatNumber, formatMoney, relativeDays, localDay,
    endOfAccess, lastAccessDay, membershipStatus, statusBadge, toast, confirmDialog, columnChart
  } = window.FormUI;
  const $ = id => document.getElementById(id);

  const memberRoute = new URLSearchParams(location.search);
  const state = { range: 30, members: [], waitingMembers: [], workouts: [], filter: 'all', query: '', sort: 'attention', openMember: memberRoute.get('member'), currency: null, loading: false, saving: false };
  const charts = [];

  // Search, filter, sort and range are kept for this tab, so "Back to members" returns to the same list.
  const viewKey = 'form:owner-view';
  function saveView() {
    const { filter, query, sort, range } = state;
    try { sessionStorage.setItem(viewKey, JSON.stringify({ filter, query, sort, range })); } catch { /* Storage is optional. */ }
  }
  function restoreView() {
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem(viewKey)); } catch { /* Start with the default view. */ }
    if (!saved) return;
    if (['all', 'active', 'expiring', 'ended', 'none', 'ended-range'].includes(saved.filter)) state.filter = saved.filter;
    if (['attention', 'name', 'ends', 'last'].includes(saved.sort)) state.sort = saved.sort;
    if ([7, 30, 90].includes(saved.range)) state.range = saved.range;
    if (typeof saved.query === 'string') state.query = saved.query;
    $('member-search').value = state.query;
    $('member-sort').value = state.sort;
    showRange();
  }
  function showRange() {
    document.querySelectorAll('[data-range]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.range) === state.range)));
  }
  let photoRequest;
  let onboarding;

  // ---- Figures ------------------------------------------------------------
  const isActive = (member, at) => ['active', 'expiring'].includes(membershipStatus(member.memberships, at).key);
  const firstStart = member => Math.min(...member.memberships.filter(p => p.status !== 'cancelled').map(p => Date.parse(p.starts_at)));
  const fullName = m => [m.first_name, m.last_name].filter(Boolean).join(' ') || 'Unnamed member';

  function endedBetween(member, from, to) {
    const status = membershipStatus(member.memberships, to);
    return status.key === 'ended' && status.coveredUntil >= from && status.coveredUntil < to;
  }

  function dateOffset(date, offset) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
  }

  function revenueBetween(from, to) {
    const totals = {};
    const fromDay = localDay(from);
    const toDay = localDay(to);
    for (const m of state.members) {
      for (const p of m.memberships) {
        if (p.status === 'cancelled' || p.paid_on < fromDay || p.paid_on >= toDay) continue;
        totals[p.currency] = (totals[p.currency] || 0) + Number(p.amount_paid);
      }
    }
    return totals;
  }
  function moneyText(totals) {
    const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);
    if (!entries.length) return formatMoney(0);
    return entries.map(([currency, amount]) => formatMoney(amount, currency)).join(' + ');
  }

  function renewalRate(from, to) {
    let ended = 0;
    let renewed = 0;
    for (const m of state.members) {
      const live = m.memberships.filter(p => p.status !== 'cancelled');
      for (const p of live) {
        const end = Date.parse(p.ends_at);
        if (end < from || end >= to) continue;
        ended++;
        if (live.some(q => q !== p && Date.parse(q.starts_at) >= end - DAY && Date.parse(q.starts_at) <= end + 7 * DAY)) renewed++;
      }
    }
    return ended ? Math.round((renewed / ended) * 100) : null;
  }

  function figures() {
    const today = new Date();
    const now = today.getTime();
    const tomorrow = dateOffset(today, 1);
    const start = dateOffset(tomorrow, -state.range);
    const previous = dateOffset(start, -state.range);
    const from = start.getTime();
    const prevFrom = previous.getTime();
    const count = fn => state.members.filter(fn).length;
    const workoutsIn = (a, b) => state.workouts.filter(w => { const t = Date.parse(w.completed_at); return t >= a && t < b; });
    const activeNow = count(m => isActive(m, now));
    const trainedWeek = new Set(workoutsIn(now - 7 * DAY, now + 1).map(w => w.member_id));
    const activeTrained = state.members.filter(m => isActive(m, now) && trainedWeek.has(m.id)).length;
    const revenue = revenueBetween(start, tomorrow);
    const revenuePrev = revenueBetween(previous, start);
    const mainCurrency = Object.keys(revenue)[0] || Object.keys(revenuePrev)[0] || 'USD';
    return [
      { id: 'active', label: 'Active members', value: activeNow, prev: count(m => isActive(m, from)), upGood: true, filter: 'active' },
      { id: 'expiring', label: 'Expiring in 7 days', value: count(m => membershipStatus(m.memberships, now).key === 'expiring'), note: 'Renew before access ends', filter: 'expiring' },
      { id: 'ended', label: `Ended, last ${state.range} days`, value: count(m => endedBetween(m, from, now)), prev: count(m => endedBetween(m, prevFrom, from)), upGood: false, filter: 'ended-range' },
      { id: 'revenue', label: `Payments, last ${state.range} days`, text: moneyText(revenue), value: revenue[mainCurrency] || 0, prev: revenuePrev[mainCurrency] || 0, upGood: true, money: mainCurrency },
      { id: 'new', label: `New members, last ${state.range} days`, value: count(m => m.memberships.length && firstStart(m) >= from && firstStart(m) < now), prev: count(m => m.memberships.length && firstStart(m) >= prevFrom && firstStart(m) < from), upGood: true },
      { id: 'workouts', label: `Workouts completed, last ${state.range} days`, value: workoutsIn(from, now + 1).length, prev: workoutsIn(prevFrom, from).length, upGood: true },
      { id: 'trained', label: 'Active members who trained this week', text: activeNow ? `${Math.round((activeTrained / activeNow) * 100)}%` : '—', note: `${activeTrained} of ${activeNow}` },
      { id: 'renewal', label: `Renewal rate, last ${state.range} days`, text: renewalRate(from, now) === null ? '—' : `${renewalRate(from, now)}%`, note: 'Renewed within 7 days of ending' }
    ];
  }

  function renderStats() {
    const list = $('stats');
    list.replaceChildren(...figures().map(f => {
      const value = f.text ?? formatNumber(f.value);
      let delta = null;
      if (f.prev !== undefined) {
        const diff = f.value - f.prev;
        const good = diff === 0 ? 'flat' : (diff > 0) === f.upGood ? 'good' : 'bad';
        const amount = f.money ? formatMoney(Math.abs(diff), f.money) : formatNumber(Math.abs(diff));
        delta = h('span', { class: `stat-delta delta-${good}` },
          h('span', { 'aria-hidden': 'true' }, diff > 0 ? '▲ ' : diff < 0 ? '▼ ' : '— '),
          diff === 0 ? 'No change' : `${diff > 0 ? 'Up' : 'Down'} ${amount}`,
          h('span', { class: 'stat-vs' }, ` vs previous ${state.range} days`));
      }
      const body = [h('span', { class: 'stat-label' }, f.label), h('span', { class: 'stat-value' }, value),
        delta, f.note && h('span', { class: 'stat-note' }, f.note)];
      return h('li', {}, f.filter
        ? h('button', { type: 'button', class: 'stat stat-link', onclick: () => showFilter(f.filter), 'aria-label': `${f.label}: ${value}. Show these members` }, body)
        : h('div', { class: 'stat' }, body));
    }));
  }

  function renderCharts() {
    charts.splice(0).forEach(c => c.destroy());
    const now = new Date();
    const today = new Date(now); today.setHours(0, 0, 0, 0);
    // Workouts: daily columns, or weekly ones for 90 days.
    const bucket = state.range > 31 ? 7 : 1;
    const buckets = Math.ceil(state.range / bucket);
    const data = [];
    for (let i = buckets - 1; i >= 0; i--) {
      const end = dateOffset(today, 1 - i * bucket);
      const start = dateOffset(today, Math.max(1 - (i + 1) * bucket, 1 - state.range));
      const value = state.workouts.filter(w => { const t = Date.parse(w.completed_at); return t >= start && t < end; }).length;
      const startLabel = formatShortDate(start);
      data.push({ value, label: startLabel, detail: bucket === 1 ? formatDate(start) : `Week of ${startLabel}` });
    }
    $('workouts-chart-title').textContent = bucket === 1 ? 'Workouts completed per day' : 'Workouts completed per week';
    $('workouts-chart-note').textContent = `All members, last ${state.range} days. Hover or tap a column for the exact count.`;
    charts.push(columnChart($('workouts-chart'), { data, title: 'Workouts completed' }));

    // Payments by month, last 6 months (current month so far).
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const totals = revenueBetween(start, end);
      months.push({ start, totals });
    }
    const currencies = [...new Set(months.flatMap(month => Object.keys(month.totals)))].sort();
    const currency = currencies.includes(state.currency) ? state.currency : currencies[0] || 'USD';
    state.currency = currency;
    $('revenue-currency-field').hidden = currencies.length < 2;
    const currencySelect = $('revenue-currency');
    currencySelect.replaceChildren(...currencies.map(code => h('option', { value: code }, code)));
    currencySelect.value = currency;
    charts.push(columnChart($('revenue-chart'), {
      title: `Payments (${currency})`,
      format: v => formatMoney(v, currency),
      data: months.map((m, i) => ({
        value: m.totals[currency] || 0, label: formatMonth(m.start),
        detail: `${m.start.toLocaleDateString('en', { month: 'long', year: 'numeric' })}${i === 5 ? ' (so far)' : ''}`
      }))
    }));
  }

  function renderAttention() {
    const members = new Map(state.members.map(member => [member.id, member]));
    const waiting = state.waitingMembers;
    const notice = $('waiting-program-notice');
    const summary = waiting.length === 1 ? '1 member is waiting for a program.' :
      waiting.length + ' members are waiting for a program.';
    if (notice.textContent !== summary) notice.textContent = summary;
    notice.hidden = waiting.length === 0;
    const requests = waiting.map(row => {
      const member = members.get(row.id);
      const name = member ? fullName(member) : '';
      const label = (name !== 'Unnamed member' && name) || row.login_email || row.id;
      return h('li', { class: 'attention-request' },
        h('a', { class: 'name-link', href: memberUrl(row.id) }, label),
        h('a', { class: 'secondary small', href: memberUrl(row.id, '#member-program') }, 'Assign program'));
    });
    const now = Date.now();
    const rows = state.members.map(m => ({ m, status: membershipStatus(m.memberships, now) }))
      .filter(({ status }) => status.key === 'expiring' || (status.key === 'ended' && now - status.coveredUntil <= 14 * DAY))
      .sort((a, b) => a.status.coveredUntil - b.status.coveredUntil);
    const shownRows = state.allAttention ? rows : rows.slice(0, 6);
    const list = $('attention');
    if (!rows.length && !requests.length) {
      list.replaceChildren(h('li', { class: 'empty' }, 'Nothing needs attention.'));
      return;
    }
    list.replaceChildren(...requests, ...shownRows.map(({ m, status }) => h('li', {},
      h('a', { class: 'name-link', href: memberUrl(m.id) }, fullName(m)),
      statusBadge(status),
      h('span', { class: 'muted' }, `${status.key === 'ended' ? 'Ended' : 'Ends'} ${relativeDays(lastAccessDay(new Date(status.coveredUntil).toISOString()))}`),
      h('a', { class: 'secondary small', href: memberUrl(m.id, '#renew-title') }, 'Renew'))));
    if (rows.length > 6) {
      list.append(h('li', { class: 'attention-more' }, h('button', {
        type: 'button', class: 'secondary small', 'aria-expanded': String(Boolean(state.allAttention)),
        onclick: () => {
          state.allAttention = !state.allAttention;
          renderAttention();
          list.querySelector('.attention-more button')?.focus();
        }
      }, state.allAttention ? 'Show fewer' : `Show all ${rows.length} memberships`)));
    }
  }

  // ---- Members table -----------------------------------------------------
  const ORDER = { expiring: 0, ended: 1, suspended: 2, active: 3, upcoming: 4, cancelled: 5, none: 6 };
  function memberRows() {
    const now = Date.now();
    const since30 = now - 30 * DAY;
    return state.members.map(m => {
      const memberWorkouts = state.workouts.filter(w => w.member_id === m.id);
      const last = memberWorkouts.reduce((max, w) => w.completed_at > max ? w.completed_at : max, '');
      return {
        m, status: membershipStatus(m.memberships, now), name: fullName(m), last,
        recent: memberWorkouts.filter(w => Date.parse(w.completed_at) >= since30).length
      };
    });
  }

  function renderMembers() {
    saveView();
    const rows = memberRows();
    const counts = rows.reduce((all, r) => { all[r.status.key] = (all[r.status.key] || 0) + 1; return all; }, {});
    const filters = [
      ['all', 'All', rows.length], ['active', 'Active', (counts.active || 0) + (counts.expiring || 0)],
      ['expiring', 'Expiring soon', counts.expiring || 0], ['ended', 'Ended', counts.ended || 0],
      ['none', 'Suspended, cancelled or none', (counts.none || 0) + (counts.upcoming || 0) + (counts.suspended || 0) + (counts.cancelled || 0)]
    ];
    // Opened from the "Ended" tile, so the list matches the number on it.
    const rangeStart = dateOffset(new Date(), 1 - state.range).getTime();
    const endedInRange = r => endedBetween(r.m, rangeStart, Date.now());
    if (state.filter === 'ended-range') {
      filters.push(['ended-range', `Ended, last ${state.range} days`, rows.filter(endedInRange).length]);
    }
    $('member-filters').replaceChildren(...filters.map(([key, label, n]) => h('button', {
      type: 'button', class: 'chip', 'aria-pressed': String(state.filter === key),
      onclick: () => { state.filter = key; renderMembers(); }
    }, label, h('span', { class: 'chip-count' }, formatNumber(n)))));

    const q = state.query.trim().toLowerCase();
    const shown = rows.filter(r => {
      const k = r.status.key;
      const match = state.filter === 'ended-range' ? endedInRange(r) : state.filter === 'all' || (state.filter === 'active' ? ['active', 'expiring'].includes(k)
        : state.filter === 'none' ? ['none', 'upcoming', 'suspended', 'cancelled'].includes(k) : k === state.filter);
      return match && (!q || r.name.toLowerCase().includes(q) || (r.m.contact_email || '').toLowerCase().includes(q));
    }).sort((a, b) => {
      if (state.sort === 'name') return a.name.localeCompare(b.name);
      if (state.sort === 'last') return (b.last || '').localeCompare(a.last || '');
      if (state.sort === 'ends') return (a.status.coveredUntil ?? Infinity) - (b.status.coveredUntil ?? Infinity);
      // Expiring: soonest first. Ended: most recently ended first.
      const byEnd = (a.status.coveredUntil ?? Infinity) - (b.status.coveredUntil ?? Infinity);
      return ORDER[a.status.key] - ORDER[b.status.key] || (a.status.key === 'ended' ? -byEnd : byEnd);
    });

    $('member-count').textContent = `${formatNumber(shown.length)} of ${formatNumber(rows.length)}`;
    const body = $('member-rows');
    const cards = $('member-cards');
    const emptyMessage = 'No members match. Clear the search or choose another filter.';
    if (!shown.length) {
      body.replaceChildren(h('tr', {}, h('td', { colspan: 6, class: 'empty' }, emptyMessage)));
      cards.replaceChildren(h('li', { class: 'panel muted' }, emptyMessage));
      return;
    }
    cards.replaceChildren(...shown.map(r => h('li', {},
      h('a', { class: 'member-card', href: memberUrl(r.m.id) },
        h('div', { class: 'member-card-head' }, h('strong', {}, r.name), statusBadge(r.status)),
        r.m.contact_email && h('span', { class: 'cell-sub' }, r.m.contact_email),
        h('span', { class: 'member-card-program' }, programSummary(r.m, 'No program assigned')),
        h('span', { class: 'cell-sub' }, statusLine(r.status) + ' · ' + formatNumber(r.recent) + ' workouts in 30 days')))));
    body.replaceChildren(...shown.map(r => {
      const ends = r.status.coveredUntil ? new Date(r.status.coveredUntil).toISOString() : null;
      return h('tr', {},
        h('th', { scope: 'row' },
          h('a', { class: 'name-link', href: memberUrl(r.m.id) }, r.name),
          r.m.contact_email && h('span', { class: 'cell-sub' }, r.m.contact_email)),
        h('td', {}, statusBadge(r.status)),
        h('td', {}, ends ? [formatDate(lastAccessDay(ends)), h('span', { class: 'cell-sub' }, relativeDays(lastAccessDay(ends)))] : '—'),
        h('td', {}, r.last ? [formatShortDate(r.last), h('span', { class: 'cell-sub' }, relativeDays(r.last))] : h('span', { class: 'muted' }, 'None in 6 months')),
        h('td', { class: 'num' }, formatNumber(r.recent)),
        h('td', {}, programSummary(r.m, 'None')));
    }));
  }

  function showFilter(filter) {
    state.filter = filter;
    renderMembers();
    location.hash = 'members';
  }

  // ---- Member panel: details, renew, extend, status ----------------------
  function addMonths(date, months) {
    const d = new Date(date);
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + months);
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    return d;
  }

  function statusLine(status) {
    const last = iso => formatDate(lastAccessDay(iso));
    if (status.key === 'none') return 'No paid period yet';
    if (status.key === 'cancelled') return `Period ending ${last(status.cancelled.ends_at)} was cancelled`;
    if (status.key === 'suspended') return `Period ending ${last(status.held.ends_at)} is on hold`;
    if (status.key === 'upcoming') return `Access starts ${formatDate(status.next.starts_at)}`;
    const until = last(new Date(status.coveredUntil).toISOString());
    return status.key === 'ended' ? `Ended ${until}` : `Access until ${until}`;
  }

  function memberUrl(id, section = '') {
    return 'owner.html?member=' + encodeURIComponent(id) + section;
  }

  function programSummary(member, emptyText = 'None assigned') {
    const current = member.program;
    const next = member.upcomingProgram;
    if (!next) return current?.title || emptyText;
    const scheduled = next.title + ' · Starts ' + formatDate(next.starts_on + 'T12:00:00');
    return current ? [current.title, h('span', { class: 'cell-sub' }, 'Upcoming: ' + scheduled)] : scheduled;
  }

  // Email a link for choosing a password, or make one to send another way.
  function passwordControls(member, emailLabel, message = '') {
    const feedback = h('p', { class: 'form-note', role: 'status' }, message);
    const link = h('input', { type: 'text', readonly: true, hidden: true, 'aria-label': 'One-time password link', onclick: () => link.select() });
    async function run(send) {
      if (email.disabled) return;
      email.disabled = copy.disabled = true;
      feedback.textContent = send === 'email' ? 'Sending…' : 'Creating link…';
      try {
        const result = await B.sendPasswordLink(member.id, send);
        link.hidden = send === 'email';
        if (send === 'email') {
          feedback.textContent = `Email sent to ${result.email}. Any earlier link has stopped working.`;
          return;
        }
        const url = new URL('reset-password.html', location.href);
        url.search = '';
        url.hash = new URLSearchParams({ token_hash: result.token, type: result.type }).toString();
        link.value = url.href;
        const copied = await navigator.clipboard.writeText(url.href).then(() => true, () => false);
        if (!copied) link.select();
        feedback.textContent = (copied ? 'Link copied.' : 'Copy the link above.') +
          ' Send it only to this member: whoever opens it can set the password. Any earlier link has stopped working.';
      } catch (error) {
        feedback.textContent = error.message;
      } finally {
        email.disabled = copy.disabled = false;
      }
    }
    const email = h('button', { type: 'button', class: 'secondary', onclick: () => run('email') }, emailLabel);
    const copy = h('button', { type: 'button', class: 'secondary', onclick: () => run('link') }, 'Copy link instead');
    return h('div', { class: 'password-controls' }, h('div', { class: 'actions' }, email, copy), link, feedback);
  }

  function memberSetup(member, status) {
    if (onboarding?.memberId !== member.id) return null;
    const active = ['active', 'expiring'].includes(status.key);
    const assigned = Boolean(member.program || member.upcomingProgram);
    return h('section', { class: 'panel-section owner-onboarding', 'aria-labelledby': 'member-setup-title' },
      h('h3', { id: 'member-setup-title', tabindex: -1 }, 'New member setup'),
      h('ol', {},
        h('li', {}, onboarding.emailed ? 'Setup email sent' : 'Send the setup email'),
        h('li', {}, active ? 'Membership active' : h('a', { href: '#member-membership' }, 'Activate membership')),
        h('li', {}, assigned ? 'Program assigned' : active ? h('a', { href: '#member-training' }, 'Assign a program') : 'Assign a program')),
      passwordControls(member, onboarding.emailed ? 'Send email again' : 'Send setup email', onboarding.message));
  }

  async function renderMemberContext(root, member, signal) {
    const fields = [];
    if (member.birth_date) {
      const today = localDay();
      const years = Number(today.slice(0, 4)) - Number(member.birth_date.slice(0, 4)) -
        (today.slice(5) < member.birth_date.slice(5) ? 1 : 0);
      if (years >= 0) fields.push(h('div', {}, h('dt', {}, 'Age'), h('dd', {}, String(years))));
    }
    if (member.sex) fields.push(h('div', {}, h('dt', {}, 'Sex'), h('dd', {}, member.sex)));
    try {
      const { height, injury } = await B.getMemberContext(member.id);
      if (signal.aborted) return;
      if (height) fields.push(h('div', {}, h('dt', {}, 'Height'), h('dd', {}, height.height_cm + ' cm')));
      const injuryNote = injury?.current_injuries?.trim();
      const details = [fields.length && h('dl', { class: 'facts' }, fields),
        injuryNote && h('div', {}, h('h4', {}, 'Member’s injury note'), h('p', {}, injuryNote),
          h('p', { class: 'form-note' }, 'Updated ' + formatDate(injury.created_at)))];
      root.replaceChildren(...details.filter(Boolean));
      if (!fields.length && !injuryNote) root.textContent = 'No profile details recorded yet.';
    } catch {
      if (!signal.aborted) root.textContent = 'Could not load profile details.';
    }
  }

  function renderMemberPanel() {
    const m = state.members.find(x => x.id === state.openMember);
    if (!m) {
      $('member-panel').replaceChildren(h('h1', { id: 'member-title' }, 'Member unavailable'));
      return;
    }
    const now = Date.now();
    const status = membershipStatus(m.memberships, now);
    const firstMembership = !m.memberships.length;
    const settingUp = onboarding?.memberId === m.id;
    const live = m.memberships.filter(p => p.status !== 'cancelled');
    const latestEnd = live.reduce((max, p) => Math.max(max, Date.parse(p.ends_at)), 0);
    const renewStart = new Date(Math.max(now, latestEnd));
    const lastPeriod = [...m.memberships].sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at))[0];
    const memberWorkouts = state.workouts.filter(w => w.member_id === m.id).sort((a, b) => b.completed_at.localeCompare(a.completed_at));
    const recent = memberWorkouts.filter(w => Date.parse(w.completed_at) >= now - 30 * DAY).length;

    const section = (id, title, ...content) => h('section', { class: 'panel-section', 'aria-labelledby': id },
      h('h3', { id }, title), ...content);

    // Renew (paid): form_record_membership
    const endInput = h('input', { id: 'renew-end', type: 'date', required: true, min: localDay(new Date(renewStart.getTime() + DAY)) });
    const amount = h('input', { id: 'renew-amount', type: 'number', min: '0.01', step: '0.01', required: true, inputmode: 'decimal', placeholder: lastPeriod ? String(lastPeriod.amount_paid) : '' });
    const currency = h('input', { id: 'renew-currency', type: 'text', maxlength: 3, pattern: '[A-Za-z]{3}', required: true, value: lastPeriod?.currency || 'USD', autocomplete: 'off' });
    const paidOn = h('input', { id: 'renew-paid', type: 'date', required: true, value: localDay(), max: localDay() });
    const method = h('select', { id: 'renew-method', required: true },
      ['Cash', 'Card', 'Bank transfer', 'Other'].map(v => h('option', { value: v, selected: lastPeriod?.payment_method === v }, v)));
    const summary = h('p', { class: 'form-note', 'aria-live': 'polite' });
    const updateSummary = () => {
      summary.textContent = endInput.value
        ? `New period: ${formatDate(renewStart)} to ${formatDate(endOfAccess(endInput.value).getTime() - 1)} (last day of access).`
        : `The new period starts ${renewStart.getTime() > now + 60000 ? `when the current one ends, ${formatDate(renewStart)}` : 'today'}.`;
    };
    endInput.addEventListener('input', updateSummary);
    updateSummary();
    const presets = h('div', { class: 'presets', role: 'group', 'aria-label': 'Membership length' },
      [1, 3, 6, 12].map(n => h('button', {
        type: 'button', class: 'chip',
        onclick: () => {
          const last = new Date(addMonths(renewStart, n).getTime() - DAY);
          endInput.value = localDay(last);
          updateSummary();
          amount.focus();
        }
      }, n === 12 ? '1 year' : `${n} month${n > 1 ? 's' : ''}`)));
    const renewForm = h('form', { class: 'panel-form', id: 'renew-form' },
      h('label', { for: 'renew-end' }, 'Last day of access'), presets, endInput, summary,
      h('div', { class: 'field-row' },
        h('div', {}, h('label', { for: 'renew-amount' }, 'Amount received'), amount),
        h('div', {}, h('label', { for: 'renew-currency' }, 'Currency'), currency)),
      h('div', { class: 'field-row' },
        h('div', {}, h('label', { for: 'renew-paid' }, 'Payment date'), paidOn),
        h('div', {}, h('label', { for: 'renew-method' }, 'Payment method'), method)),
      h('button', { type: 'submit', class: 'primary' }, firstMembership ? 'Record payment and activate' : 'Record payment and renew'));
    renewForm.addEventListener('submit', async event => {
      event.preventDefault();
      if (state.saving || state.loading) return;
      const payment = {
        memberId: m.id, endAt: endOfAccess(endInput.value).toISOString(), amount: Number(amount.value),
        currency: currency.value.trim().toUpperCase(), paidOn: paidOn.value, method: method.value
      };
      const lastDay = formatDate(lastAccessDay(payment.endAt));
      const confirmed = await confirmDialog({
        title: 'Record this payment?', confirmLabel: 'Record payment',
        body: h('dl', { class: 'facts' }, [
          ['Member', fullName(m)], ['Amount received', formatMoney(payment.amount, payment.currency) + ' ' + payment.currency],
          ['Payment', payment.method + ' · ' + formatDate(payment.paidOn + 'T12:00:00')],
          ['Access', formatDate(renewStart) + ' to ' + lastDay]
        ].map(([label, value]) => h('div', {}, h('dt', {}, label), h('dd', {}, value))))
      });
      if (!confirmed) return;
      await act(() => B.recordMembership(payment),
        fullName(m) + (firstMembership ? ' activated until ' : ' renewed until ') + lastDay + '.',
      settingUp && firstMembership ? '#member-training' : '');
    });

    // Free extension: form_extend_membership on the latest live period
    const latest = status.latest;
    const currentPeriod = status.current || live.find(period => Date.parse(period.starts_at) <= now &&
      now < Date.parse(period.ends_at)) || latest;
    if (currentPeriod?.status === 'suspended') {
      renewForm.prepend(h('p', { class: 'renew-warning', role: 'note' },
        'This membership is suspended. Reactivate it under Membership status first. A renewal recorded now would only start when the suspended period ends, so the member would pay and still have no access.'));
      renewForm.querySelector('button[type=submit]').disabled = true;
    }
    let extendBlock = null;
    if (latest && latest.status !== 'cancelled') {
      const extendEnd = h('input', { id: 'extend-end', type: 'date', required: true, min: localDay(new Date(Date.parse(latest.ends_at))) });
      const reason = h('input', { id: 'extend-reason', type: 'text', maxlength: 200, placeholder: 'For example, injury or club closure' });
      const extendForm = h('form', { class: 'panel-form' },
        h('p', { class: 'form-note' }, `Moves the end of the period ending ${formatDate(lastAccessDay(latest.ends_at))} without a new payment.`),
        h('label', { for: 'extend-end' }, 'New last day of access'), extendEnd,
        h('label', { for: 'extend-reason' }, 'Reason (optional)'), reason,
        h('button', { type: 'submit', class: 'secondary' }, 'Extend for free'));
      extendForm.addEventListener('submit', event => {
        event.preventDefault();
        void act(() => B.extendMembership({ periodId: latest.id, newEndAt: endOfAccess(extendEnd.value).toISOString(), reason: reason.value.trim() }),
          `Extended to ${formatDate(endOfAccess(extendEnd.value).getTime() - 1)}.`);
      });
      extendBlock = section('extend-title', 'Extend for free', extendForm);
    }

    // Suspend / cancel / reactivate: form_set_membership_status
    let statusBlock = null;
    if (currentPeriod && currentPeriod.status !== 'cancelled') {
      const choices = [['suspended', 'Suspend'], ['cancelled', 'Cancel'], ['active', 'Reactivate']].filter(([v]) => v !== currentPeriod.status);
      statusBlock = section('membership-status-title', 'Membership status',
        h('p', { class: 'form-note' }, 'Changes the status of the current period, or the next period if there is no current one. Cancelling cannot be undone here.'),
        h('div', { class: 'actions membership-status-actions' }, choices.map(([value, label]) => h('button', {
          type: 'button', class: value === 'cancelled' ? 'danger' : 'secondary',
          onclick: async () => {
            const reason = await confirmDialog({
              title: `${label} membership?`, danger: value === 'cancelled', confirmLabel: label,
              body: `${label} the period ending ${formatDate(lastAccessDay(currentPeriod.ends_at))} for ${fullName(m)}. The reason is saved in the audit log.`,
              reasonLabel: 'Reason'
            });
            if (reason) await act(() => B.setMembershipStatus({ periodId: currentPeriod.id, status: value, reason }), `Membership ${value === 'active' ? 'reactivated' : value}.`);
          }
        }, label + ' membership'))));
    }

    const history = h('table', { class: 'mini-table' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Period'), h('th', { scope: 'col' }, 'Paid'), h('th', { scope: 'col' }, 'Status'))),
      h('tbody', {}, m.memberships.length
        ? [...m.memberships].sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at)).map(p => h('tr', {},
          h('td', {}, `${formatShortDate(p.starts_at)} – ${formatDate(lastAccessDay(p.ends_at))}`),
          h('td', {}, formatMoney(Number(p.amount_paid), p.currency), h('span', { class: 'cell-sub' }, `${p.payment_method} · ${formatShortDate(p.paid_on)}`),
            h('button', { type: 'button', class: 'secondary small correct-payment', onclick: () => correctPayment(m, p),
              'aria-label': `Correct payment of ${formatMoney(Number(p.amount_paid), p.currency)} from ${formatDate(p.paid_on + 'T12:00:00')}` }, 'Correct')),
          h('td', {}, p.status === 'active' ? (Date.parse(p.ends_at) < now ? 'Ended' : Date.parse(p.starts_at) > now ? 'Upcoming' : 'Current') : p.status[0].toUpperCase() + p.status.slice(1))))
        : h('tr', {}, h('td', { colspan: 3, class: 'empty' }, 'No payments recorded yet.'))));

    photoRequest?.abort();
    photoRequest = new AbortController();
    const gallery = h('div', { class: 'progress-photo-gallery' });
    const context = h('div', {}, h('p', { role: 'status' }, 'Loading profile details…'));
    const personalRecords = h('div', {}, h('p', { role: 'status' }, 'Loading personal records…'));
    const lifts = h('div', {}, h('p', { role: 'status' }, 'Loading lift progress…'));
    const programControls = h('div', {});
    const signal = photoRequest.signal;
    const tabs = [
      {
        key: 'training', label: 'Training',
        content: [
          h('dl', { class: 'facts' },
            h('div', {}, h('dt', {}, 'Program'), h('dd', {}, programSummary(m))),
            h('div', {}, h('dt', {}, 'Workouts, 30 days'), h('dd', {}, formatNumber(recent))),
            h('div', {}, h('dt', {}, 'Last workout'), h('dd', {}, memberWorkouts[0] ? formatDate(memberWorkouts[0].completed_at) : 'None in 6 months'))),
          section('member-program', 'Assign a program', programControls),
          section('member-lifts-title', 'Lift progress', lifts),
          section('member-records-title', 'Personal records', personalRecords)
        ],
        load: () => {
          void window.FormCoaching.programForm(programControls, B, {
            memberId: m.id, currentDays: m.preferredWeekdays ?? m.program?.weekdays ?? m.upcomingProgram?.weekdays,
            today: m.program?.today || m.upcomingProgram?.today || localDay(),
            signal, onSaved: async message => {
              const refreshed = await load();
              if (state.openMember !== m.id) return;
              toast(refreshed ? message : 'Program saved. Refresh the dashboard to see it.');
              if (refreshed && settingUp) $('member-setup-title')?.focus();
            }
          });
          void window.FormCoaching.renderTrainingProgress(lifts, B, m.id, signal);
          void window.FormCoaching.renderPersonalRecords(personalRecords, B, m.id, signal);
        }
      },
      {
        key: 'photos', label: 'Progress photos',
        content: [section('member-photos-title', 'Progress photos', gallery)],
        load: () => window.FormProgressPhotos.mount(gallery, B.photos(m.id), { signal })
      },
      {
        key: 'membership', label: 'Membership',
        content: [section('renew-title', firstMembership ? 'Activate membership' : 'Renew membership', renewForm), extendBlock, statusBlock,
          section('history-title', 'Membership history', history)]
      },
      {
        key: 'profile', label: 'Profile',
        content: [
          h('dl', { class: 'facts' },
            h('div', {}, h('dt', {}, 'Email'), h('dd', {}, m.contact_email || '—')),
            h('div', {}, h('dt', {}, 'Phone'), h('dd', {}, m.phone || '—')),
            h('div', {}, h('dt', {}, 'Member since'), h('dd', {}, formatDate(m.created_at)))),
          section('member-password-title', 'Password',
            h('p', { class: 'form-note' }, 'Send a link this member can use to choose a new password.'),
            passwordControls(m, 'Email password link')),
          section('member-context-title', 'Profile details', context),
          h('p', { class: 'form-note' }, 'Member UID ', h('code', {}, m.id))
        ],
        load: () => void renderMemberContext(context, m, signal)
      }
    ].map(tab => ({
      ...tab,
      link: h('a', { href: '#member-' + tab.key }, tab.label),
      panel: h('div', { class: 'member-tab-content' }, ...tab.content)
    }));
    const setup = memberSetup(m, status);
    $('member-panel').replaceChildren(
      h('header', { class: 'panel-head' },
        h('div', {}, h('p', { class: 'eyebrow' }, 'Member'), h('h1', { id: 'member-title' }, fullName(m)),
          h('p', { class: 'panel-meta' }, statusBadge(status), ' ', statusLine(status)))),
      ...(setup ? [setup] : []),
      h('nav', { class: 'member-tabs', 'aria-label': 'Member details' }, tabs.map(tab => tab.link)),
      ...tabs.map(tab => tab.panel));

    function showTab() {
      const active = tabs.find(tab => tab.link.hash === location.hash)
        || (location.hash === '#renew-title' ? tabs[2] : tabs[0]);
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
  }


  // Fixes a payment that was typed wrong. The access dates don't change.
  function correctPayment(member, period) {
    const amount = h('input', { id: 'correct-amount', type: 'number', min: '0.01', max: '9999999999.99', step: '0.01', required: true, inputmode: 'decimal', value: period.amount_paid });
    const currency = h('input', { id: 'correct-currency', type: 'text', maxlength: 3, pattern: '[A-Za-z]{3}', required: true, value: period.currency, autocomplete: 'off' });
    const paidOn = h('input', { id: 'correct-paid', type: 'date', required: true, value: period.paid_on, max: localDay() });
    const methods = [...new Set(['Cash', 'Card', 'Bank transfer', 'Other', period.payment_method])];
    const method = h('select', { id: 'correct-method', required: true },
      methods.map(value => h('option', { value, selected: value === period.payment_method }, value)));
    const reason = h('input', { id: 'correct-reason', type: 'text', maxlength: 200, required: true, placeholder: 'For example, wrong amount typed' });
    const save = h('button', { type: 'submit', class: 'primary' }, 'Save correction');
    const cancel = h('button', { type: 'button', class: 'secondary', onclick: () => dialog.close() }, 'Cancel');
    const form = h('form', {},
      h('h2', { id: 'correct-title' }, 'Correct payment'),
      h('p', {}, `${fullName(member)}, period ending ${formatDate(lastAccessDay(period.ends_at))}. This changes the payment record only, not the access dates.`),
      h('div', { class: 'field-row' },
        h('div', {}, h('label', { for: amount.id }, 'Amount received'), amount),
        h('div', {}, h('label', { for: currency.id }, 'Currency'), currency)),
      h('div', { class: 'field-row' },
        h('div', {}, h('label', { for: paidOn.id }, 'Payment date'), paidOn),
        h('div', {}, h('label', { for: method.id }, 'Payment method'), method)),
      h('label', { for: reason.id }, 'Reason (saved in the audit log)'), reason,
      h('div', { class: 'actions' }, cancel, save));
    const dialog = h('dialog', { class: 'app-dialog', 'aria-labelledby': 'correct-title' }, form);
    reason.addEventListener('input', () => reason.setCustomValidity(''));
    save.addEventListener('click', () => reason.setCustomValidity(reason.value.trim() ? '' : 'Enter a reason.'));
    dialog.addEventListener('cancel', event => { if (save.disabled) event.preventDefault(); });
    dialog.addEventListener('close', () => dialog.remove());
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (save.disabled) return;
      save.disabled = cancel.disabled = true;
      // The dialog closes once saved. After an error it stays open with what was typed.
      await act(async () => {
        await B.correctPayment({
          periodId: period.id, amount: Number(amount.value), currency: currency.value.trim().toUpperCase(),
          paidOn: paidOn.value, method: method.value, reason: reason.value.trim()
        });
        dialog.close();
      }, 'Payment corrected.');
      save.disabled = cancel.disabled = false;
    });
    document.body.append(dialog);
    dialog.showModal();
  }

  // Runs a change, reloads the data, and keeps the panel open on the same member.
  async function act(change, success, nextTab = '') {
    if (state.saving || state.loading || !state.openMember) return;
    state.saving = true;
    const buttons = [...$('member-panel').querySelectorAll('button:enabled')];
    buttons.forEach(button => { button.disabled = true; });
    try {
      const memberId = state.openMember;
      await change();
      if (nextTab && state.openMember === memberId) history.replaceState(null, '', nextTab);
      if (await load()) {
        if (nextTab && state.openMember === memberId) $('member-setup-title')?.focus();
        toast(success);
      } else {
        toast('Change saved. Refresh to see the updated dashboard.');
      }
    } catch (error) {
      toast(error?.message || 'That change could not be saved. Try again.', 'bad');
    } finally {
      state.saving = false;
      buttons.forEach(button => { button.disabled = false; });
    }
  }

  async function load() {
    if (state.loading) return false;
    state.loading = true;
    // A member page only needs that member's data.
    const target = state.openMember;
    let changedPage = false;
    document.body.setAttribute('aria-busy', 'true');
    $('load-error').hidden = true;
    $('refresh').disabled = true;
    $('retry').disabled = true;
    try {
      const access = await B.requireOwner();
      if (!access.ok) {
        $('owner-dashboard').hidden = true;
        $('owner-member-page').hidden = true;
        $('more').hidden = true;
        photoRequest?.abort();
        location.replace('./');
        return false;
      }
      $('owner-menu').hidden = false;
      showView();
      const since = new Date(Date.now() - 190 * DAY).toISOString();
      const [members, workouts] = await Promise.all([
        B.listMembers(target ?? undefined), B.listCompletedWorkouts(since, target ?? undefined)
      ]);
      if (state.openMember !== target) {
        changedPage = true;
        return false;
      }
      const memberIds = new Set(members.map(member => member.id));
      state.members = members;
      state.workouts = workouts.filter(workout => memberIds.has(workout.member_id));
      const time = new Date().toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' });
      $('updated').textContent = 'Updated ' + time;
      if (state.openMember !== null) {
        $('owner-member-page').hidden = false;
        showView();
        renderMemberPanel();
      } else {
        photoRequest?.abort();
        $('member-panel').replaceChildren();
        $('owner-member-page').hidden = true;
        state.loaded = true;
        renderAll();
      }
      return true;
    } catch (error) {
      console.error('Owner dashboard could not load.', error?.code || error?.name);
      $('load-error').hidden = false;
      return false;
    } finally {
      state.loading = false;
      $('owner-loading').hidden = true;
      $('refresh').disabled = false;
      $('retry').disabled = false;
      document.body.removeAttribute('aria-busy');
      if (changedPage) void load();
    }
  }

  // ---- Tabs: Home, Members, Programs and More ----------------------------
  const views = { home: 'Home', members: 'Members', programs: 'Programs', more: 'More' };
  function showView() {
    const onMember = state.openMember !== null;
    const requested = location.hash.slice(1);
    const view = Object.hasOwn(views, requested) ? requested : 'home';
    $('owner-dashboard').hidden = onMember || !state.loaded || view === 'more';
    document.querySelectorAll('[data-owner-view]').forEach(section => {
      section.hidden = onMember || section.dataset.ownerView !== view;
    });
    document.querySelectorAll('[data-view-link]').forEach(link => {
      if (link.dataset.viewLink === (onMember ? 'members' : view)) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    document.title = (onMember ? 'Member' : views[view]) + ' | FORM Athletic Club';
    if (onMember || !state.loaded) return;
    if (view === 'home') {
      renderCharts(); // Charts size themselves to the page, so draw them once it is visible.
      void loadWaitingMembers();
    }
    if (view === 'programs' && !state.programs) void loadPrograms();
  }

  function renderPrograms() {
    const plural = (n, word) => `${formatNumber(n)} ${word}${n === 1 ? '' : 's'}`;
    $('programs-status').textContent = state.programs.length ? '' : 'No programs yet. Create the first one.';
    $('program-list').replaceChildren(...state.programs.map(program => {
      const workouts = new Map();
      for (const entry of [...program.exercises].sort((a, b) => a.workout_number - b.workout_number || a.position - b.position)) {
        if (!workouts.has(entry.workout_number)) workouts.set(entry.workout_number, { title: entry.workout_title, entries: [] });
        workouts.get(entry.workout_number).entries.push(entry);
      }
      const using = state.members.filter(member => member.program?.id === program.id).length;
      return h('details', { class: 'panel program-card' },
        h('summary', {}, h('strong', {}, program.title),
          h('span', { class: 'cell-sub' }, `${plural(workouts.size, 'workout')} · ${plural(using, 'member')} on it now`)),
        program.notes && h('p', { class: 'program-notes' }, program.notes),
        [...workouts.values()].map(workout => h('section', {}, h('h3', {}, workout.title),
          h('ul', {}, workout.entries.map(entry => h('li', {}, h('span', {}, entry.exercise?.name || 'Exercise unavailable'),
            h('span', { class: 'muted' }, `${entry.sets} × ${entry.reps_min === entry.reps_max ? entry.reps_min : entry.reps_min + '–' + entry.reps_max}`)))))));
    }));
  }

  let loadingPrograms = false;
  async function loadPrograms() {
    if (loadingPrograms) return;
    loadingPrograms = true;
    $('programs-retry').hidden = true;
    if (!state.programs) $('programs-status').textContent = 'Loading programs…';
    try {
      state.programs = await B.listPublishedPrograms();
      renderPrograms();
    } catch {
      $('programs-status').textContent = 'Programs could not load.';
      $('programs-retry').hidden = false;
    } finally {
      loadingPrograms = false;
    }
  }

  function renderAll() {
    renderStats();
    renderAttention();
    renderMembers();
    if (state.programs) renderPrograms();
    showView();
  }

  function bindAddMember() {
    const dialog = $('add-member-dialog');
    const form = $('add-member-form');
    const status = $('add-member-status');
    const submit = form.querySelector('button[type=submit]');
    const close = $('close-add-member');

    $('add-member').addEventListener('click', () => dialog.showModal());
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('cancel', event => {
      if (submit.disabled) event.preventDefault();
    });
    dialog.addEventListener('close', () => {
      form.reset();
      status.textContent = '';
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = close.disabled = true;
      status.textContent = 'Adding member…';
      try {
        const { memberId } = await B.addMember(Object.fromEntries(new FormData(form)));
        status.textContent = 'Sending the setup email…';
        // The member exists now, so a failed email is shown on their page instead of failing the form.
        onboarding = await B.sendPasswordLink(memberId, 'email').then(
          ({ email }) => ({ memberId, emailed: true, message: `Sent to ${email}. Ask them to check their spam folder too.` }),
          error => ({ memberId, emailed: false, message: error.message }));
        state.openMember = memberId;
        history.pushState(null, '', memberUrl(memberId, '#member-membership'));
        dialog.close();
        if (await load()) $('member-setup-title')?.focus();
      } catch (error) {
        status.textContent = error.message || 'Could not add the member. Try again.';
      } finally {
        submit.disabled = close.disabled = false;
      }
    });
  }

  function bindCoachAccess() {
    const selector = $('coach-access');
    const roleForm = $('coach-role-form');
    const accessForm = $('coach-assignment-form');
    const roleStatus = $('coach-role-status');
    const accessStatus = $('coach-assignment-status');

    function options(id, entries, placeholder) {
      $(id).replaceChildren(h('option', { value: '' }, placeholder), ...entries.map(entry =>
        h('option', { value: entry.id }, fullName(entry) + (entry.contact_email ? ' · ' + entry.contact_email : ' · ' + entry.id))));
    }

    async function refreshOptions() {
      const [coaches, members] = await Promise.all([B.listCoaches(), B.listMembers()]);
      options('coach-account', [...members, ...coaches], 'Choose an account');
      options('assigned-coach', coaches, 'Choose a coach');
      options('assigned-member', members, 'Choose a member');
    }

    selector.addEventListener('toggle', () => {
      if (selector.open) void refreshOptions().catch(() => {
        roleStatus.textContent = 'Could not load accounts.';
      });
    });

    roleForm.addEventListener('submit', async event => {
      event.preventDefault();
      const button = roleForm.querySelector('button');
      button.disabled = true;
      try {
        const enabled = $('coach-role-action').value === 'enable';
        await B.setCoachRole($('coach-account').value, enabled);
        await refreshOptions();
        void load();
        roleStatus.textContent = enabled ? 'Coach role saved.' : 'Coach role and member access removed.';
      } catch {
        roleStatus.textContent = 'Could not save the role. Refresh and check the account.';
      } finally {
        button.disabled = false;
      }
    });

    accessForm.addEventListener('submit', async event => {
      event.preventDefault();
      const button = accessForm.querySelector('button');
      button.disabled = true;
      try {
        const enabled = $('coach-access-action').value === 'assign';
        await B.setCoachAccess({
          coach: $('assigned-coach').value,
          member: $('assigned-member').value, enabled,
          viewPhotos: enabled && $('coach-view-photos').checked,
          assignProgram: enabled && $('coach-assign-program').checked
        });
        accessStatus.textContent = enabled ? 'Coach access saved for this member.' : 'Coach access removed for this member.';
      } catch {
        accessStatus.textContent = 'Could not save the assignment. Check the coach and member.';
      } finally {
        button.disabled = false;
      }
    });
  }

  async function start() {
    restoreView();
    bindCoachAccess();
    bindAddMember();
    window.addEventListener('popstate', () => {
      const member = new URLSearchParams(location.search).get('member');
      if (state.openMember === member) return;
      state.openMember = member;
      void load();
    });
    document.querySelectorAll('[data-range]').forEach(button => button.addEventListener('click', () => {
      state.range = Number(button.dataset.range);
      showRange();
      saveView();
      renderStats();
      renderCharts();
      if (state.filter === 'ended-range') renderMembers();
    }));
    window.addEventListener('hashchange', () => {
      if (state.openMember !== null) return;
      showView();
      window.scrollTo(0, 0);
    });
    $('stats-more').addEventListener('click', event => {
      const all = $('stats').classList.toggle('show-all');
      event.target.setAttribute('aria-expanded', String(all));
      event.target.textContent = all ? 'Show fewer numbers' : 'Show all numbers';
    });
    $('programs-retry').addEventListener('click', () => void loadPrograms());
    // A program may have been published while the dialog was open.
    document.querySelector('.program-builder')?.addEventListener('close', () => void loadPrograms());
    $('refresh').addEventListener('click', () => { if (!state.saving) void load(); });
    $('revenue-currency').addEventListener('change', event => { state.currency = event.target.value; renderCharts(); });
    $('retry').addEventListener('click', () => void load());
    $('member-search').addEventListener('input', event => { state.query = event.target.value; renderMembers(); });
    $('member-sort').addEventListener('change', event => { state.sort = event.target.value; renderMembers(); });
    $('owner-sign-out').addEventListener('click', async event => {
      event.target.disabled = true;
      try {
        await B.signOut();
        sessionStorage.removeItem(viewKey);
        $('owner-dashboard').hidden = true;
        $('owner-member-page').hidden = true;
        $('more').hidden = true;
        photoRequest?.abort();
        location.replace('./');
      } catch {
        toast('Could not sign out. Try again.', 'bad');
        event.target.disabled = false;
      }
    });
    if (!await load()) return;
    if (state.openMember !== null && location.hash === '#renew-title') {
      const heading = $('renew-title');
      if (!heading) return;
      heading.tabIndex = -1;
      heading.focus();
    }
  }

  let loadingWaitingMembers = false;
  async function loadWaitingMembers() {
    if (loadingWaitingMembers || $('owner-dashboard').hidden) return;
    loadingWaitingMembers = true;
    try {
      const waiting = await B.listWaitingMembers();
      if ($('owner-dashboard').hidden) return;
      state.waitingMembers = waiting;
      $('waiting-program-error').hidden = true;
      renderAttention();
    } catch {
      $('waiting-program-error').hidden = $('owner-dashboard').hidden;
    } finally {
      loadingWaitingMembers = false;
    }
  }

  if (state.openMember === null) {
    window.setInterval(() => {
      if (!document.hidden && !state.loading) void loadWaitingMembers();
    }, 30000);
  }
  void start();
})();
