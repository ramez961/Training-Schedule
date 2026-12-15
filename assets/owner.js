// Owner dashboard (owner.html). Reads through window.FormBackend.owner and
// works out every figure in the browser from two lists: members (with their
// membership periods) and completed workouts. See assets/backend.js.
(() => {
  'use strict';

  const B = window.FormBackend.owner;
  const {
    DAY, h, formatDate, formatShortDate, formatMonth, formatNumber, formatMoney, relativeDays, localDay,
    endOfAccess, lastAccessDay, membershipStatus, statusBadge, previewBanner, toast, confirmDialog, columnChart
  } = window.FormUI;
  const $ = id => document.getElementById(id);

  const state = { range: 30, members: [], workouts: [], filter: 'all', query: '', sort: 'attention', openMember: null };
  const charts = [];

  // ---- Figures ------------------------------------------------------------
  const isActive = (member, at) => ['active', 'expiring'].includes(membershipStatus(member.memberships, at).key);
  const firstStart = member => Math.min(...member.memberships.filter(p => p.status !== 'cancelled').map(p => Date.parse(p.starts_at)));
  const fullName = m => [m.first_name, m.last_name].filter(Boolean).join(' ') || 'Unnamed member';

  function endedBetween(member, from, to) {
    const status = membershipStatus(member.memberships, to);
    return status.key === 'ended' && status.coveredUntil >= from && status.coveredUntil < to;
  }

  function revenueBetween(from, to) {
    const totals = {};
    const fromDay = localDay(new Date(from));
    const toDay = localDay(new Date(to));
    for (const m of state.members) {
      for (const p of m.memberships) {
        if (p.status === 'cancelled' || p.paid_on < fromDay || p.paid_on > toDay) continue;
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
    const now = Date.now();
    const span = state.range * DAY;
    const from = now - span;
    const prevFrom = from - span;
    const count = fn => state.members.filter(fn).length;
    const workoutsIn = (a, b) => state.workouts.filter(w => { const t = Date.parse(w.completed_at); return t >= a && t < b; });
    const activeNow = count(m => isActive(m, now));
    const trainedWeek = new Set(workoutsIn(now - 7 * DAY, now + 1).map(w => w.member_id));
    const activeTrained = state.members.filter(m => isActive(m, now) && trainedWeek.has(m.id)).length;
    const revenue = revenueBetween(from, now);
    const revenuePrev = revenueBetween(prevFrom, from - DAY);
    const mainCurrency = Object.keys(revenue)[0] || Object.keys(revenuePrev)[0] || 'USD';
    return [
      { id: 'active', label: 'Active members', value: activeNow, prev: count(m => isActive(m, from)), upGood: true, filter: 'active' },
      { id: 'expiring', label: 'Expiring in 7 days', value: count(m => membershipStatus(m.memberships, now).key === 'expiring'), note: 'Renew before access ends', filter: 'expiring' },
      { id: 'ended', label: `Ended, last ${state.range} days`, value: count(m => endedBetween(m, from, now)), prev: count(m => endedBetween(m, prevFrom, from)), upGood: false, filter: 'ended' },
      { id: 'new', label: `New members, last ${state.range} days`, value: count(m => m.memberships.length && firstStart(m) >= from && firstStart(m) < now), prev: count(m => m.memberships.length && firstStart(m) >= prevFrom && firstStart(m) < from), upGood: true },
      { id: 'revenue', label: `Payments, last ${state.range} days`, text: moneyText(revenue), value: revenue[mainCurrency] || 0, prev: revenuePrev[mainCurrency] || 0, upGood: true, money: mainCurrency },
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
      const end = today.getTime() + DAY - i * bucket * DAY;
      const start = end - bucket * DAY;
      const value = state.workouts.filter(w => { const t = Date.parse(w.completed_at); return t >= start && t < end; }).length;
      const startLabel = formatShortDate(start);
      data.push({ value, label: startLabel, detail: bucket === 1 ? formatDate(start) : `Week of ${startLabel}` });
    }
    $('workouts-chart-title').textContent = bucket === 1 ? 'Workouts completed per day' : 'Workouts completed per week';
    charts.push(columnChart($('workouts-chart'), { data, title: 'Workouts completed' }));

    // Payments by month, last 6 months (current month so far).
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
      const totals = revenueBetween(start.getTime(), end.getTime());
      months.push({ start, totals });
    }
    const currency = Object.keys(months.reduce((all, m) => Object.assign(all, m.totals), {}))[0] || 'USD';
    const others = months.some(m => Object.keys(m.totals).some(c => c !== currency));
    $('revenue-chart-note').textContent = others ? `Shown in ${currency}. Payments in other currencies are listed in the table only.` : '';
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
    const now = Date.now();
    const rows = state.members.map(m => ({ m, status: membershipStatus(m.memberships, now) }))
      .filter(({ status }) => status.key === 'expiring' || (status.key === 'ended' && now - status.coveredUntil <= 14 * DAY))
      .sort((a, b) => a.status.coveredUntil - b.status.coveredUntil)
      .slice(0, 6);
    const list = $('attention');
    if (!rows.length) {
      list.replaceChildren(h('li', { class: 'empty' }, 'Nothing needs attention. No memberships end in the next 7 days.'));
      return;
    }
    list.replaceChildren(...rows.map(({ m, status }) => h('li', {},
      h('button', { type: 'button', class: 'name-link', onclick: () => openMember(m.id, 'renew') }, fullName(m)),
      statusBadge(status),
      h('span', { class: 'muted' }, `${status.key === 'ended' ? 'Ended' : 'Ends'} ${relativeDays(lastAccessDay(new Date(status.coveredUntil).toISOString()))}`),
      h('button', { type: 'button', class: 'secondary small', onclick: () => openMember(m.id, 'renew') }, 'Renew'))));
  }

  // ---- Members table -----------------------------------------------------
  const ORDER = { expiring: 0, ended: 1, suspended: 2, active: 3, upcoming: 4, none: 5 };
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
    const rows = memberRows();
    const counts = rows.reduce((all, r) => { all[r.status.key] = (all[r.status.key] || 0) + 1; return all; }, {});
    const filters = [
      ['all', 'All', rows.length], ['active', 'Active', (counts.active || 0) + (counts.expiring || 0)],
      ['expiring', 'Expiring soon', counts.expiring || 0], ['ended', 'Ended', counts.ended || 0],
      ['none', 'Suspended or none', (counts.none || 0) + (counts.upcoming || 0) + (counts.suspended || 0)]
    ];
    $('member-filters').replaceChildren(...filters.map(([key, label, n]) => h('button', {
      type: 'button', class: 'chip', 'aria-pressed': String(state.filter === key),
      onclick: () => { state.filter = key; renderMembers(); }
    }, label, h('span', { class: 'chip-count' }, formatNumber(n)))));

    const q = state.query.trim().toLowerCase();
    const shown = rows.filter(r => {
      const k = r.status.key;
      const match = state.filter === 'all' || (state.filter === 'active' ? ['active', 'expiring'].includes(k)
        : state.filter === 'none' ? ['none', 'upcoming', 'suspended'].includes(k) : k === state.filter);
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
    if (!shown.length) {
      body.replaceChildren(h('tr', {}, h('td', { colspan: 6, class: 'empty' }, 'No members match. Clear the search or choose another filter.')));
      return;
    }
    body.replaceChildren(...shown.map(r => {
      const ends = r.status.coveredUntil ? new Date(r.status.coveredUntil).toISOString() : null;
      return h('tr', {},
        h('th', { scope: 'row' },
          h('button', { type: 'button', class: 'name-link', onclick: () => openMember(r.m.id) }, r.name),
          r.m.contact_email && h('span', { class: 'cell-sub' }, r.m.contact_email)),
        h('td', {}, statusBadge(r.status)),
        h('td', {}, ends ? [formatDate(lastAccessDay(ends)), h('span', { class: 'cell-sub' }, relativeDays(lastAccessDay(ends)))] : '—'),
        h('td', {}, r.last ? [formatShortDate(r.last), h('span', { class: 'cell-sub' }, relativeDays(r.last))] : h('span', { class: 'muted' }, 'None in 6 months')),
        h('td', { class: 'num' }, formatNumber(r.recent)),
        h('td', {}, r.m.program?.title || h('span', { class: 'muted' }, 'None')));
    }));
  }

  function showFilter(filter) {
    state.filter = filter;
    renderMembers();
    $('members').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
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
    if (status.key === 'suspended') return `Period ending ${last(status.latest.ends_at)} is on hold`;
    if (status.key === 'upcoming') return `Access starts ${formatDate(status.latest.starts_at)}`;
    const until = last(new Date(status.coveredUntil).toISOString());
    return status.key === 'ended' ? `Ended ${until}` : `Access until ${until}`;
  }

  function openMember(id, focus) {
    state.openMember = id;
    renderMemberPanel(focus);
    const dialog = $('member-dialog');
    if (!dialog.open) dialog.showModal();
    if (focus === 'renew') dialog.querySelector('#renew-end')?.focus();
  }

  function renderMemberPanel() {
    const m = state.members.find(x => x.id === state.openMember);
    if (!m) return;
    const now = Date.now();
    const status = membershipStatus(m.memberships, now);
    const live = m.memberships.filter(p => p.status !== 'cancelled');
    const latestEnd = live.reduce((max, p) => Math.max(max, Date.parse(p.ends_at)), 0);
    const renewStart = new Date(Math.max(now, latestEnd));
    const lastPeriod = [...m.memberships].sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at))[0];
    const memberWorkouts = state.workouts.filter(w => w.member_id === m.id).sort((a, b) => b.completed_at.localeCompare(a.completed_at));
    const recent = memberWorkouts.filter(w => Date.parse(w.completed_at) >= now - 30 * DAY).length;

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
      h('button', { type: 'submit', class: 'primary' }, 'Record payment and renew'));
    renewForm.addEventListener('submit', event => {
      event.preventDefault();
      void act(renewForm, () => B.recordMembership({
        memberId: m.id, endAt: endOfAccess(endInput.value).toISOString(), amount: Number(amount.value),
        currency: currency.value.trim().toUpperCase(), paidOn: paidOn.value, method: method.value
      }), `${fullName(m)} renewed until ${formatDate(endOfAccess(endInput.value).getTime() - 1)}.`);
    });

    // Free extension: form_extend_membership on the latest live period
    const latest = status.latest;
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
        void act(extendForm, () => B.extendMembership({ periodId: latest.id, newEndAt: endOfAccess(extendEnd.value).toISOString(), reason: reason.value.trim() }),
          `Extended to ${formatDate(endOfAccess(extendEnd.value).getTime() - 1)}.`);
      });
      extendBlock = h('details', { class: 'panel-more' }, h('summary', {}, 'Extend for free'), extendForm);
    }

    // Suspend / cancel / reactivate: form_set_membership_status
    let statusBlock = null;
    if (latest && latest.status !== 'cancelled') {
      const choices = [['suspended', 'Suspend'], ['cancelled', 'Cancel'], ['active', 'Reactivate']].filter(([v]) => v !== latest.status);
      statusBlock = h('details', { class: 'panel-more' }, h('summary', {}, 'Suspend or cancel'),
        h('p', { class: 'form-note' }, 'Changes the status of the latest period. Cancelling cannot be undone here.'),
        h('div', { class: 'actions' }, choices.map(([value, label]) => h('button', {
          type: 'button', class: value === 'cancelled' ? 'danger' : 'secondary',
          onclick: async () => {
            const reason = await confirmDialog({
              title: `${label} membership?`, danger: value === 'cancelled', confirmLabel: label,
              body: `${label} the period ending ${formatDate(lastAccessDay(latest.ends_at))} for ${fullName(m)}. The reason is saved in the audit log.`,
              reasonLabel: 'Reason'
            });
            if (reason) await act(null, () => B.setMembershipStatus({ periodId: latest.id, status: value, reason }), `Membership ${value === 'active' ? 'reactivated' : value}.`);
          }
        }, label))));
    }

    const history = h('table', { class: 'mini-table' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Period'), h('th', { scope: 'col' }, 'Paid'), h('th', { scope: 'col' }, 'Status'))),
      h('tbody', {}, m.memberships.length
        ? [...m.memberships].sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at)).map(p => h('tr', {},
          h('td', {}, `${formatShortDate(p.starts_at)} – ${formatDate(lastAccessDay(p.ends_at))}`),
          h('td', {}, formatMoney(Number(p.amount_paid), p.currency), h('span', { class: 'cell-sub' }, `${p.payment_method} · ${formatShortDate(p.paid_on)}`)),
          h('td', {}, p.status === 'active' ? (Date.parse(p.ends_at) < now ? 'Ended' : Date.parse(p.starts_at) > now ? 'Upcoming' : 'Current') : p.status[0].toUpperCase() + p.status.slice(1))))
        : h('tr', {}, h('td', { colspan: 3, class: 'empty' }, 'No payments recorded yet.'))));

    $('member-panel').replaceChildren(
      h('header', { class: 'panel-head' },
        h('div', {}, h('p', { class: 'eyebrow' }, 'Member'), h('h2', { id: 'member-title' }, fullName(m)),
          h('p', { class: 'panel-meta' }, statusBadge(status), ' ',
            statusLine(status))),
        h('button', { type: 'button', class: 'icon-button', 'aria-label': 'Close member details', onclick: () => $('member-dialog').close() }, '×')),
      h('dl', { class: 'facts' },
        h('div', {}, h('dt', {}, 'Email'), h('dd', {}, m.contact_email || '—')),
        h('div', {}, h('dt', {}, 'Phone'), h('dd', {}, m.phone || '—')),
        h('div', {}, h('dt', {}, 'Member since'), h('dd', {}, formatDate(m.created_at))),
        h('div', {}, h('dt', {}, 'Program'), h('dd', {}, m.program?.title || 'None assigned')),
        h('div', {}, h('dt', {}, 'Workouts, 30 days'), h('dd', {}, formatNumber(recent))),
        h('div', {}, h('dt', {}, 'Last workout'), h('dd', {}, memberWorkouts[0] ? `${formatDate(memberWorkouts[0].completed_at)}` : 'None in 6 months'))),
      h('section', { class: 'panel-section', 'aria-labelledby': 'renew-title' }, h('h3', { id: 'renew-title' }, 'Renew membership'), renewForm),
      extendBlock, statusBlock,
      h('section', { class: 'panel-section', 'aria-labelledby': 'history-title' }, h('h3', { id: 'history-title' }, 'Membership history'), history),
      h('p', { class: 'form-note' }, 'Member UID ', h('code', {}, m.id)));
  }

  // Runs a change, reloads the data, and keeps the panel open on the same member.
  async function act(form, change, success) {
    const buttons = form ? [...form.querySelectorAll('button')] : [...$('member-panel').querySelectorAll('button')];
    buttons.forEach(b => { b.disabled = true; });
    try {
      await change();
      await load({ quiet: true });
      if (state.openMember) renderMemberPanel();
      toast(success);
    } catch (error) {
      toast(error?.message || 'That change could not be saved. Try again.', 'bad');
      buttons.forEach(b => { b.disabled = false; });
    }
  }

  // ---- Loading -----------------------------------------------------------
  async function load({ quiet = false } = {}) {
    if (!quiet) document.body.setAttribute('aria-busy', 'true');
    try {
      const since = new Date(Date.now() - 190 * DAY).toISOString();
      const [members, workouts] = await Promise.all([B.listMembers(), B.listCompletedWorkouts(since)]);
      state.members = members;
      state.workouts = workouts;
      $('updated').textContent = `Updated ${new Date().toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}`;
      $('load-error').hidden = true;
      renderAll();
    } catch {
      $('load-error').hidden = false;
    } finally {
      document.body.removeAttribute('aria-busy');
    }
  }

  function renderAll() {
    renderStats();
    renderCharts();
    renderAttention();
    renderMembers();
  }

  async function start() {
    const access = await B.requireOwner().catch(() => ({ ok: false }));
    if (!access.ok) {
      location.replace('signin.html');
      return;
    }
    previewBanner($('main-top'));
    document.querySelectorAll('[data-range]').forEach(button => button.addEventListener('click', () => {
      state.range = Number(button.dataset.range);
      document.querySelectorAll('[data-range]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      renderStats();
      renderCharts();
    }));
    $('refresh').addEventListener('click', () => void load());
    $('retry').addEventListener('click', () => void load());
    $('member-search').addEventListener('input', event => { state.query = event.target.value; renderMembers(); });
    $('member-sort').addEventListener('change', event => { state.sort = event.target.value; renderMembers(); });
    $('member-dialog').addEventListener('close', () => { state.openMember = null; });
    $('member-dialog').addEventListener('click', event => { if (event.target === $('member-dialog')) $('member-dialog').close(); });
    await load();
  }

  void start();
})();
