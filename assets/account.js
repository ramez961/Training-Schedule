// Account page (account.html). Reads and writes through window.FormBackend.account.
(() => {
  'use strict';

  const B = window.FormBackend.account;
  const { h, formatDate, formatShortDate, formatMoney, membershipStatus, statusBadge, lastAccessDay, previewBanner, toast, confirmDialog, download } = window.FormUI;
  const $ = id => document.getElementById(id);
  const PROFILE_FIELDS = ['first_name', 'last_name', 'contact_email', 'phone', 'birth_date', 'sex'];

  async function busy(button, work) {
    button.disabled = true;
    try { return await work(); } finally { button.disabled = false; }
  }

  function renderMembership(periods) {
    const status = membershipStatus(periods);
    const summary = $('membership-summary');
    summary.replaceChildren(statusBadge(status), ' ',
      status.coveredUntil && status.key !== 'ended'
        ? `Your access runs until ${formatDate(lastAccessDay(new Date(status.coveredUntil).toISOString()))}.`
        : status.key === 'ended' ? 'Your membership has ended. Renew at the club to keep training.' : 'No membership is recorded yet.');
    const now = Date.now();
    $('membership-rows').replaceChildren(...(periods.length
      ? [...periods].sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at)).map(p => h('tr', {},
        h('td', {}, `${formatShortDate(p.starts_at)} – ${formatDate(lastAccessDay(p.ends_at))}`),
        h('td', {}, formatMoney(Number(p.amount_paid), p.currency)),
        h('td', {}, p.status !== 'active' ? p.status[0].toUpperCase() + p.status.slice(1)
          : Date.parse(p.ends_at) < now ? 'Ended' : Date.parse(p.starts_at) > now ? 'Upcoming' : 'Current')))
      : [h('tr', {}, h('td', { colspan: 3, class: 'empty' }, 'No payments recorded yet.'))]));
  }

  async function start() {
    let account;
    try {
      account = await B.getAccount();
    } catch {
      location.replace('signin.html');
      return;
    }
    previewBanner($('main-top'));
    document.body.removeAttribute('aria-busy');

    $('account-email').textContent = `Signed in as ${account.email}`;
    $('username-hint').value = account.email;
    $('owner-link').hidden = account.role !== 'owner';
    for (const field of PROFILE_FIELDS) {
      const input = document.querySelector(`#profile-form [name="${field}"]`);
      if (input) input.value = account.profile[field] ?? '';
    }
    renderMembership(account.memberships || []);
    $('mfa-status').textContent = account.mfa_enabled
      ? 'On. You confirm sign-ins with your authenticator app.'
      : account.role === 'owner'
        ? 'Required for the owner account. You will be asked to set it up at your next sign-in.'
        : 'Off. Members don\'t need it. The owner account always uses it.';
    const unit = document.querySelector(`#preferences-form [value="${account.preferences?.weight_unit || 'kg'}"]`);
    if (unit) unit.checked = true;
    if (account.deletion_requested_at) showDeletion(account.deletion_requested_at);

    $('profile-form').addEventListener('submit', event => {
      event.preventDefault();
      const form = event.currentTarget;
      const fields = Object.fromEntries(PROFILE_FIELDS.map(f => [f, form.elements[f].value.trim() || null]));
      void busy(form.querySelector('button'), async () => {
        try { await B.updateProfile(fields); toast('Profile saved.'); } catch (e) { toast(e.message || 'Could not save your profile.', 'bad'); }
      });
    });

    $('password-form').addEventListener('submit', event => {
      event.preventDefault();
      const form = event.currentTarget;
      const next = $('new-password');
      const confirm = $('confirm-password');
      confirm.setCustomValidity(next.value === confirm.value ? '' : 'The passwords don\'t match.');
      if (!form.reportValidity()) return;
      void busy(form.querySelector('button[type=submit]'), async () => {
        try {
          await B.changePassword({ newPassword: next.value });
          form.reset();
          $('username-hint').value = account.email;
          toast('Password changed.');
        } catch (e) { toast(e.message || 'Could not change your password.', 'bad'); }
      });
    });
    $('confirm-password').addEventListener('input', event => event.target.setCustomValidity(''));

    $('preferences-form').addEventListener('submit', event => {
      event.preventDefault();
      const form = event.currentTarget;
      void busy(form.querySelector('button'), async () => {
        try { await B.savePreferences({ weight_unit: form.elements.weight_unit.value }); toast('Preferences saved.'); } catch (e) { toast(e.message || 'Could not save.', 'bad'); }
      });
    });

    $('sign-out').addEventListener('click', event => void busy(event.currentTarget, async () => {
      await B.signOut();
      location.href = 'signin.html';
    }));
    $('sign-out-all').addEventListener('click', async event => {
      const ok = await confirmDialog({ title: 'Sign out everywhere?', body: 'Every device signed in to your account will be signed out, including this one.', confirmLabel: 'Sign out everywhere' });
      if (ok) await busy(event.target, async () => { await B.signOutEverywhere(); location.href = 'signin.html'; });
    });

    $('export-data').addEventListener('click', event => void busy(event.currentTarget, async () => {
      try {
        const data = await B.exportMyData();
        download(`form-account-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2));
        toast('Your data is downloading.');
      } catch (e) { toast(e.message || 'Could not prepare your data.', 'bad'); }
    }));

    $('delete-account').addEventListener('click', async event => {
      const reason = await confirmDialog({
        title: 'Request account deletion?', danger: true, confirmLabel: 'Send request',
        body: 'The club will delete your account and training history and confirm by email. Payment records the club must keep by law are kept.',
        reasonLabel: 'Anything we should know? (required)'
      });
      if (!reason) return;
      const sent = await busy(event.target, async () => {
        try { await B.requestDeletion({ reason }); return true; } catch (e) { toast(e.message || 'Could not send the request.', 'bad'); return false; }
      });
      if (sent) {
        showDeletion(new Date().toISOString());
        toast('Deletion request sent.');
      }
    });
  }

  function showDeletion(at) {
    $('deletion-status').hidden = false;
    $('deletion-status').textContent = `Deletion requested on ${formatDate(at)}. The club will confirm by email.`;
    $('delete-account').disabled = true;
  }

  void start();
})();
