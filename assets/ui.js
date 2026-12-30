// Small shared helpers for owner.html and account.html. No dependencies.
// All text goes in through textContent, never innerHTML, so names from the
// database can't inject markup.
(() => {
  'use strict';

  const DAY = 86400000;

  // h('div', { class: 'x', onclick: fn }, 'text', childNode, [more children])
  function h(tag, attributes = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes || {})) {
      if (value === undefined || value === null || value === false) continue;
      if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
      else if (key === 'dataset') Object.assign(node.dataset, value);
      else node.setAttribute(key, value === true ? '' : String(value));
    }
    append(node, children);
    return node;
  }
  function append(node, children) {
    for (const child of children.flat(Infinity)) {
      if (child === null || child === undefined || child === false) continue;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return node;
  }

  // SVG elements (charts).
  function s(tag, attributes = {}, ...children) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
    for (const child of children.flat()) if (child) node.append(child);
    return node;
  }

  const dateFormat = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' });
  const shortDate = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' });
  const monthFormat = new Intl.DateTimeFormat('en', { month: 'short' });
  const formatDate = value => value ? dateFormat.format(new Date(value)) : '—';
  const formatShortDate = value => value ? shortDate.format(new Date(value)) : '—';
  const formatMonth = value => monthFormat.format(new Date(value));
  const formatNumber = value => new Intl.NumberFormat('en').format(value);
  function formatMoney(amount, currency = 'USD') {
    try {
      return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: amount % 1 ? 2 : 0 }).format(amount);
    } catch {
      return `${formatNumber(amount)} ${currency}`;
    }
  }
  function relativeDays(value) {
    if (!value) return '';
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const day = new Date(value); day.setHours(0, 0, 0, 0);
    const diff = Math.round((day - start) / DAY);
    if (diff === 0) return 'today';
    if (diff === 1) return 'tomorrow';
    if (diff === -1) return 'yesterday';
    return diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
  }
  const localDay = (date = new Date()) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  // "Last day of access" date → the exclusive end timestamp (midnight after that day, local time),
  // the same rule signin.js uses when the owner records a membership.
  function endOfAccess(dayValue) {
    const [y, m, d] = dayValue.split('-').map(Number);
    const date = new Date(y, m - 1, d + 1, 0, 0, 0, 0);
    return date;
  }
  // The last day of access shown for an exclusive end timestamp.
  const lastAccessDay = endIso => new Date(Date.parse(endIso) - 1);

  // Membership status from periods (same rule as form_private.has_active_membership).
  function membershipStatus(periods, at = Date.now(), soonDays = 7) {
    const live = (periods || []).filter(p => p.status !== 'cancelled');
    if (!live.length) {
      const cancelled = [...(periods || [])].sort((a, b) => Date.parse(a.ends_at) - Date.parse(b.ends_at)).at(-1);
      return cancelled ? { key: 'cancelled', label: 'Cancelled', current: null, latest: null, cancelled }
        : { key: 'none', label: 'No membership', current: null, latest: null };
    }
    const sorted = [...live].sort((a, b) => Date.parse(a.ends_at) - Date.parse(b.ends_at));
    const latest = sorted.at(-1);
    const current = sorted.find(p => p.status === 'active' && Date.parse(p.starts_at) <= at && Date.parse(p.ends_at) > at);
    if (current) {
      // Access continues into a back-to-back renewal, so "expiring" looks at the last covered moment.
      let coveredUntil = Date.parse(current.ends_at);
      for (const p of sorted) {
        if (p.status === 'active' && Date.parse(p.starts_at) <= coveredUntil && Date.parse(p.ends_at) > coveredUntil) coveredUntil = Date.parse(p.ends_at);
      }
      const soon = coveredUntil - at <= soonDays * DAY;
      return { key: soon ? 'expiring' : 'active', label: soon ? 'Expiring soon' : 'Active', current, latest, coveredUntil };
    }
    // A suspended period blocks access now, even when a paid renewal is waiting behind it.
    const held = sorted.find(p => p.status === 'suspended' && Date.parse(p.starts_at) <= at && Date.parse(p.ends_at) > at);
    if (held) return { key: 'suspended', label: 'Suspended', current: null, latest, held };
    const next = sorted.find(p => p.status === 'active' && Date.parse(p.starts_at) > at);
    if (next) return { key: 'upcoming', label: 'Starts soon', current: null, latest, next };
    if (latest.status === 'suspended' && Date.parse(latest.ends_at) > at) return { key: 'suspended', label: 'Suspended', current: null, latest, held: latest };
    return { key: 'ended', label: 'Ended', current: null, latest, coveredUntil: Date.parse(latest.ends_at) };
  }
  const statusBadge = status => h('span', { class: `status status-${status.key}` }, status.label);

  function previewBanner(container) {
    if (window.FormBackend?.mode !== 'preview') return;
    container.prepend(h('p', { class: 'preview-banner', role: 'note' },
      h('strong', {}, 'Preview data. '),
      'This page uses sample data. It is not connected to Supabase yet, so nothing is saved or sent.'));
  }

  let toastTimer;
  function toast(message, tone = 'good') {
    let region = document.getElementById('toast');
    if (!region) {
      region = h('div', { id: 'toast', class: 'toast', role: 'status', 'aria-live': 'polite' });
    }
    // An open modal dialog sits in the top layer, so the toast must live inside it to be seen.
    const host = [...document.querySelectorAll("dialog[open]")].at(-1) || document.body;
    if (region.parentNode !== host) host.append(region);
    region.textContent = message;
    region.dataset.tone = tone;
    region.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => region.classList.remove('show'), 4200);
  }

  // Confirm dialog that resolves true/false. Optional reason field.
  function confirmDialog({ title, body, confirmLabel = 'Confirm', danger = false, reasonLabel }) {
    return new Promise(resolve => {
      const reason = reasonLabel ? h('textarea', { id: 'confirm-reason', rows: 3, required: true, maxlength: 500 }) : null;
      const dialog = h('dialog', { class: 'app-dialog', 'aria-labelledby': 'confirm-title' },
        h('form', { method: 'dialog' },
          h('h2', { id: 'confirm-title' }, title),
          body instanceof Node ? body : h('p', {}, body),
          reason && [h('label', { for: 'confirm-reason' }, reasonLabel), reason],
          h('div', { class: 'actions' },
            h('button', { type: 'button', class: 'secondary', onclick: () => dialog.close('cancel') }, 'Cancel'),
            h('button', { type: 'submit', class: danger ? 'danger' : 'primary', value: 'ok' }, confirmLabel))));
      if (reason) {
        reason.addEventListener('input', () => reason.setCustomValidity(''));
        dialog.querySelector('button[type=submit]').addEventListener('click', () => {
          reason.setCustomValidity(reason.value.trim() ? '' : 'Enter a reason.');
        });
      }
      dialog.addEventListener('close', () => {
        const ok = dialog.returnValue === 'ok';
        const value = reason ? reason.value.trim() : true;
        dialog.remove();
        resolve(ok ? value || (reason ? '' : true) : false);
      });
      document.body.append(dialog);
      dialog.showModal();
    });
  }

  // Single-series column chart: thin columns with rounded tops, hairline grid,
  // per-column tooltip, and a table view for screen readers and exact values.
  // data: [{ label, value, detail }]  ·  format: value → text
  function columnChart(root, { data, title, format = formatNumber }) {
    const figure = h('figure', { class: 'chart' });
    const plot = h('div', { class: 'chart-plot' });
    const tip = h('div', { class: 'chart-tip', role: 'presentation', hidden: true });
    const table = h('table', {},
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Period'), h('th', { scope: 'col' }, title))),
      h('tbody', {}, data.map(row => h('tr', {}, h('th', { scope: 'row' }, row.detail || row.label), h('td', {}, format(row.value))))));
    figure.append(plot, tip, h('details', { class: 'chart-table' }, h('summary', {}, 'Show as table'), table));
    root.replaceChildren(figure);

    function draw() {
      const width = Math.max(260, plot.clientWidth);
      const height = 190;
      const pad = { top: 10, right: 4, bottom: 24, left: 40 };
      const innerW = width - pad.left - pad.right;
      const innerH = height - pad.top - pad.bottom;
      const max = Math.max(1, ...data.map(d => d.value));
      const step = Math.max(1, niceStep(max / 4));
      const top = Math.ceil(max / step) * step;
      const y = value => pad.top + innerH - (value / top) * innerH;
      const band = innerW / data.length;
      const barW = Math.max(1, Math.min(24, band - 2));
      const radius = Math.min(4, barW / 2);
      const svg = s('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': `${title}: column chart. The table below lists every value.` });
      for (let v = 0; v <= top; v += step) {
        svg.append(s('line', { x1: pad.left, x2: width - pad.right, y1: y(v), y2: y(v), class: v === 0 ? 'chart-base' : 'chart-grid' }));
        const label = s('text', { x: pad.left - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'chart-axis' });
        label.textContent = format(v);
        svg.append(label);
      }
      const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(innerW / 52))));
      data.forEach((d, i) => {
        const x = pad.left + i * band + (band - barW) / 2;
        const yTop = y(d.value);
        const base = y(0);
        if (d.value > 0) {
          const r = Math.min(radius, base - yTop);
          svg.append(s('path', {
            class: 'chart-bar',
            d: `M${x},${base}V${yTop + r}Q${x},${yTop} ${x + r},${yTop}H${x + barW - r}Q${x + barW},${yTop} ${x + barW},${yTop + r}V${base}Z`
          }));
        }
        if (i % labelEvery === 0) {
          const label = s('text', { x: pad.left + i * band + band / 2, y: height - 6, 'text-anchor': 'middle', class: 'chart-axis' });
          label.textContent = d.label;
          svg.append(label);
        }
        // Hit target: the whole column band, taller than the mark.
        const hit = s('rect', { x: pad.left + i * band, y: pad.top, width: band, height: innerH, class: 'chart-hit' });
        hit.addEventListener('pointerenter', () => {
          tip.replaceChildren(h('strong', {}, format(d.value)), h('span', {}, d.detail || d.label));
          tip.hidden = false;
          const left = Math.min(Math.max(pad.left + i * band + band / 2, 70), width - 70);
          tip.style.left = `${left}px`;
          tip.style.top = `${Math.max(0, yTop - 52)}px`;
          hit.classList.add('active');
        });
        hit.addEventListener('pointerleave', () => {
          tip.hidden = true;
          hit.classList.remove('active');
        });
        svg.append(hit);
      });
      plot.replaceChildren(svg);
    }
    draw();
    const observer = new ResizeObserver(() => draw());
    observer.observe(plot);
    return { destroy: () => observer.disconnect() };
  }
  function niceStep(raw) {
    if (raw <= 0) return 1;
    const power = 10 ** Math.floor(Math.log10(raw));
    const scaled = raw / power;
    return (scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10) * power;
  }

  function download(filename, text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = h('a', { href: url, download: filename });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  window.FormUI = {
    DAY, h, s, append, formatDate, formatShortDate, formatMonth, formatNumber, formatMoney, relativeDays,
    localDay, endOfAccess, lastAccessDay, membershipStatus, statusBadge, previewBanner, toast,
    confirmDialog, columnChart, download
  };
})();
